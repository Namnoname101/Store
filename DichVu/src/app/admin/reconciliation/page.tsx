import React from "react";
import { getPendingReconciliations } from "@/services/admin-reconciliation.service";
import ReconciliationManagerClient from "@/components/admin/ReconciliationManagerClient";

export const dynamic = "force-dynamic";

export default async function AdminReconciliationPage() {
  const { transactions, stats } = await getPendingReconciliations();

  // Serialize dates cleanly for client component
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
    <div className="max-w-7xl mx-auto space-y-6">
      <ReconciliationManagerClient
        initialTransactions={serializedTransactions as any}
        initialStats={stats}
      />
    </div>
  );
}
