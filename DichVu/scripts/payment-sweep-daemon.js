// Standalone Daemon Script for Fly.io process group or background worker
// Usage: node scripts/payment-sweep-daemon.js

const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

const SWEEP_INTERVAL_SECONDS = parseInt(process.env.SWEEP_INTERVAL_SECONDS || "60", 10);
const SUPPLIER_SYNC_INTERVAL_SECONDS = parseInt(
  process.env.SUPPLIER_SYNC_INTERVAL_SECONDS || "900",
  10
);
const CRON_SECRET = process.env.CRON_SECRET || "internal_sync_secret_token";
const APP_PORT = process.env.PORT || "3000";

async function triggerSupplierSync() {
  const url = `http://127.0.0.1:${APP_PORT}/api/cron/sync-suppliers`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "x-cron-secret": CRON_SECRET,
        "Content-Type": "application/json",
      },
    });
    if (!res.ok) {
      const text = await res.text();
      console.warn(`[SupplierSyncDaemon] Sync failed (HTTP ${res.status}):`, text);
      return;
    }
    const data = await res.json();
    if (data.ok) {
      console.log(
        `[SupplierSyncDaemon ${new Date().toISOString()}] Synced ${data.syncedCount}/${data.totalMappings} supplier mappings (${data.pausedCount} out of stock, ${data.autoPilotEventsCount || 0} autopilot events) in ${data.durationMs}ms.`
      );
      if (data.errors && data.errors.length > 0) {
        console.warn(`[SupplierSyncDaemon] Errors during sync:`, data.errors);
      }
    }
  } catch (err) {
    console.warn(`[SupplierSyncDaemon] Warning: could not connect to sync endpoint (${err.message}). Will retry.`);
  }
}

async function triggerDailyDigestIfDue() {
  const url = `http://127.0.0.1:${APP_PORT}/api/cron/daily-digest`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "x-cron-secret": CRON_SECRET,
        "Content-Type": "application/json",
      },
    });
    if (!res.ok) return;
    const data = await res.json();
    if (data.ok && data.sent) {
      console.log(
        `[AutoPilotDigest ${new Date().toISOString()}] Sent daily digest (${data.dateKey}): ${data.shownCount}/${data.totalCandidates} candidates.`
      );
    }
  } catch (err) {
    console.warn(`[AutoPilotDigest] Warning: could not reach daily-digest endpoint (${err.message}).`);
  }
}

async function runSweepCycle() {
  const now = new Date();
  const startTime = Date.now();

  try {
    // 1. Mark expired active payment intents
    const expiredIntents = await prisma.paymentIntent.updateMany({
      where: {
        status: "ACTIVE",
        expiresAt: { lt: now },
      },
      data: {
        status: "EXPIRED",
      },
    });

    // 2. Mark pending orders past expiration as EXPIRED
    const expiredOrders = await prisma.order.updateMany({
      where: {
        status: "PENDING",
        expiresAt: { lt: now },
      },
      data: {
        status: "EXPIRED",
      },
    });

    // 3. Release unconfirmed inventory reservations
    const releasedStock = await prisma.productItem.updateMany({
      where: {
        status: "RESERVED",
        reservedUntil: { lt: now },
      },
      data: {
        status: "AVAILABLE",
        orderId: null,
        reservedUntil: null,
      },
    });

    // 4. Auto-retry dropship orders that failed temporarily due to provider cooldown
    const failedDropshipOrders = await prisma.order.findMany({
      where: {
        status: "PAID",
        upstreamStatus: "FAILED",
        createdAt: { gte: new Date(Date.now() - 2 * 60 * 60 * 1000) }
      },
      take: 2
    });

    for (const failedOrder of failedDropshipOrders) {
      try {
        const retryUrl = `http://127.0.0.1:${APP_PORT}/api/admin/orders/${failedOrder.id}/retry-upstream`;
        const res = await fetch(retryUrl, {
          method: "POST",
          headers: {
            "x-internal-secret": CRON_SECRET,
            "Content-Type": "application/json"
          }
        });
        if (res.ok) {
          console.log(`[PaymentSweepDaemon] Auto-retry succeeded for order ${failedOrder.orderCode}`);
        }
      } catch (err) {
        console.warn(`[PaymentSweepDaemon] Auto-retry error for ${failedOrder.orderCode}:`, err.message);
      }
    }

    const durationMs = Date.now() - startTime;
    if (expiredIntents.count > 0 || expiredOrders.count > 0 || releasedStock.count > 0) {
      console.log(
        `[PaymentSweepDaemon ${new Date().toISOString()}] Expired: ${expiredIntents.count} intents, ` +
        `${expiredOrders.count} orders. Released: ${releasedStock.count} stock items (${durationMs}ms)`
      );
    }
  } catch (error) {
    console.error("[PaymentSweepDaemon Error]:", error);
  }
}

async function main() {
  console.log(
    `[DaemonRunner] Starting background workers: Payment Sweep (every ${SWEEP_INTERVAL_SECONDS}s), Supplier Sync (every ${SUPPLIER_SYNC_INTERVAL_SECONDS}s)...`
  );
  
  // Initial sweep
  await runSweepCycle();

  // Periodic sweep loop
  setInterval(runSweepCycle, SWEEP_INTERVAL_SECONDS * 1000);

  // Initial supplier sync after 10s boot grace period
  setTimeout(triggerSupplierSync, 10000);

  // Periodic supplier sync loop (every 15 mins by default)
  setInterval(triggerSupplierSync, SUPPLIER_SYNC_INTERVAL_SECONDS * 1000);

  // Auto-Pilot daily new-product discovery digest (checks VN >= 08:00 & sends max 1/day)
  setTimeout(triggerDailyDigestIfDue, 35000);
  setInterval(triggerDailyDigestIfDue, SUPPLIER_SYNC_INTERVAL_SECONDS * 1000);

  // Graceful shutdown
  const shutdown = async () => {
    console.log("[DaemonRunner] Received shutdown signal. Closing DB connection...");
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

if (require.main === module) {
  main().catch((err) => {
    console.error("[DaemonRunner Fatal Error]:", err);
    process.exit(1);
  });
}

module.exports = { runSweepCycle };
