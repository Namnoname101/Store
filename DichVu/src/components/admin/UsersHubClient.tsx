"use client";

import React, { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Users, Sparkles } from "lucide-react";
import type { AdminUserItem, AdminUsersStats } from "@/components/admin/UsersManagerClient";
import AdminHubTabs, { syncTabToUrl } from "@/components/admin/AdminHubTabs";
import UsersManagerClient from "@/components/admin/UsersManagerClient";
import AffiliatesManagerClient from "@/components/admin/AffiliatesManagerClient";

interface UsersHubClientProps {
  initialUsers: AdminUserItem[];
  initialStats: AdminUsersStats;
  pendingWithdrawalsCount: number;
}

export default function UsersHubClient({
  initialUsers,
  initialStats,
  pendingWithdrawalsCount,
}: UsersHubClientProps) {
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<"users" | "affiliates">(
    searchParams.get("tab") === "affiliates" ? "affiliates" : "users"
  );

  const handleTabChange = (tabId: string) => {
    const next = tabId === "affiliates" ? "affiliates" : "users";
    setActiveTab(next);
    syncTabToUrl(next);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Khách hàng &amp; CTV</h1>
        <p className="text-sm text-slate-400 mt-1">
          Quản lý tài khoản, cộng/trừ ví thành viên và duyệt yêu cầu rút tiền hoa hồng CTV.
        </p>
      </div>

      <AdminHubTabs
        activeTab={activeTab}
        onChange={handleTabChange}
        ariaLabel="Chuyển giữa Thành viên và Cộng tác viên"
        tabs={[
          {
            id: "users",
            label: "Thành viên & Ví",
            badge: initialUsers.length,
            badgeTone: "neutral",
            icon: <Users className="h-4 w-4" />,
          },
          {
            id: "affiliates",
            label: "CTV & Rút tiền",
            badge: pendingWithdrawalsCount,
            badgeTone: "warning",
            icon: <Sparkles className="h-4 w-4" />,
          },
        ]}
      />

      {activeTab === "users" ? (
        <UsersManagerClient initialUsers={initialUsers} initialStats={initialStats} />
      ) : (
        <AffiliatesManagerClient embedded />
      )}
    </div>
  );
}
