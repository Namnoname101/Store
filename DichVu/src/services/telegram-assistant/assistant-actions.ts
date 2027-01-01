import { prisma, OrderStatus, ItemStatus } from "@/lib/prisma";
import { getLiveProductStock } from "@/services/live-stock.service";
import { syncAllActiveSuppliers } from "@/services/pricing.service";

export interface ProductSummary {
  id: string;
  slug: string;
  title: string;
  price: number;
  originalPrice: number | null;
  isActive: boolean;
  resellerPrice?: number;
  supplierCost?: number;
  localStock: number;
}

/**
 * 1. Lấy danh sách sản phẩm tóm tắt
 */
export async function getProductCatalog(options?: {
  onlyActive?: boolean;
  search?: string;
}): Promise<ProductSummary[]> {
  const where: any = {};
  if (options?.onlyActive) {
    where.isActive = true;
  }
  if (options?.search) {
    where.OR = [
      { title: { contains: options.search } },
      { slug: { contains: options.search.toLowerCase() } },
    ];
  }

  const products = await prisma.product.findMany({
    where,
    include: {
      supplierMapping: true,
      items: {
        where: { status: ItemStatus.AVAILABLE },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 30,
  });

  return products.map((p) => {
    let resellerPrice: number | undefined;
    let supplierCost: number | undefined;

    if (p.supplierMapping?.customConfig) {
      try {
        const parsed = JSON.parse(p.supplierMapping.customConfig);
        resellerPrice = parsed.resellerPrice;
        supplierCost = parsed.supplierCost;
      } catch {
        // ignore JSON parse error
      }
    }

    return {
      id: p.id,
      slug: p.slug,
      title: p.title,
      price: p.price,
      originalPrice: p.originalPrice,
      isActive: p.isActive,
      resellerPrice,
      supplierCost: supplierCost || p.supplierMapping?.supplierPrice,
      localStock: p.items.length,
    };
  });
}

/**
 * 2. Cập nhật giá sản phẩm (Giá bán lẻ và giá CTV)
 */
export async function updateProductPrice(
  slugOrId: string,
  newPrice: number,
  newResellerPrice?: number
): Promise<{ success: boolean; message: string; product?: any }> {
  if (!Number.isFinite(newPrice) || newPrice <= 0) {
    return { success: false, message: "Giá bán mới phải là số dương hợp lệ." };
  }
  const prod = await prisma.product.findFirst({
    where: {
      OR: [{ id: slugOrId }, { slug: slugOrId }, { title: { contains: slugOrId } }],
    },
    include: { supplierMapping: { include: { supplier: true } } },
  });

  if (!prod) {
    return { success: false, message: `Không tìm thấy sản phẩm khớp với "${slugOrId}"` };
  }

  const oldPrice = prod.price;
  const currentCost = prod.supplierMapping?.supplierPrice || 0;
  if (currentCost > 0 && newPrice < currentCost) {
    return {
      success: false,
      message: `Từ chối cập nhật: Giá bán mới (${newPrice.toLocaleString("vi-VN")}đ) thấp hơn giá vốn NCC (${currentCost.toLocaleString("vi-VN")}đ) — vi phạm quy tắc chống bán lỗ!`,
    };
  }

  let updatedConfig = prod.supplierMapping?.customConfig;
  if (prod.supplierMapping) {
    let confObj: any = {};
    try {
      confObj = prod.supplierMapping.customConfig ? JSON.parse(prod.supplierMapping.customConfig) : {};
    } catch {}

    confObj.priceLock = true;
    confObj.retailPrice = newPrice;
    if (newResellerPrice !== undefined && newResellerPrice > 0) {
      confObj.resellerPrice = newResellerPrice;
    }
    updatedConfig = JSON.stringify(confObj);

    const isHttpApiSupplier =
      prod.supplierMapping.supplier &&
      prod.supplierMapping.supplier.type !== "TELEGRAM_BOT";
    const cost = prod.supplierMapping.supplierPrice || 0;

    await prisma.supplierProductMapping.update({
      where: { id: prod.supplierMapping.id },
      data: {
        customConfig: updatedConfig,
        markupValue: Math.max(0, newPrice - cost),
        // Preserve live stock auto-sync on HTTP API suppliers via priceLock=true
        isAutoSync: isHttpApiSupplier ? true : false,
      },
    });
  }

  const updatedProduct = await prisma.product.update({
    where: { id: prod.id },
    data: {
      price: newPrice,
    },
  });

  return {
    success: true,
    message: `Đã cập nhật giá "${updatedProduct.title}": ${oldPrice.toLocaleString("vi-VN")}đ ➔ ${newPrice.toLocaleString("vi-VN")}đ${
      newResellerPrice ? ` (Giá CTV: ${newResellerPrice.toLocaleString("vi-VN")}đ)` : ""
    }`,
    product: updatedProduct,
  };
}

/**
 * 3. Bật hoặc tắt trạng thái sản phẩm (Ẩn/Hiện trên Web)
 */
export async function toggleProductActive(
  slugOrId: string,
  isActive: boolean
): Promise<{ success: boolean; message: string; product?: any }> {
  const prod = await prisma.product.findFirst({
    where: {
      OR: [{ id: slugOrId }, { slug: slugOrId }, { title: { contains: slugOrId } }],
    },
  });

  if (!prod) {
    return { success: false, message: `Không tìm thấy sản phẩm "${slugOrId}"` };
  }

  const updated = await prisma.product.update({
    where: { id: prod.id },
    data: { isActive },
  });

  return {
    success: true,
    message: `Đã ${isActive ? "🟢 MỞ BÁN" : "🔴 TẠM DỪNG / ẨN"} sản phẩm "${updated.title}" trên trang web.`,
    product: updated,
  };
}

/**
 * 4. Báo cáo doanh thu & đơn hàng (Hôm nay, hôm qua, 7 ngày, tháng này)
 */
export async function getRevenueReport(
  period: "today" | "yesterday" | "week" | "month" = "today"
): Promise<{
  period: string;
  orderCount: number;
  totalRevenue: number;
  paidOrders: any[];
}> {
  const now = new Date();
  let startDate = new Date();
  let endDate = new Date();

  if (period === "today") {
    startDate.setHours(0, 0, 0, 0);
    endDate.setHours(23, 59, 59, 999);
  } else if (period === "yesterday") {
    startDate.setDate(now.getDate() - 1);
    startDate.setHours(0, 0, 0, 0);
    endDate.setDate(now.getDate() - 1);
    endDate.setHours(23, 59, 59, 999);
  } else if (period === "week") {
    startDate.setDate(now.getDate() - 7);
    startDate.setHours(0, 0, 0, 0);
  } else if (period === "month") {
    startDate = new Date(now.getFullYear(), now.getMonth(), 1);
  }

  const paidOrders = await prisma.order.findMany({
    where: {
      status: OrderStatus.PAID,
      paidAt: {
        gte: startDate,
        lte: endDate,
      },
    },
    include: {
      orderItems: {
        include: { product: true },
      },
    },
    orderBy: { paidAt: "desc" },
  });

  const totalRevenue = paidOrders.reduce((sum, ord) => sum + (ord.totalAmount || 0), 0);

  return {
    period: period === "today" ? "Hôm nay" : period === "yesterday" ? "Hôm qua" : period === "week" ? "7 ngày qua" : "Tháng này",
    orderCount: paidOrders.length,
    totalRevenue,
    paidOrders: paidOrders.slice(0, 10),
  };
}

/**
 * 5. Tra cứu tồn kho trực tiếp từ bot nguồn & kho nội bộ
 */
export async function checkProductStock(slugOrId: string) {
  const prod = await prisma.product.findFirst({
    where: {
      OR: [{ id: slugOrId }, { slug: slugOrId }, { title: { contains: slugOrId } }],
    },
  });

  if (!prod) {
    return { success: false, message: `Không tìm thấy sản phẩm "${slugOrId}"` };
  }

  const live = await getLiveProductStock(prod.id, true);
  return {
    success: true,
    data: live,
    message: `📦 <b>${live.title}</b>\n• Tồn kho sẵn (Local): <b>${live.localStock}</b> slot\n• Tồn bot nguồn (Supplier): <b>${live.supplierStock}</b> slot\n• Tổng khả dụng: <b>${live.stockCount}</b> slot\n• Trạng thái: ${live.isAvailable ? "🟢 Đang mở bán" : "🔴 Đang hết hàng"}`,
  };
}

/**
 * 6. Kích hoạt đồng bộ nhà cung cấp
 */
export async function triggerSyncAllSuppliers() {
  const startTime = Date.now();
  const result = await syncAllActiveSuppliers();
  const durationMs = Date.now() - startTime;
  return {
    success: true,
    result,
    message: `⚡ <b>Đồng bộ Nhà cung cấp hoàn tất:</b>\n• Tổng mappings: <b>${result.totalMappings}</b>\n• Thành công: <b>${result.syncedCount}</b>\n• Hết hàng (tạm ẩn): <b>${result.pausedCount}</b>\n• Thời gian: <b>${durationMs}ms</b>`,
  };
}

/**
 * 7. Tra cứu chi tiết đơn hàng
 */
export async function lookupOrder(orderCode: string) {
  const cleanCode = orderCode.trim().toUpperCase();
  const order = await prisma.order.findFirst({
    where: {
      OR: [{ orderCode: cleanCode }, { id: cleanCode }],
    },
    include: {
      orderItems: {
        include: { product: true },
      },
      deliveredItems: true,
    },
  });

  if (!order) {
    return { success: false, message: `Không tìm thấy đơn hàng "${orderCode}"` };
  }

  return {
    success: true,
    order,
  };
}

/**
 * 8. Tra cứu số dư và cấu hình nạp tiền của các nhà cung cấp
 */
export async function getSuppliersBalances() {
  const suppliers = await prisma.supplier.findMany({
    where: { isActive: true },
    include: {
      mappings: {
        include: { product: true },
      },
    },
  });

  return {
    success: true,
    suppliers: suppliers.map((s) => ({
      id: s.id,
      name: s.name,
      code: s.code,
      balance: s.currentBalance,
      depositBankId: s.depositBankId || "MB",
      depositAccountNo: s.depositAccountNo || "Chưa cập nhật",
      depositAccountName: s.depositAccountName || s.name,
      depositSyntax:
        s.depositSyntax ||
        (process.env.TELEGRAM_ADMIN_CHAT_ID ? `NAP ${process.env.TELEGRAM_ADMIN_CHAT_ID}` : "Liên hệ Admin"),
      productCount: s.mappings.length,
    })),
  };
}

/**
 * 9. Cập nhật thông tin nhận nạp tiền của nhà cung cấp
 */
export async function updateSupplierDepositConfig(
  supplierCode: string,
  bankId: string,
  accountNo: string,
  accountName: string,
  syntax?: string
) {
  const sup = await prisma.supplier.findFirst({
    where: { OR: [{ code: supplierCode }, { id: supplierCode }] },
  });

  if (!sup) {
    return { success: false, message: `Không tìm thấy nhà cung cấp "${supplierCode}"` };
  }

  const updated = await prisma.supplier.update({
    where: { id: sup.id },
    data: {
      depositBankId: bankId.toUpperCase(),
      depositAccountNo: accountNo.trim(),
      depositAccountName: accountName.trim(),
      depositSyntax: syntax?.trim() || sup.depositSyntax,
    },
  });

  return {
    success: true,
    message: `Đã cập nhật STK nạp cho ${updated.name}: ${updated.depositBankId} - ${updated.depositAccountNo} (${updated.depositAccountName})`,
    supplier: updated,
  };
}

/**
 * 10. Chuyển đơn hàng sang trạng thái Đang đợi xử lý (PENDING_MANUAL) thay vì lỗi/hoàn tiền
 */
export async function setOrderPendingManual(orderCodeOrHint?: string) {
  const cleanHint = (orderCodeOrHint || "").trim();
  const explicitMatch = cleanHint.toUpperCase().match(/ORD[A-Z0-9]{4,}/);

  let order;
  if (explicitMatch) {
    order = await prisma.order.findFirst({
      where: { orderCode: explicitMatch[0] },
      include: { orderItems: { include: { product: true } }, deliveredItems: true },
    });
  } else {
    order = await prisma.order.findFirst({
      where: {
        status: OrderStatus.PAID,
        upstreamStatus: { not: "COMPLETED" },
      },
      orderBy: { createdAt: "desc" },
      include: { orderItems: { include: { product: true } }, deliveredItems: true },
    });
  }

  if (!order) {
    return {
      success: false,
      message: explicitMatch
        ? `Không tìm thấy đơn hàng "${explicitMatch[0]}".`
        : "Không tìm thấy đơn hàng đã thanh toán nào đang chờ xử lý.",
    };
  }

  if (order.status !== OrderStatus.PAID) {
    return {
      success: false,
      message: `Đơn ${order.orderCode} chưa thanh toán (trạng thái: ${order.status}).`,
    };
  }

  const updated = await prisma.order.update({
    where: { id: order.id },
    data: {
      upstreamStatus: "PENDING_MANUAL",
      upstreamError: null,
      reconciliationNote: order.reconciliationNote
        ? `${order.reconciliationNote} - [Đang đợi xử lý thủ công]`
        : "[Đang đợi xử lý thủ công]",
    },
  });

  return {
    success: true,
    order: updated,
    message: `Đã chuyển đơn ${order.orderCode} sang trạng thái Đang đợi xử lý (PENDING_MANUAL). Khách sẽ không thấy màn hình lỗi hoàn tiền.`,
  };
}

