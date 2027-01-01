export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma, WithdrawalStatus, WalletTransactionType } from "@/lib/prisma";
import { requireAdminAuth } from "@/lib/admin-auth";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const admin = await requireAdminAuth(req);
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await Promise.resolve(params);
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "").toUpperCase(); // APPROVE or REJECT
    const adminNote = body.adminNote ? String(body.adminNote).trim().slice(0, 500) : null;

    if (action !== "APPROVE" && action !== "REJECT") {
      return NextResponse.json(
        { error: "Hành động không hợp lệ (chỉ chấp nhận APPROVE hoặc REJECT)" },
        { status: 400 }
      );
    }

    const withdrawal = await prisma.withdrawalRequest.findUnique({
      where: { id },
    });

    if (!withdrawal) {
      return NextResponse.json(
        { error: "Không tìm thấy yêu cầu rút tiền" },
        { status: 404 }
      );
    }

    if (action === "APPROVE") {
      const updated = await prisma.$transaction(async (tx) => {
        const claimed = await tx.withdrawalRequest.updateMany({
          where: { id, status: WithdrawalStatus.PENDING },
          data: {
            status: WithdrawalStatus.APPROVED,
            adminNote: adminNote || "Đã chuyển khoản thành công",
            paidAt: new Date(),
          },
        });
        if (claimed.count !== 1) {
          throw new Error("ALREADY_PROCESSED");
        }
        await tx.auditLog.create({
          data: {
            action: "WITHDRAWAL_APPROVE",
            entityType: "WITHDRAWAL",
            entityId: id,
            details: JSON.stringify({
              withdrawalCode: withdrawal.withdrawalCode,
              amount: withdrawal.amount,
              adminNote,
            }),
            performedBy: admin.username,
          },
        });
        return tx.withdrawalRequest.findUnique({ where: { id } });
      });

      return NextResponse.json({
        success: true,
        message: "Đã duyệt và xác nhận chuyển tiền",
        data: updated,
      });
    }

    // REJECT: atomically claim PENDING status FIRST inside transaction before refunding wallet
    const updated = await prisma.$transaction(async (tx) => {
      const claimed = await tx.withdrawalRequest.updateMany({
        where: { id, status: WithdrawalStatus.PENDING },
        data: {
          status: WithdrawalStatus.REJECTED,
          adminNote: adminNote || "Từ chối bởi Admin",
        },
      });
      if (claimed.count !== 1) {
        throw new Error("ALREADY_PROCESSED");
      }

      const user = await tx.user.update({
        where: { id: withdrawal.userId },
        data: {
          balance: { increment: withdrawal.amount },
        },
      });

      await tx.walletTransaction.create({
        data: {
          userId: withdrawal.userId,
          type: WalletTransactionType.REFUND,
          amount: withdrawal.amount,
          balanceBefore: user.balance - withdrawal.amount,
          balanceAfter: user.balance,
          referenceId: withdrawal.withdrawalCode,
          description: `Hoàn tiền yêu cầu rút tiền bị từ chối (${withdrawal.withdrawalCode}): ${adminNote || "Không có lý do"}`,
        },
      });

      await tx.auditLog.create({
        data: {
          action: "WITHDRAWAL_REJECT",
          entityType: "WITHDRAWAL",
          entityId: id,
          details: JSON.stringify({
            withdrawalCode: withdrawal.withdrawalCode,
            amount: withdrawal.amount,
            adminNote,
          }),
          performedBy: admin.username,
        },
      });

      return tx.withdrawalRequest.findUnique({ where: { id } });
    });

    return NextResponse.json({
      success: true,
      message: "Đã từ chối và hoàn tiền lại vào ví CTV",
      data: updated,
    });
  } catch (error: any) {
    if (error?.message === "ALREADY_PROCESSED") {
      return NextResponse.json(
        { error: "Yêu cầu này đã được xử lý trước đó." },
        { status: 409 }
      );
    }
    console.error("[Admin Resolve Withdrawal Error]:", error);
    return NextResponse.json(
      { error: "Lỗi xử lý yêu cầu rút tiền" },
      { status: 500 }
    );
  }
}
