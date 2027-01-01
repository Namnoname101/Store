export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import prisma, { SyncSnapshotStatus } from "@/lib/prisma";
import { ModelApiService } from "@/services/modelapi/modelapi.service";
import { requireAdminAuth } from "@/lib/admin-auth";

async function computeAndSaveSnapshot() {
  const [sourceBalance, liveRemain] = await Promise.all([
    ModelApiService.fetchSourceBalance(),
    ModelApiService.fetchActiveTokensRemainSummary().catch(() => null),
  ]);

  let totalCustomerObligationQuota = 0;
  if (liveRemain && typeof liveRemain.totalRemainQuota === "number") {
    totalCustomerObligationQuota = liveRemain.totalRemainQuota;
  } else {
    const activeBindings = await prisma.customerApiKeyBinding.findMany({
      where: { status: "ACTIVE" },
      select: { totalCreditUsd: true },
    });
    totalCustomerObligationQuota = activeBindings.reduce(
      (sum, b) => sum + ModelApiService.usdToQuota(b.totalCreditUsd),
      0
    );
  }

  const sourceQuotaTotal = Number(sourceBalance.quota || 0);
  const sourceQuotaUsed = Number(sourceBalance.usedQuota || 0);
  const sourceBalanceUsd = Number(sourceBalance.balanceUsd || 0);

  let status: string = SyncSnapshotStatus.HEALTHY;
  if (totalCustomerObligationQuota > 0) {
    const ratio = sourceQuotaTotal / totalCustomerObligationQuota;
    if (ratio < 1.0) {
      status = SyncSnapshotStatus.CRITICAL;
    } else if (ratio < 1.2) {
      status = SyncSnapshotStatus.WARNING_LOW_BALANCE;
    }
  }

  return prisma.modelApiSyncSnapshot.create({
    data: {
      sourceQuotaTotal,
      sourceQuotaUsed,
      sourceBalanceUsd,
      totalCustomerObligationQuota,
      status,
    },
  });
}

export async function GET(req: NextRequest) {
  try {
    const admin = await requireAdminAuth(req);
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let latest = await prisma.modelApiSyncSnapshot.findFirst({
      orderBy: { createdAt: "desc" },
    });

    if (!latest) {
      latest = await computeAndSaveSnapshot();
    }

    return NextResponse.json({
      success: true,
      snapshot: latest,
    });
  } catch (err: any) {
    console.error("[GET /api/admin/codex/snapshot Error]:", err);
    return NextResponse.json(
      { error: "Lỗi tải snapshot Codex Gateway" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdminAuth(req);
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const snapshot = await computeAndSaveSnapshot();
    return NextResponse.json({
      success: true,
      snapshot,
    });
  } catch (err: any) {
    console.error("[POST /api/admin/codex/snapshot Error]:", err);
    return NextResponse.json(
      { error: "Lỗi cập nhật snapshot Codex Gateway" },
      { status: 500 }
    );
  }
}
