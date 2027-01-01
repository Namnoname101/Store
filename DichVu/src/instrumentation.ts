export async function register() {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.NODE_ENV !== "test" &&
    process.env.VITEST !== "true" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  ) {
    try {
      const { LocketAutoService } = await import("@/services/locket-auto/locket-auto.service");
      const { LocketAutoWorker } = await import("@/services/locket-auto/locket-auto.worker");
      const cfg = await LocketAutoService.getConfig();
      if (cfg?.isActive) {
        LocketAutoWorker.getInstance()
          .start()
          .catch((err) => {
            console.error("[Instrumentation] Failed to resume LocketAutoWorker:", err);
          });
      }
    } catch (err) {
      console.warn("[Instrumentation] Startup check skipped:", (err as any)?.message || err);
    }
  }
}
