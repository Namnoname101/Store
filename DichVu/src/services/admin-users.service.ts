import { prisma, WalletTransactionType } from "@/lib/prisma";

export interface ListAdminUsersOptions {
  search?: string;
  limit?: number;
  offset?: number;
}

export interface AdminUserItem {
  id: string;
  username: string | null;
  email: string | null;
  role: string;
  balance: number;
  totalDeposited: number;
  orderCount: number;
  depositCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminUsersStats {
  totalUsers: number;
  totalBalance: number;
  totalDeposited: number;
}

export interface ListAdminUsersResult {
  users: AdminUserItem[];
  stats: AdminUsersStats;
}

export async function listAdminUsers(
  options: ListAdminUsersOptions = {}
): Promise<ListAdminUsersResult> {
  const { search, limit = 100, offset = 0 } = options;

  const whereClause: any = {};
  if (search && search.trim()) {
    const term = search.trim();
    whereClause.OR = [
      { username: { contains: term } },
      { email: { contains: term } },
    ];
  }

  const [users, agg] = await Promise.all([
    prisma.user.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      take: Math.min(Math.max(1, limit), 200),
      skip: Math.max(0, offset),
      include: {
        _count: {
          select: {
            orders: true,
            depositOrders: true,
          },
        },
      },
    }),
    prisma.user.aggregate({
      _count: { id: true },
      _sum: {
        balance: true,
        totalDeposited: true,
      },
    }),
  ]);

  return {
    users: users.map((u) => ({
      id: u.id,
      username: u.username,
      email: u.email,
      role: u.role,
      balance: u.balance,
      totalDeposited: u.totalDeposited,
      orderCount: u._count.orders,
      depositCount: u._count.depositOrders,
      createdAt: u.createdAt.toISOString(),
      updatedAt: u.updatedAt.toISOString(),
    })),
    stats: {
      totalUsers: agg._count.id,
      totalBalance: agg._sum.balance || 0,
      totalDeposited: agg._sum.totalDeposited || 0,
    },
  };
}

export interface AdjustUserBalanceParams {
  userId: string;
  amount: number;
  reason: string;
  adminNote?: string;
  performedBy?: string;
}

export async function adjustUserBalance({
  userId,
  amount,
  reason,
  adminNote,
  performedBy = "ADMIN",
}: AdjustUserBalanceParams) {
  if (!userId) {
    throw new Error("Mã người dùng không hợp lệ");
  }

  if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount === 0) {
    throw new Error("Số tiền điều chỉnh phải là số nguyên khác 0");
  }

  const cleanAmount = amount;
  if (!reason || !reason.trim()) {
    throw new Error("Vui lòng nhập lý do điều chỉnh số dư");
  }

  const cleanReason = reason.trim();

  try {
    return await prisma.$transaction(async (tx) => {
      const existingUser = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true, balance: true },
      });

      if (!existingUser) {
        throw new Error("Không tìm thấy người dùng");
      }

      // Atomic floor guard prevents concurrent debits from driving balance negative
      const updatedUser = await tx.user.update({
        where:
          cleanAmount < 0
            ? { id: userId, balance: { gte: Math.abs(cleanAmount) } }
            : { id: userId },
        data: {
          balance: { increment: cleanAmount },
        },
      });

      const balanceAfter = updatedUser.balance;
      const balanceBefore = balanceAfter - cleanAmount;

      const txDescription = adminNote
        ? `${cleanReason} (${adminNote.trim()})`
        : cleanReason;

      await tx.walletTransaction.create({
        data: {
          userId,
          type: WalletTransactionType.ADMIN_ADJUST,
          amount: cleanAmount,
          balanceBefore,
          balanceAfter,
          referenceId: `ADJUST-${Date.now()}`,
          description: txDescription,
        },
      });

      await tx.auditLog.create({
        data: {
          action: "ADMIN_BALANCE_ADJUST",
          entityType: "USER",
          entityId: userId,
          performedBy,
          details: JSON.stringify({
            amount: cleanAmount,
            balanceBefore,
            balanceAfter,
            reason: cleanReason,
            adminNote: adminNote?.trim() || null,
          }),
        },
      });

      return {
        success: true,
        user: {
          id: updatedUser.id,
          username: updatedUser.username,
          email: updatedUser.email,
          balance: updatedUser.balance,
          totalDeposited: updatedUser.totalDeposited,
        },
      };
    });
  } catch (err: any) {
    if (err?.code === "P2025") {
      throw new Error("Số dư ví hiện tại không đủ để thực hiện điều chỉnh trừ tiền.");
    }
    throw err;
  }
}
