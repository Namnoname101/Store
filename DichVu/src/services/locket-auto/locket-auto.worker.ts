import { LocketAutoService } from "./locket-auto.service";
import { LocketPartnerClient, TriggerPassResult } from "./locket-partner.client";

export interface WorkerStatus {
  isRunning: boolean;
  isExecuting: boolean;
  intervalSeconds: number;
  lastTickAt?: Date | null;
  lastStatus?: string | null;
  lastMessage?: string | null;
}

export class LocketAutoWorker {
  private timer: NodeJS.Timeout | null = null;
  private isStarting = false;
  private isExecuting = false;
  private lastTickAt: Date | null = null;
  private lastStatus: string | null = null;
  private lastMessage: string | null = null;
  private intervalSeconds: number = 60;

  static getInstance(): LocketAutoWorker {
    const globalWithWorker = globalThis as typeof globalThis & {
      __locketAutoWorker?: LocketAutoWorker;
    };
    if (!globalWithWorker.__locketAutoWorker) {
      globalWithWorker.__locketAutoWorker = new LocketAutoWorker();
    }
    return globalWithWorker.__locketAutoWorker;
  }

  public isRunning(): boolean {
    return this.timer !== null;
  }

  public getStatus(): WorkerStatus {
    return {
      isRunning: this.isRunning(),
      isExecuting: this.isExecuting,
      intervalSeconds: this.intervalSeconds,
      lastTickAt: this.lastTickAt,
      lastStatus: this.lastStatus,
      lastMessage: this.lastMessage,
    };
  }

  public async executeOnce(): Promise<TriggerPassResult> {
    if (this.isExecuting) {
      return {
        ok: false,
        status: "COOLDOWN",
        message: "Yêu cầu trước đang được xử lý",
        durationMs: 0,
      };
    }

    this.isExecuting = true;

    try {
      const config = await LocketAutoService.getConfig();

      if (!config || !config.passId || !config.signature) {
        return {
          ok: false,
          status: "FAILED",
          message: "Cấu hình Locket Gold chưa đầy đủ (thiếu passId hoặc signature trong link)",
          durationMs: 0,
        };
      }

      this.intervalSeconds = Math.max(15, Math.min(86400, config.intervalSeconds || 60));

      const result = await LocketPartnerClient.triggerUsePass({
        passId: config.passId,
        linkVersion: config.linkVersion,
        signature: config.signature,
        cookie: config.sessionCookie || undefined,
        csrfToken: config.csrfToken || undefined,
      });

      this.lastTickAt = new Date();
      this.lastStatus = result.status;
      this.lastMessage = result.message;

      await LocketAutoService.recordLog({
        status: result.status,
        jobId: result.jobId,
        message: result.message,
        rawPayload: result.rawPayload,
        durationMs: result.durationMs,
      });

      await LocketAutoService.saveConfig({
        lastRunAt: this.lastTickAt,
        lastStatus: result.status,
        lastMessage: result.message,
        ...(result.status === "SESSION_EXPIRED" ? { isActive: false } : {}),
        // Persist refreshed credentials if partner client returned them
        ...((result as any).refreshedCookie
          ? { sessionCookie: (result as any).refreshedCookie }
          : {}),
        ...((result as any).refreshedCsrfToken
          ? { csrfToken: (result as any).refreshedCsrfToken }
          : {}),
      });

      if (result.status === "SESSION_EXPIRED") {
        this.stop();
      }

      return result;
    } catch (err: any) {
      const errorResult: TriggerPassResult = {
        ok: false,
        status: "FAILED",
        message: err?.message || "Lỗi thực thi worker",
        durationMs: 0,
      };
      this.lastTickAt = new Date();
      this.lastStatus = errorResult.status;
      this.lastMessage = errorResult.message;

      // Best-effort persist exception into DB log so admin sees failures
      await LocketAutoService.recordLog({
        status: "FAILED",
        message: errorResult.message,
        durationMs: 0,
      }).catch(() => {});
      await LocketAutoService.saveConfig({
        lastRunAt: this.lastTickAt,
        lastStatus: "FAILED",
        lastMessage: errorResult.message,
      }).catch(() => {});

      return errorResult;
    } finally {
      this.isExecuting = false;
    }
  }

  public async start(options?: { forceRestart?: boolean }): Promise<void> {
    if (this.isStarting) return;
    if (this.timer && !options?.forceRestart) {
      return;
    }

    this.isStarting = true;
    try {
      if (options?.forceRestart && this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }

      const config = await LocketAutoService.getConfig();
      const nextInterval = Math.max(15, Math.min(86400, config?.intervalSeconds || 60));
      this.intervalSeconds = nextInterval;

      if (this.timer) {
        clearInterval(this.timer);
      }

      this.timer = setInterval(() => {
        this.executeOnce().catch((err) => {
          console.error("[LocketAutoWorker] Interval execution failed:", err);
        });
      }, this.intervalSeconds * 1000);

      await this.executeOnce();
    } finally {
      this.isStarting = false;
    }
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    // Never force-clear isExecuting while an HTTP execution is still in flight
  }
}
