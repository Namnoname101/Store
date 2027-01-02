"use client";

import React, { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Truck, Sparkles, Zap } from "lucide-react";
import type {
  AvailableProduct,
  ProductMappingItem,
  SupplierWithMappings,
} from "@/components/admin/SupplierManagerClient";
import AdminHubTabs, { syncTabToUrl } from "@/components/admin/AdminHubTabs";
import SupplierManagerClient from "@/components/admin/SupplierManagerClient";
import AdminCodexClient from "@/components/admin/AdminCodexClient";
import LocketAutoClient from "@/components/admin/LocketAutoClient";

interface SystemHubClientProps {
  initialSuppliers: SupplierWithMappings[];
  initialMappings: ProductMappingItem[];
  products: AvailableProduct[];
}

type SystemTab = "suppliers" | "codex" | "locket-auto";

function parseTab(raw: string | null): SystemTab {
  if (raw === "codex" || raw === "locket-auto") return raw;
  return "suppliers";
}

export default function SystemHubClient({
  initialSuppliers,
  initialMappings,
  products,
}: SystemHubClientProps) {
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<SystemTab>(parseTab(searchParams.get("tab")));

  const handleTabChange = (tabId: string) => {
    const next = parseTab(tabId);
    setActiveTab(next);
    syncTabToUrl(next);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">NCC &amp; Tự động hóa</h1>
        <p className="text-sm text-slate-400 mt-1">
          Quản lý nguồn hàng Dropship, giám sát hạn mức Codex/ModelAPI và Auto Locket Gold.
        </p>
      </div>

      <AdminHubTabs
        activeTab={activeTab}
        onChange={handleTabChange}
        ariaLabel="Chuyển giữa Nhà cung cấp, Codex và Auto Locket"
        tabs={[
          {
            id: "suppliers",
            label: "Nhà cung cấp",
            badge: initialSuppliers.filter((s) => s.isActive).length,
            badgeTone: "neutral",
            icon: <Truck className="h-4 w-4" />,
          },
          {
            id: "codex",
            label: "Codex & ModelAPI",
            icon: <Sparkles className="h-4 w-4" />,
          },
          {
            id: "locket-auto",
            label: "Auto Locket Gold",
            icon: <Zap className="h-4 w-4" />,
          },
        ]}
      />

      {activeTab === "suppliers" && (
        <SupplierManagerClient
          initialSuppliers={initialSuppliers}
          initialMappings={initialMappings}
          products={products}
        />
      )}
      {activeTab === "codex" && <AdminCodexClient />}
      {activeTab === "locket-auto" && <LocketAutoClient />}
    </div>
  );
}
