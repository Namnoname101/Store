export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma, CouponType } from "@/lib/prisma";
import { requireAdminAuth } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  try {
    const admin = await requireAdminAuth(req);
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const coupons = await prisma.coupon.findMany({
      orderBy: { createdAt: "desc" },
      take: 300,
      include: {
        _count: {
          select: { orders: true },
        },
      },
    });

    return NextResponse.json({ coupons });
  } catch {
    return NextResponse.json(
      { error: "Không thể lấy danh sách mã giảm giá" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdminAuth(req);
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      code,
      type,
      value,
      minOrderValue = 0,
      maxDiscount = null,
      usageLimit = null,
      expiresAt = null,
      isActive = true,
    } = body || {};

    if (!code || typeof code !== "string" || !code.trim()) {
      return NextResponse.json(
        { error: "Vui lòng nhập mã giảm giá" },
        { status: 400 }
      );
    }

    const normalizedCode = code.trim().toUpperCase();

    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
      return NextResponse.json(
        { error: "Giá trị giảm giá phải là số hợp lệ lớn hơn 0" },
        { status: 400 }
      );
    }

    const couponType =
      type === CouponType.PERCENT ? CouponType.PERCENT : CouponType.FIXED;

    if (couponType === CouponType.PERCENT && value > 100) {
      return NextResponse.json(
        { error: "Mức giảm phần trăm không được vượt quá 100%" },
        { status: 400 }
      );
    }

    let parsedExpiresAt: Date | null = null;
    if (expiresAt !== null && expiresAt !== undefined && expiresAt !== "") {
      const d = new Date(expiresAt);
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json(
          { error: "Ngày hết hạn không hợp lệ" },
          { status: 400 }
        );
      }
      parsedExpiresAt = d;
    }

    let parsedUsageLimit: number | null = null;
    if (usageLimit !== null && usageLimit !== undefined && usageLimit !== "") {
      if (typeof usageLimit !== "number" || !Number.isInteger(usageLimit) || usageLimit <= 0) {
        return NextResponse.json(
          { error: "Giới hạn lượt dùng phải là số nguyên dương" },
          { status: 400 }
        );
      }
      parsedUsageLimit = usageLimit;
    }

    const existing = await prisma.coupon.findUnique({
      where: { code: normalizedCode },
    });
    if (existing) {
      return NextResponse.json(
        { error: `Mã giảm giá "${normalizedCode}" đã tồn tại trên hệ thống` },
        { status: 400 }
      );
    }

    const coupon = await prisma.coupon.create({
      data: {
        code: normalizedCode,
        type: couponType,
        value: Math.floor(value),
        minOrderValue:
          typeof minOrderValue === "number" && Number.isFinite(minOrderValue) && minOrderValue > 0
            ? Math.floor(minOrderValue)
            : 0,
        maxDiscount:
          typeof maxDiscount === "number" && Number.isFinite(maxDiscount) && maxDiscount > 0
            ? Math.floor(maxDiscount)
            : null,
        usageLimit: parsedUsageLimit,
        expiresAt: parsedExpiresAt,
        isActive: Boolean(isActive),
      },
    });

    return NextResponse.json({ success: true, coupon }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Lỗi khi tạo mã giảm giá" },
      { status: 500 }
    );
  }
}
