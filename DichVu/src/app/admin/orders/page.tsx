import { Suspense } from "react";
import { getAllOrdersAdmin } from "@/services/admin.service";
import { getPendingReconciliations } from "@/services/admin-reconciliation.service";
import OrdersHubClient from "@/components/admin/OrdersHubClient";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  const [orders, { transactions, stats }] = await Promise.all([
    getAllOrdersAdmin(),
    getPendingReconciliations(),
  ]);

  const serializedTransactions = transactions.map((tx: any) => {
    const { rawPayload, ...safeTx } = tx;
    return {
      ...safeTx,
      createdAt: tx.createdAt instanceof Date ? tx.createdAt.toISOString() : tx.createdAt,
      resolvedAt: tx.resolvedAt instanceof Date ? tx.resolvedAt.toISOString() : tx.resolvedAt ?? null,
      refundedAt: tx.refundedAt instanceof Date ? tx.refundedAt.toISOString() : tx.refundedAt ?? null,
      order: tx.order
        ? {
            ...tx.order,
            createdAt: tx.order.createdAt instanceof Date ? tx.order.createdAt.toISOString() : tx.order.createdAt,
            updatedAt: tx.order.updatedAt instanceof Date ? tx.order.updatedAt.toISOString() : tx.order.updatedAt,
            paidAt: tx.order.paidAt instanceof Date ? tx.order.paidAt.toISOString() : tx.order.paidAt ?? null,
            expiresAt: tx.order.expiresAt instanceof Date ? tx.order.expiresAt.toISOString() : tx.order.expiresAt,
            reconciledAt: tx.order.reconciledAt instanceof Date ? tx.order.reconciledAt.toISOString() : tx.order.reconciledAt ?? null,
            refundedAt: tx.order.refundedAt instanceof Date ? tx.order.refundedAt.toISOString() : tx.order.refundedAt ?? null,
          }
        : null,
    };
  });

  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center text-slate-400">
          Đang tải danh sách đơn hàng...
        </div>
      }
    >
      <OrdersHubClient
        initialOrders={orders}
        initialTransactions={serializedTransactions}
        initialReconciliationStats={stats}
      />
    </Suspense>
  );
}
