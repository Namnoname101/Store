"use client";

import React, { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Package, KeyRound, Ticket } from "lucide-react";
import type { Category } from "@prisma/client";
import type { AdminProductItem } from "@/services/admin.service";
import type { CouponItem } from "@/components/admin/CouponsManagerClient";
import AdminHubTabs, { syncTabToUrl } from "@/components/admin/AdminHubTabs";
import ProductManagerClient, { type ProductStatusFilter } from "@/components/admin/ProductManagerClient";
import InventoryImporterClient from "@/components/admin/InventoryImporterClient";
import CouponsManagerClient from "@/components/admin/CouponsManagerClient";

interface ProductsHubClientProps {
  initialProducts: AdminProductItem[];
  categories: Category[];
  initialCoupons: CouponItem[];
}

type ProductsTab = "products" | "inventory" | "coupons";

function parseTab(raw: string | null): ProductsTab {
  if (raw === "inventory" || raw === "coupons") return raw;
  return "products";
}

function parseFilter(raw: string | null): ProductStatusFilter {
  if (raw === "active" || raw === "low_stock" || raw === "inactive") return raw;
  return "all";
}

export default function ProductsHubClient({
  initialProducts,
  categories,
  initialCoupons,
}: ProductsHubClientProps) {
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<ProductsTab>(parseTab(searchParams.get("tab")));
  const initialFilter = parseFilter(searchParams.get("filter"));

  const handleTabChange = (tabId: string) => {
    const next = parseTab(tabId);
    setActiveTab(next);
    syncTabToUrl(next);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Sản phẩm &amp; Kho</h1>
        <p className="text-sm text-slate-400 mt-1">
          Quản lý sản phẩm, nạp key nhanh từng món, nhập kho hàng loạt và mã giảm giá.
        </p>
      </div>

      <AdminHubTabs
        activeTab={activeTab}
        onChange={handleTabChange}
        ariaLabel="Chuyển giữa Sản phẩm, Nhập kho và Mã giảm giá"
        tabs={[
          {
            id: "products",
            label: "Sản phẩm",
            badge: initialProducts.length,
            badgeTone: "neutral",
            icon: <Package className="h-4 w-4" />,
          },
          {
            id: "inventory",
            label: "Nhập kho hàng loạt",
            icon: <KeyRound className="h-4 w-4" />,
          },
          {
            id: "coupons",
            label: "Mã giảm giá",
            badge: initialCoupons.filter((c) => c.isActive).length,
            badgeTone: "neutral",
            icon: <Ticket className="h-4 w-4" />,
          },
        ]}
      />

      {activeTab === "products" && (
        <ProductManagerClient
          initialProducts={initialProducts}
          categories={categories}
          initialFilter={initialFilter}
          embedded
        />
      )}
      {activeTab === "inventory" && (
        <InventoryImporterClient initialProducts={initialProducts} />
      )}
      {activeTab === "coupons" && (
        <CouponsManagerClient initialCoupons={initialCoupons} />
      )}
    </div>
  );
}
