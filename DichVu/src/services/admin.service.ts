import { prisma, ItemStatus, OrderStatus, ReconciliationStatus } from "@/lib/prisma";
import type { Category, Order, OrderItem, PaymentTransaction, Product, ProductItem } from "@prisma/client";

export interface DailyTrendItem {
  date: string;
  revenue: number;
  orderCount: number;
}

export interface AdminActionCounts {
  actionOrdersCount: number;
  pendingReconciliationCount: number;
  pendingWithdrawalsCount: number;
  lowStockCount: number;
  todayRevenue: number;
}

export interface AdminOverviewStats {
  dailyTrends?: DailyTrendItem[];
  totalRevenue: number;
  todayRevenue: number;
  totalOrders: number;
  paidOrders: number;
  pendingOrders: number;
  actionOrdersCount: number;
  pendingReconciliationCount: number;
  pendingWithdrawalsCount: number;
  lowStockProductsCount: number;
  recentOrders: Array<
    Order & {
      orderItems: Array<OrderItem & { product: Partial<Product> }>;
      transactions: PaymentTransaction[];
    }
  >;
}

export interface AdminProductItem extends Omit<Product, "items"> {
  category: Category;
  availableStock: number;
  reservedStock: number;
  soldStock: number;
  totalStock: number;
}

export interface AdminOrderDetail extends Order {
  upstreamStatus: string;
  upstreamOrderId: string | null;
  upstreamError: string | null;
  refundInfo: string | null;
  orderItems: Array<
    OrderItem & {
      product: {
        id: string;
        title: string;
        slug: string;
        type: string;
      };
    }
  >;
  deliveredItems: ProductItem[];
  transactions: PaymentTransaction[];
}

function getVietnamStartOfToday(): Date {
  const vnNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
  vnNow.setUTCHours(0, 0, 0, 0);
  return new Date(vnNow.getTime() - 7 * 60 * 60 * 1000);
}

async function countLowStockActiveProducts(): Promise<number> {
  const productsWithStock = await prisma.product.findMany({
    where: { isActive: true },
    select: {
      id: true,
      fulfillmentType: true,
      supplierMapping: {
        select: { supplierStock: true },
      },
      _count: {
        select: {
          items: {
            where: { status: ItemStatus.AVAILABLE },
          },
        },
      },
    },
  });

  return productsWithStock.filter((p) => {
    const available =
      p.fulfillmentType === "API_DROPSHIP"
        ? (p.supplierMapping?.supplierStock ?? 0) + p._count.items
        : p._count.items;
    return available <= 5;
  }).length;
}

/**
 * Lightweight count snapshot for Admin sidebar badges & Dashboard Action Inbox.
 */
export async function getAdminActionCounts(): Promise<AdminActionCounts> {
  const startOfToday = getVietnamStartOfToday();

  const [
    actionOrdersCount,
    pendingReconciliationCount,
    pendingWithdrawalsCount,
    lowStockCount,
    todayRevenueAgg,
  ] = await Promise.all([
    prisma.order.count({
      where: {
        OR: [
          {
            status: OrderStatus.PAID,
            upstreamStatus: {
              in: ["PENDING_MANUAL", "AWAITING_SUPPLIER_PAYMENT", "FAILED"],
            },
          },
          { refundStatus: "REFUND_REQUESTED" },
        ],
      },
    }),
    prisma.paymentTransaction.count({
      where: {
        reconciliationStatus: {
          in: [
            ReconciliationStatus.UNDERPAID,
            ReconciliationStatus.OVERPAID,
            ReconciliationStatus.EXPIRED_PAYMENT,
            ReconciliationStatus.UNMATCHED_ORDER,
            "REFUND_PENDING",
          ],
        },
      },
    }),
    prisma.withdrawalRequest.count({
      where: { status: "PENDING" },
    }),
    countLowStockActiveProducts(),
    prisma.order.aggregate({
      where: {
        status: OrderStatus.PAID,
        paidAt: { gte: startOfToday },
      },
      _sum: { totalAmount: true },
    }),
  ]);

  return {
    actionOrdersCount,
    pendingReconciliationCount,
    pendingWithdrawalsCount,
    lowStockCount,
    todayRevenue: todayRevenueAgg._sum.totalAmount || 0,
  };
}

/**
 * Aggregates high-level admin metrics including total revenue, order counts,
 * action inbox counters, and low-stock product count.
 */
export async function getAdminOverviewStats(): Promise<AdminOverviewStats> {
  const [revenueAgg, totalOrders, paidOrders, pendingOrders, actionCounts, recentOrders] =
    await Promise.all([
      prisma.order.aggregate({
        where: { status: OrderStatus.PAID },
        _sum: { totalAmount: true },
      }),
      prisma.order.count(),
      prisma.order.count({ where: { status: OrderStatus.PAID } }),
      prisma.order.count({ where: { status: OrderStatus.PENDING } }),
      getAdminActionCounts(),
      prisma.order.findMany({
        take: 10,
        orderBy: { createdAt: "desc" },
        include: {
          orderItems: {
            include: {
              product: {
                select: { id: true, title: true, slug: true, type: true },
              },
            },
          },
          transactions: {
            select: {
              id: true,
              orderId: true,
              depositOrderId: true,
              transactionId: true,
              amount: true,
              bankCode: true,
              content: true,
              reconciliationStatus: true,
              reconciliationNote: true,
              refundStatus: true,
              refundProof: true,
              refundedAt: true,
              resolvedAt: true,
              resolvedBy: true,
              createdAt: true,
            },
          },
        },
      }),
    ]);

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setHours(0, 0, 0, 0);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  const recentPaid = await prisma.order.findMany({
    where: { status: OrderStatus.PAID, paidAt: { gte: sevenDaysAgo } },
    select: { paidAt: true, totalAmount: true },
  });
  const trendMap = new Map<string, { revenue: number; orderCount: number }>();
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    trendMap.set(d.toISOString().slice(0, 10), { revenue: 0, orderCount: 0 });
  }
  for (const o of recentPaid) {
    if (!o.paidAt) continue;
    const key = o.paidAt.toISOString().slice(0, 10);
    const cur = trendMap.get(key);
    if (cur) {
      cur.revenue += o.totalAmount || 0;
      cur.orderCount += 1;
    }
  }
  const dailyTrends: DailyTrendItem[] = Array.from(trendMap.entries()).map(([date, val]) => ({
    date,
    revenue: val.revenue,
    orderCount: val.orderCount,
  }));

  const totalRevenue = revenueAgg._sum.totalAmount || 0;

  return {
    dailyTrends,
    totalRevenue,
    todayRevenue: actionCounts.todayRevenue,
    totalOrders,
    paidOrders,
    pendingOrders,
    actionOrdersCount: actionCounts.actionOrdersCount,
    pendingReconciliationCount: actionCounts.pendingReconciliationCount,
    pendingWithdrawalsCount: actionCounts.pendingWithdrawalsCount,
    lowStockProductsCount: actionCounts.lowStockCount,
    recentOrders: recentOrders as any,
  };
}

/**
 * Returns all products along with their category and breakdown of stock status.
 */
export async function getAllProductsAdmin(): Promise<AdminProductItem[]> {
  const [products, itemGroups] = await Promise.all([
    prisma.product.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        category: true,
        supplierMapping: {
          select: { supplierStock: true },
        },
      },
    }),
    prisma.productItem.groupBy({
      by: ["productId", "status"],
      _count: { _all: true },
    }),
  ]);

  const countsMap = new Map<string, { avail: number; resv: number; sold: number; total: number }>();
  for (const g of itemGroups) {
    const cur = countsMap.get(g.productId) || { avail: 0, resv: 0, sold: 0, total: 0 };
    const n = g._count._all;
    cur.total += n;
    if (g.status === ItemStatus.AVAILABLE) cur.avail += n;
    else if (g.status === ItemStatus.RESERVED) cur.resv += n;
    else if (g.status === ItemStatus.SOLD) cur.sold += n;
    countsMap.set(g.productId, cur);
  }

  return products.map(({ supplierMapping, ...product }) => {
    const c = countsMap.get(product.id) || { avail: 0, resv: 0, sold: 0, total: 0 };
    const availableStock =
      product.fulfillmentType === "API_DROPSHIP"
        ? (supplierMapping?.supplierStock ?? 0) + c.avail
        : c.avail;

    return {
      ...product,
      availableStock,
      reservedStock: c.resv,
      soldStock: c.sold,
      totalStock:
        product.fulfillmentType === "API_DROPSHIP"
          ? availableStock + c.sold
          : c.total,
    };
  });
}

/**
 * Returns all orders with delivered keys and payment transactions, optionally filtered by status.
 */
export async function getAllOrdersAdmin(
  status?: string,
  options?: { take?: number; skip?: number }
): Promise<AdminOrderDetail[]> {
  const where = status ? { status } : {};
  const take = Math.min(Math.max(1, options?.take ?? 200), 500);
  const skip = Math.max(0, options?.skip ?? 0);

  const orders = await prisma.order.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take,
    skip,
    include: {
      orderItems: {
        include: {
          product: {
            select: {
              id: true,
              title: true,
              slug: true,
              type: true,
            },
          },
        },
      },
      deliveredItems: true,
      transactions: {
        select: {
          id: true,
          orderId: true,
          depositOrderId: true,
          transactionId: true,
          amount: true,
          bankCode: true,
          content: true,
          reconciliationStatus: true,
          reconciliationNote: true,
          refundStatus: true,
          refundProof: true,
          refundedAt: true,
          resolvedAt: true,
          resolvedBy: true,
          createdAt: true,
        },
      },
    },
  });

  return orders as AdminOrderDetail[];
}

export const getAdminOrders = getAllOrdersAdmin;

