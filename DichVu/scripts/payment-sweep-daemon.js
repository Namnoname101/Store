// Standalone Daemon Script for Fly.io process group or background worker
// Usage: node scripts/payment-sweep-daemon.js

const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

const SWEEP_INTERVAL_SECONDS = Math.max(
  15,
  parseInt(process.env.SWEEP_INTERVAL_SECONDS || "60", 10) || 60
);
const SUPPLIER_SYNC_INTERVAL_SECONDS = Math.max(
  60,
  parseInt(process.env.SUPPLIER_SYNC_INTERVAL_SECONDS || "900", 10) || 900
);
const CRON_SECRET = (process.env.CRON_SECRET || "").trim();
const APP_PORT = process.env.PORT || "3000";

const MAX_AUTO_RETRIES_PER_ORDER = 2;
const RETRY_BACKOFF_MS = 5 * 60 * 1000;
const retryTracker = new Map(); // orderId -> { count, lastAttemptAt }
let isSweeping = false;
let isSyncing = false;

async function ensureSqliteWal() {
  try {
    await prisma.$executeRawUnsafe("PRAGMA journal_mode = WAL;");
    await prisma.$executeRawUnsafe("PRAGMA busy_timeout = 5000;");
    await prisma.$executeRawUnsafe("PRAGMA synchronous = NORMAL;");
  } catch (err) {
    console.warn("[DaemonRunner] Could not set SQLite WAL pragmas:", err?.message || err);
  }
}

function pruneRetryTracker() {
  const cutoff = Date.now() - 4 * 60 * 60 * 1000;
  for (const [key, val] of retryTracker.entries()) {
    if (val.lastAttemptAt < cutoff) retryTracker.delete(key);
  }
}

async function triggerSupplierSync() {
  if (isSyncing) return;
  if (!CRON_SECRET) {
    console.warn("[SupplierSyncDaemon] CRON_SECRET not set; skipping sync trigger.");
    return;
  }
  isSyncing = true;
  const url = `http://127.0.0.1:${APP_PORT}/api/cron/sync-suppliers`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "x-cron-secret": CRON_SECRET,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(120000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.warn(`[SupplierSyncDaemon] Sync failed (HTTP ${res.status}):`, text.slice(0, 200));
      return;
    }
    const data = await res.json();
    if (data.ok) {
      console.log(
        `[SupplierSyncDaemon ${new Date().toISOString()}] Synced ${data.syncedCount}/${data.totalMappings} mappings (${data.pausedCount} OOS) in ${data.durationMs}ms.`
      );
    }
  } catch (err) {
    console.warn(`[SupplierSyncDaemon] Could not connect to sync endpoint (${err.message}).`);
  } finally {
    isSyncing = false;
  }
}

async function triggerDailyDigestIfDue() {
  if (!CRON_SECRET) return;
  const url = `http://127.0.0.1:${APP_PORT}/api/cron/daily-digest`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "x-cron-secret": CRON_SECRET,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) return;
    const data = await res.json();
    if (data.ok && data.sent) {
      console.log(
        `[AutoPilotDigest ${new Date().toISOString()}] Sent daily digest (${data.dateKey}): ${data.shownCount}/${data.totalCandidates}.`
      );
    }
  } catch (err) {
    console.warn(`[AutoPilotDigest] Could not reach daily-digest (${err.message}).`);
  }
}

async function runSweepCycle() {
  if (isSweeping) return;
  isSweeping = true;
  const now = new Date();
  const startTime = Date.now();
  pruneRetryTracker();

  try {
    // 1. Mark expired active payment intents
    const expiredIntents = await prisma.paymentIntent.updateMany({
      where: { status: "ACTIVE", expiresAt: { lt: now } },
      data: { status: "EXPIRED" },
    });

    // 2. Expire pending orders (skip OVERPAID orders held for owner review) and return coupon slots
    const expirableOrders = await prisma.order.findMany({
      where: {
        status: "PENDING",
        expiresAt: { lt: now },
        OR: [
          { reconciliationStatus: null },
          { reconciliationStatus: { not: "OVERPAID" } },
        ],
      },
      select: { id: true, couponId: true },
      take: 100,
    });

    let expiredOrderCount = 0;
    for (const ord of expirableOrders) {
      await prisma.$transaction(async (tx) => {
        const res = await tx.order.updateMany({
          where: { id: ord.id, status: "PENDING" },
          data: { status: "EXPIRED" },
        });
        if (res.count === 1) {
          expiredOrderCount++;
          if (ord.couponId) {
            await tx.coupon.updateMany({
              where: { id: ord.couponId, usedCount: { gt: 0 } },
              data: { usedCount: { decrement: 1 } },
            });
          }
        }
      });
    }

    // 3. Release unconfirmed inventory reservations
    const releasedStock = await prisma.productItem.updateMany({
      where: { status: "RESERVED", reservedUntil: { lt: now } },
      data: { status: "AVAILABLE", orderId: null, reservedUntil: null },
    });

    // 4. Bounded auto-retry ONLY transient failed dropship orders (max 2 retries, 5m backoff)
    if (CRON_SECRET) {
      const failedDropshipOrders = await prisma.order.findMany({
        where: {
          status: "PAID",
          upstreamStatus: "FAILED",
          createdAt: { gte: new Date(Date.now() - 2 * 60 * 60 * 1000) },
        },
        select: { id: true, orderCode: true, upstreamError: true },
        take: 5,
      });

      for (const failedOrder of failedDropshipOrders) {
        const errText = String(failedOrder.upstreamError || "").toLowerCase();
        // NEVER auto-retry non-transient / ambiguous timeout / anti-loss / balance errors
        if (
          /timeout|aborted|anti-loss|giá vốn|nguy cơ đã tạo đơn|không hợp lệ|insufficient|balance|số dư|hết hàng|out of stock|invalid/i.test(
            errText
          )
        ) {
          continue;
        }
        const entry = retryTracker.get(failedOrder.id) || { count: 0, lastAttemptAt: 0 };
        if (entry.count >= MAX_AUTO_RETRIES_PER_ORDER) continue;
        if (Date.now() - entry.lastAttemptAt < RETRY_BACKOFF_MS) continue;

        retryTracker.set(failedOrder.id, { count: entry.count + 1, lastAttemptAt: Date.now() });

        try {
          const retryUrl = `http://127.0.0.1:${APP_PORT}/api/admin/orders/${failedOrder.id}/retry-upstream`;
          const res = await fetch(retryUrl, {
            method: "POST",
            headers: {
              "x-internal-secret": CRON_SECRET,
              "Content-Type": "application/json",
            },
            signal: AbortSignal.timeout(25000),
          });
          if (res.ok) {
            retryTracker.delete(failedOrder.id);
            console.log(`[PaymentSweepDaemon] Auto-retry succeeded for ${failedOrder.orderCode}`);
          }
        } catch (err) {
          console.warn(`[PaymentSweepDaemon] Auto-retry error for ${failedOrder.orderCode}:`, err.message);
        }
      }
    }

    const durationMs = Date.now() - startTime;
    if (expiredIntents.count > 0 || expiredOrderCount > 0 || releasedStock.count > 0) {
      console.log(
        `[PaymentSweepDaemon ${new Date().toISOString()}] Expired: ${expiredIntents.count} intents, ${expiredOrderCount} orders. Released: ${releasedStock.count} stock items (${durationMs}ms)`
      );
    }
  } catch (error) {
    console.error("[PaymentSweepDaemon Error]:", error);
  } finally {
    isSweeping = false;
  }
}

async function main() {
  await ensureSqliteWal();
  console.log(
    `[DaemonRunner] Starting background workers: Payment Sweep (${SWEEP_INTERVAL_SECONDS}s), Supplier Sync (${SUPPLIER_SYNC_INTERVAL_SECONDS}s)...`
  );

  await runSweepCycle();
  setInterval(runSweepCycle, SWEEP_INTERVAL_SECONDS * 1000);
  setTimeout(triggerSupplierSync, 10000);
  setInterval(triggerSupplierSync, SUPPLIER_SYNC_INTERVAL_SECONDS * 1000);
  setTimeout(triggerDailyDigestIfDue, 35000);
  setInterval(triggerDailyDigestIfDue, SUPPLIER_SYNC_INTERVAL_SECONDS * 1000);

  const shutdown = async () => {
    console.log("[DaemonRunner] Shutting down cleanly...");
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

process.on("unhandledRejection", (reason) => {
  console.error("[DaemonRunner] Unhandled rejection:", reason);
});

main().catch(async (err) => {
  console.error("[DaemonRunner Fatal]:", err);
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
});
