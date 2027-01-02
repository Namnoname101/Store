"use client";

import React, { useState } from "react";
import { useSearchParams } from "next/navigation";
import { ShoppingCart, Scale } from "lucide-react";
import type { AdminOrderDetail } from "@/services/admin.service";
import type { PendingReconciliationStats } from "@/services/admin-reconciliation.service";
import AdminHubTabs, { syncTabToUrl } from "@/components/admin/AdminHubTabs";
import OrdersManagerClient from "@/components/admin/OrdersManagerClient";
import ReconciliationManagerClient from "@/components/admin/ReconciliationManagerClient";

interface OrdersHubClientProps {
  initialOrders: AdminOrderDetail[];
  initialTransactions: any[];
  initialReconciliationStats: PendingReconciliationStats;
}

export default function OrdersHubClient({
  initialOrders,
  initialTransactions,
  initialReconciliationStats,
}: OrdersHubClientProps) {
  const searchParams = useSearchParams();
  const rawTab = searchParams.get("tab") || "";
  const initialQuery = searchParams.get("q") || "";

  const [activeTab, setActiveTab] = useState<"orders" | "reconciliation">(
    rawTab === "reconciliation" ? "reconciliation" : "orders"
  );

  const urgentOrdersCount = initialOrders.filter((o) => {
    if (o.refundStatus === "REFUND_REQUESTED") return true;
    if (o.status !== "PAID") return false;
    return (
      o.upstreamStatus === "PENDING_MANUAL" ||
      o.upstreamStatus === "AWAITING_SUPPLIER_PAYMENT" ||
      o.upstreamStatus === "FAILED" ||
      ((o.deliveredItems?.length || 0) === 0 && o.upstreamStatus !== "COMPLETED")
    );
  }).length;

  const handleTabChange = (tabId: string) => {
    const next = tabId === "reconciliation" ? "reconciliation" : "orders";
    setActiveTab(next);
    syncTabToUrl(next);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Đơn hàng &amp; Đối soát</h1>
        <p className="text-sm text-slate-400 mt-1">
          Xử lý đơn cần giao tay, đơn lỗi NCC và giao dịch VietQR lệch tiền tại một nơi.
        </p>
      </div>

      <AdminHubTabs
        activeTab={activeTab}
        onChange={handleTabChange}
        ariaLabel="Chuyển giữa Đơn hàng và Đối soát VietQR"
        tabs={[
          {
            id: "orders",
            label: "Đơn hàng",
            badge: urgentOrdersCount,
            badgeTone: "danger",
            icon: <ShoppingCart className="h-4 w-4" />,
          },
          {
            id: "reconciliation",
            label: "Đối soát VietQR",
            badge: initialReconciliationStats.totalPending,
            badgeTone: "warning",
            icon: <Scale className="h-4 w-4" />,
          },
        ]}
      />

      {activeTab === "orders" ? (
        <OrdersManagerClient
          initialOrders={initialOrders}
          initialQuery={initialQuery}
          initialTabFilter={rawTab}
          embedded
        />
      ) : (
        <ReconciliationManagerClient
          initialTransactions={initialTransactions}
          initialStats={initialReconciliationStats}
        />
      )}
    </div>
  );
}
