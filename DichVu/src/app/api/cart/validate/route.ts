export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma, FulfillmentType } from "@/lib/prisma";
import { getLiveProductStock } from "@/services/live-stock.service";
import {
  isAllowManualFulfillmentProduct,
  isSmmServiceTitleOrSlug,
} from "@/lib/product-types";

interface ValidateCartItemInput {
  productId: string;
  quantity: number;
  targetLink?: string;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const items: ValidateCartItemInput[] = body?.items;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { valid: false, error: "Giỏ hàng không có sản phẩm nào được chọn." },
        { status: 400 }
      );
    }

    const productIds = Array.from(
      new Set(
        items
          .map((i) => (typeof i?.productId === "string" ? i.productId : ""))
          .filter(Boolean)
      )
    );
    const dbProducts = await prisma.product.findMany({
      where: { id: { in: productIds } },
      include: { category: true },
    });

    const productMap = new Map(dbProducts.map((p) => [p.id, p]));

    // Aggregate requested quantity per productId to block duplicate-line limit bypass
    const aggregatedQtyMap = new Map<string, number>();
    for (const item of items) {
      if (
        typeof item?.productId === "string" &&
        typeof item?.quantity === "number" &&
        Number.isInteger(item.quantity) &&
        Number.isFinite(item.quantity) &&
        item.quantity > 0
      ) {
        aggregatedQtyMap.set(
          item.productId,
          (aggregatedQtyMap.get(item.productId) || 0) + item.quantity
        );
      }
    }

    let isValid = true;
    let subtotalAmount = 0;

    const validatedItems = await Promise.all(
      items.map(async (item) => {
        const dbProduct = productMap.get(item?.productId);

        if (!dbProduct) {
          isValid = false;
          return {
            productId: item?.productId,
            title: "Sản phẩm không tồn tại",
            price: 0,
            quantity: item?.quantity,
            stockCount: 0,
            itemTotal: 0,
            hasError: true,
            errorMessage: "Sản phẩm không tồn tại trong hệ thống.",
          };
        }

        if (
          typeof item.quantity !== "number" ||
          !Number.isInteger(item.quantity) ||
          !Number.isFinite(item.quantity) ||
          item.quantity <= 0
        ) {
          isValid = false;
          return {
            productId: dbProduct.id,
            title: dbProduct.title,
            price: dbProduct.price,
            quantity: item.quantity,
            stockCount: 0,
            itemTotal: 0,
            hasError: true,
            errorMessage: "Số lượng sản phẩm phải là số nguyên dương hợp lệ.",
          };
        }

        if (!dbProduct.isActive) {
          isValid = false;
          return {
            productId: dbProduct.id,
            title: dbProduct.title,
            price: dbProduct.price,
            quantity: item.quantity,
            stockCount: 0,
            itemTotal: 0,
            hasError: true,
            errorMessage: "Sản phẩm hiện đang tạm dừng bán.",
          };
        }

        const isSMM = isSmmServiceTitleOrSlug({
          categorySlug: dbProduct.category?.slug,
          title: dbProduct.title,
          slug: dbProduct.slug,
        });

        // Bypass 30s cache for LOCAL_STOCK so immediate stock changes are always reflected
        const forceRefreshStock = dbProduct.fulfillmentType === FulfillmentType.LOCAL_STOCK;
        const live = await getLiveProductStock(dbProduct.id, forceRefreshStock);
        const liveStock = live.stockCount;
        const minQty = Math.max(1, dbProduct.minQuantity || (isSMM ? 50 : 1));
        const explicitMax = dbProduct.maxQuantity;
        const effectiveMax = explicitMax || (isSMM ? 1_000_000 : 100);
        const totalRequestedQty = aggregatedQtyMap.get(dbProduct.id) || item.quantity;

        if (item.quantity < minQty) {
          isValid = false;
          return {
            productId: dbProduct.id,
            title: dbProduct.title,
            price: dbProduct.price,
            quantity: item.quantity,
            stockCount: liveStock,
            itemTotal: dbProduct.price * item.quantity,
            hasError: true,
            errorMessage: `Số lượng tối thiểu là ${minQty}.`,
          };
        }

        if (explicitMax && totalRequestedQty > explicitMax) {
          isValid = false;
          return {
            productId: dbProduct.id,
            title: dbProduct.title,
            price: dbProduct.price,
            quantity: item.quantity,
            stockCount: liveStock,
            itemTotal: dbProduct.price * item.quantity,
            hasError: true,
            errorMessage: `Số lượng vượt quá giới hạn tối đa (${explicitMax}).`,
          };
        }

        const allowsManual = isAllowManualFulfillmentProduct(dbProduct);
        if (!isSMM && !allowsManual && liveStock < totalRequestedQty) {
          isValid = false;
          return {
            productId: dbProduct.id,
            title: dbProduct.title,
            price: dbProduct.price,
            quantity: item.quantity,
            stockCount: liveStock,
            itemTotal: dbProduct.price * item.quantity,
            hasError: true,
            errorMessage: `Kho chỉ còn ${liveStock} sản phẩm khả dụng.`,
          };
        }

        if (totalRequestedQty > effectiveMax) {
          isValid = false;
          return {
            productId: dbProduct.id,
            title: dbProduct.title,
            price: dbProduct.price,
            quantity: item.quantity,
            stockCount: liveStock,
            itemTotal: dbProduct.price * item.quantity,
            hasError: true,
            errorMessage: `Số lượng vượt quá giới hạn tối đa (${effectiveMax}).`,
          };
        }

        const itemTotal = dbProduct.price * item.quantity;
        subtotalAmount += itemTotal;

        return {
          productId: dbProduct.id,
          title: dbProduct.title,
          price: dbProduct.price,
          quantity: item.quantity,
          stockCount: liveStock,
          itemTotal,
          hasError: false,
        };
      })
    );

    return NextResponse.json({
      valid: isValid,
      items: validatedItems,
      subtotalAmount,
    });
  } catch (error: any) {
    console.error("Cart Validation API Error:", error);
    return NextResponse.json(
      { valid: false, error: "Lỗi máy chủ khi kiểm tra giỏ hàng." },
      { status: 500 }
    );
  }
}
