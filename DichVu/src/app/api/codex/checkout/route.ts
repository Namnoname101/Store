export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import prisma, { OrderStatus, TopupStatus } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/key-security";
import { generateOrderCode, generateVietQrUrl } from "@/lib/vietqr";
import { validateCoupon } from "@/services/coupon.service";
import { createPaymentIntentForOrder, QR_EXPIRY_MS } from "@/services/payment-intent.service";
import { CODEX_PACKAGES } from "@/lib/codex.constants";

export async function POST(req: NextRequest) {
  try {
    // 1. Authenticate FIRST (prevents unauthenticated probing of bindingId)
    const authUser = await getAuthenticatedUser(req);
    if (!authUser || !authUser.userId) {
      return NextResponse.json(
        {
          error: "Vui lòng đăng nhập hoặc tạo tài khoản để tiến hành nạp credit và lưu lịch sử vào tài khoản của bạn.",
          requireAuth: true,
        },
        { status: 401 }
      );
    }
    const userId = authUser.userId;

    let body: any;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Dữ liệu JSON không hợp lệ" },
        { status: 400 }
      );
    }

    const { bindingId, packageId, email, customerNote, couponCode, isNewKey, username, quantity } = body || {};

    // Strict integer quantity validation
    let parsedQty = 1;
    if (quantity !== undefined && quantity !== null) {
      const n = Number(quantity);
      if (!Number.isInteger(n) || n < 1 || n > 100) {
        return NextResponse.json(
          { error: "Số lượng gói phải là số nguyên từ 1 đến 100" },
          { status: 400 }
        );
      }
      parsedQty = n;
    }

    let binding: any = null;
    let keyUsername: string | null = null;

    if (isNewKey) {
      const rawUser = typeof username === "string" ? username.trim() : "";
      if (!rawUser) {
        return NextResponse.json(
          { error: "Vui lòng nhập Username để đặt tên cho API Key mới của bạn" },
          { status: 400 }
        );
      }
      if (rawUser.length > 50) {
        return NextResponse.json(
          { error: "Username không được vượt quá 50 ký tự" },
          { status: 400 }
        );
      }
      keyUsername = rawUser;
    } else {
      if (!bindingId || typeof bindingId !== "string") {
        return NextResponse.json(
          { error: "Vui lòng chọn hoặc kiểm tra API Key hợp lệ" },
          { status: 400 }
        );
      }

      binding = await prisma.customerApiKeyBinding.findUnique({
        where: { id: bindingId },
      });

      if (!binding) {
        return NextResponse.json(
          { error: "API Key chưa được xác minh hoặc không tồn tại trong hệ thống" },
          { status: 404 }
        );
      }

      // Prevent IDOR: user cannot bind or probe another user's API key binding
      if (binding.userId && binding.userId !== userId) {
        return NextResponse.json(
          { error: "Bạn không có quyền sử dụng API Key này." },
          { status: 403 }
        );
      }
    }

    const selectedPkg = CODEX_PACKAGES.find((p) => p.id === packageId);
    if (!selectedPkg) {
      return NextResponse.json(
        { error: "Vui lòng chọn gói nạp Codex Credit hợp lệ" },
        { status: 400 }
      );
    }

    let category = await prisma.category.findFirst({
      where: { slug: "codex-credit" },
    });
    if (!category) {
      category = await prisma.category.create({
        data: { name: "Codex Credit", slug: "codex-credit" },
      });
    }

    const productSlug = `codex-credit-${selectedPkg.creditUsd}usd`;
    let product = await prisma.product.findUnique({
      where: { slug: productSlug },
    });

    if (!product) {
      product = await prisma.product.create({
        data: {
          title: selectedPkg.title,
          slug: productSlug,
          description: selectedPkg.description,
          price: selectedPkg.priceVnd,
          type: "CODEX_CREDIT",
          fulfillmentType: "API_DROPSHIP",
          categoryId: category.id,
        },
      });
    } else if (product.price !== selectedPkg.priceVnd) {
      product = await prisma.product.update({
        where: { id: product.id },
        data: {
          title: selectedPkg.title,
          description: selectedPkg.description,
          price: selectedPkg.priceVnd,
        },
      });
    }

    const subtotalAmount = selectedPkg.priceVnd * parsedQty;
    let discountAmount = 0;
    let couponId: string | null = null;
    let couponUsageLimit: number | null = null;

    // Never silently swallow invalid/expired coupons — return HTTP 400 cleanly!
    if (couponCode && typeof couponCode === "string" && couponCode.trim()) {
      const validation = await validateCoupon(couponCode.trim(), subtotalAmount, userId);
      if (!validation.valid || !validation.coupon) {
        return NextResponse.json(
          { error: validation.message || "Mã giảm giá không hợp lệ hoặc đã hết hạn." },
          { status: 400 }
        );
      }
      discountAmount = validation.discountAmount;
      couponId = validation.coupon.id;
      couponUsageLimit = validation.coupon.usageLimit;
    }

    const totalAmount = Math.max(1000, subtotalAmount - discountAmount);

    let orderCode = "";
    let isUnique = false;
    while (!isUnique) {
      orderCode = generateOrderCode();
      const existing = await prisma.order.findUnique({
        where: { orderCode },
        select: { id: true },
      });
      if (!existing) isUnique = true;
    }

    // Align Order.expiresAt with PaymentIntent expiry (10 minutes)
    const expiresAt = new Date(Date.now() + QR_EXPIRY_MS);

    let resolvedCustomerNote =
      customerNote && typeof customerNote === "string" ? customerNote.trim() : "";
    if (isNewKey) {
      const keyTag = `CREATE_NEW_KEY:${keyUsername}`;
      resolvedCustomerNote = resolvedCustomerNote ? `${keyTag} | ${resolvedCustomerNote}` : keyTag;
    }

    const order = await prisma.$transaction(async (tx) => {
      // Atomic coupon usageLimit check-and-increment INSIDE transaction
      if (couponId) {
        const claimedCoupon = await tx.coupon.updateMany({
          where:
            couponUsageLimit !== null
              ? { id: couponId, isActive: true, usedCount: { lt: couponUsageLimit } }
              : { id: couponId, isActive: true },
          data: { usedCount: { increment: 1 } },
        });
        if (claimedCoupon.count !== 1) {
          throw new Error("COUPON_EXHAUSTED");
        }
      }

      const createdOrder = await tx.order.create({
        data: {
          orderCode,
          customerEmail: email ? email.trim() : binding?.guestEmail || null,
          customerNote: resolvedCustomerNote || null,
          userId,
          totalAmount,
          subtotalAmount,
          discountAmount,
          couponId,
          status: OrderStatus.PENDING,
          paymentMethod: "VIETQR",
          expiresAt,
          orderItems: {
            create: [
              {
                productId: product.id,
                price: selectedPkg.priceVnd,
                quantity: parsedQty,
              },
            ],
          },
        },
      });

      if (binding) {
        await tx.creditTopupOrder.create({
          data: {
            orderId: createdOrder.id,
            bindingId: binding.id,
            creditUsd: selectedPkg.creditUsd * parsedQty,
            quotaUnits: selectedPkg.quotaUnits * parsedQty,
            status: TopupStatus.PENDING,
          },
        });
      }

      await createPaymentIntentForOrder(createdOrder.id, createdOrder.totalAmount, tx);

      return createdOrder;
    });

    const bankId =
      process.env.BANK_ID ||
      process.env.VIETQR_BANK_ID ||
      process.env.NEXT_PUBLIC_VIETQR_BANK_ID ||
      "TPB";
    const bankAccountNo =
      process.env.BANK_ACCOUNT_NO ||
      process.env.VIETQR_ACCOUNT_NO ||
      process.env.NEXT_PUBLIC_VIETQR_ACCOUNT_NO ||
      "89218698888";

    const vietQrUrl = generateVietQrUrl(
      bankId,
      bankAccountNo,
      totalAmount,
      order.orderCode,
      "compact2"
    );

    return NextResponse.json(
      {
        success: true,
        orderCode: order.orderCode,
        totalAmount,
        creditUsd: selectedPkg.creditUsd * parsedQty,
        quotaUnits: selectedPkg.quotaUnits * parsedQty,
        vietQrUrl,
        expiresAt: order.expiresAt,
        binding: binding
          ? { maskedKey: binding.maskedKey, keyName: binding.keyName }
          : { maskedKey: "Sẽ khởi tạo sau khi thanh toán", keyName: keyUsername },
      },
      { status: 201 }
    );
  } catch (err: any) {
    if (err?.message === "COUPON_EXHAUSTED") {
      return NextResponse.json(
        { error: "Mã giảm giá đã hết lượt sử dụng hoặc tạm ngưng." },
        { status: 400 }
      );
    }
    console.error("[POST /api/codex/checkout Error]:", err);
    return NextResponse.json(
      { error: "Lỗi máy chủ khi tạo đơn nạp Codex Credit" },
      { status: 500 }
    );
  }
}
