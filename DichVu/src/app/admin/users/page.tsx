import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { listAdminUsers } from "@/services/admin-users.service";
import UsersHubClient from "@/components/admin/UsersHubClient";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const [{ users, stats }, pendingWithdrawalsCount] = await Promise.all([
    listAdminUsers(),
    prisma.withdrawalRequest.count({ where: { status: "PENDING" } }),
  ]);

  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center text-slate-400">
          Đang tải danh sách thành viên...
        </div>
      }
    >
      <UsersHubClient
        initialUsers={users}
        initialStats={stats}
        pendingWithdrawalsCount={pendingWithdrawalsCount}
      />
    </Suspense>
  );
}
