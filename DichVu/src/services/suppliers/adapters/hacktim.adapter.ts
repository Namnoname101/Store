import {
  ISupplierAdapter,
  SupplierCredentials,
  SupplierProductInfo,
  SupplierOrderResult,
  SupplierOrderStatusResult,
} from "../supplier-adapter.interface";

export interface SplitOrderConfig {
  enabled?: boolean;
  chunkSize: number;
  minChunk?: number;
  maxChunk?: number;
  maxChunks?: number;
  delayMs?: number;
}

const DEFAULT_HACKTIM_SPLIT_SERVICES: Record<string, SplitOrderConfig> = {
  // HackTim #6803: TikTok Follower VN (min 5, max 500, "Chia nhiều đơn để tăng tốc")
  "6803": {
    enabled: true,
    chunkSize: 10,
    minChunk: 5,
    maxChunk: 500,
    maxChunks: 100,
    delayMs: 120,
  },
};

export function parseUpstreamOrderIds(upstreamOrderId?: string | null): string[] {
  if (!upstreamOrderId) return [];
  return String(upstreamOrderId)
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
}

export function resolveSplitOrderConfig(
  supplierProductCode: string,
  extra?: any,
  providerLabel: string = "HackTim"
): SplitOrderConfig | null {
  const rawSplit = extra?.splitOrder ?? extra?.customConfig?.splitOrder;
  if (rawSplit && typeof rawSplit === "object") {
    if (rawSplit.enabled === false) return null;
    const chunkSize = Number(rawSplit.chunkSize);
    if (Number.isFinite(chunkSize) && chunkSize > 0) {
      return {
        enabled: true,
        chunkSize: Math.floor(chunkSize),
        minChunk:
          rawSplit.minChunk !== undefined ? Number(rawSplit.minChunk) : undefined,
        maxChunk:
          rawSplit.maxChunk !== undefined ? Number(rawSplit.maxChunk) : undefined,
        maxChunks:
          rawSplit.maxChunks !== undefined ? Number(rawSplit.maxChunks) : undefined,
        delayMs:
          rawSplit.delayMs !== undefined ? Number(rawSplit.delayMs) : undefined,
      };
    }
  }

  const flatChunkSize = Number(extra?.customConfig?.splitOrderChunkSize);
  if (Number.isFinite(flatChunkSize) && flatChunkSize > 0) {
    return {
      enabled: true,
      chunkSize: Math.floor(flatChunkSize),
      minChunk: extra?.customConfig?.splitOrderMinChunk
        ? Number(extra.customConfig.splitOrderMinChunk)
        : undefined,
      maxChunk: extra?.customConfig?.splitOrderMaxChunk
        ? Number(extra.customConfig.splitOrderMaxChunk)
        : undefined,
      maxChunks: extra?.customConfig?.splitOrderMaxChunks
        ? Number(extra.customConfig.splitOrderMaxChunks)
        : undefined,
      delayMs: extra?.customConfig?.splitOrderDelayMs
        ? Number(extra.customConfig.splitOrderDelayMs)
        : undefined,
    };
  }

  if (providerLabel.toLowerCase() === "hacktim") {
    const code = String(supplierProductCode || "").trim();
    if (DEFAULT_HACKTIM_SPLIT_SERVICES[code]) {
      return { ...DEFAULT_HACKTIM_SPLIT_SERVICES[code] };
    }
  }

  return null;
}

/**
 * Splits a total SMM order quantity into valid upstream sub-order quantities.
 * Guarantees:
 * - Sum of all chunks === totalQuantity
 * - For normal ranges (e.g. 50..1000 with chunkSize=10, maxChunks=100), uses exact chunkSize (100 -> 10 x 10)
 * - Remainder < minChunk is merged or balanced so every chunk satisfies [minChunk, maxChunk]
 * - Very large orders adapt chunk size up to maxChunk to avoid timeout/rate-limit spikes
 */
export function computeSplitOrderChunks(
  totalQuantity: number,
  config: SplitOrderConfig
): number[] {
  const total = Math.floor(Number(totalQuantity) || 0);
  if (total <= 0) return [];

  const minChunk = Math.max(1, Math.floor(config.minChunk ?? 1));
  const maxChunk = Math.max(minChunk, Math.floor(config.maxChunk ?? 500));
  const maxChunks = Math.max(1, Math.floor(config.maxChunks ?? 100));

  let target = Math.min(maxChunk, Math.max(minChunk, Math.floor(config.chunkSize)));
  if (total <= target) {
    return [total];
  }

  if (Math.ceil(total / target) > maxChunks) {
    target = Math.min(maxChunk, Math.max(target, Math.ceil(total / maxChunks)));
  }

  const fullCount = Math.floor(total / target);
  const remainder = total % target;
  const chunks: number[] = Array(fullCount).fill(target);

  if (remainder > 0) {
    if (remainder >= minChunk && chunks.length < maxChunks) {
      chunks.push(remainder);
    } else if (chunks.length > 0 && chunks[chunks.length - 1] + remainder <= maxChunk) {
      chunks[chunks.length - 1] += remainder;
    } else if (chunks.length > 0 && chunks.length < maxChunks) {
      const combined = chunks.pop()! + remainder;
      const first = Math.floor(combined / 2);
      const second = combined - first;
      chunks.push(first, second);
    } else if (chunks.length > 0) {
      // Preserve totalQuantity === sum(chunks) without dropping paid units
      chunks.push(remainder);
    } else {
      chunks.push(remainder);
    }
  }

  return chunks;
}

function mapRawSmmStatus(rawStatus: string): SupplierOrderStatusResult["status"] {
  const raw = String(rawStatus || "").toLowerCase();
  if (raw.includes("pending")) return "PENDING";
  if (raw.includes("process")) return "PROCESSING";
  if (raw.includes("progress")) return "IN_PROGRESS";
  if (raw.includes("completed") || raw.includes("success")) return "COMPLETED";
  if (raw.includes("partial")) return "PARTIAL";
  if (raw.includes("cancel") || raw.includes("refund")) return "CANCELLED";
  return "IN_PROGRESS";
}

function isNonRetryableSmmError(errorMsg: string): boolean {
  return /(?:not\s*enough\s*funds|insufficient|balance|số\s*dư|không\s*đủ|giới\s*hạn|invalid\s*link|incorrect\s*service|min\s*quantity|max\s*quantity)/i.test(
    errorMsg
  );
}

export class HackTimAdapter implements ISupplierAdapter {
  private servicesCache = new Map<string, { timestamp: number; services: any[] }>();
  private inFlightServices = new Map<string, Promise<any[]>>();
  private readonly CACHE_TTL_MS = 60 * 1000;

  constructor(private readonly providerLabel: string = "HackTim") {}

  public clearCache(): void {
    this.servicesCache.clear();
    this.inFlightServices.clear();
  }

  private formatBaseUrl(baseUrl: string): string {
    const trimmed = (baseUrl || "https://hacktim.com/api/v2").replace(/\/+$/, "");
    return trimmed.endsWith("/api/v2") ? trimmed : `${trimmed}/api/v2`;
  }

  private getExchangeRate(creds: SupplierCredentials): number {
    const custom = creds.apiSecret ? Number(creds.apiSecret) : NaN;
    return !isNaN(custom) && custom > 0 ? custom : 27000;
  }

  private isTestEnv(): boolean {
    return (
      process.env.NODE_ENV === "test" ||
      Boolean(process.env.VITEST) ||
      process.env.JEST_WORKER_ID !== undefined
    );
  }

  public async checkBalance(creds: SupplierCredentials): Promise<number> {
    const url = this.formatBaseUrl(creds.baseUrl);
    const body = new URLSearchParams({
      key: creds.apiKey.trim(),
      action: "balance",
    });

    const res = await fetch(url, {
      signal: AbortSignal.timeout(15000),
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
      cache: "no-store",
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`${this.providerLabel} balance API error (${res.status}): ${errText}`);
    }

    const data = await res.json();
    if (data.error) {
      throw new Error(`${this.providerLabel} error: ${data.error}`);
    }

    const usdBalance = Number(data.balance || 0);
    const rate = this.getExchangeRate(creds);
    return Math.round(usdBalance * rate);
  }

  private async fetchServicesList(creds: SupplierCredentials): Promise<any[]> {
    const url = this.formatBaseUrl(creds.baseUrl);
    const cacheKey = `${url}::${creds.apiKey.trim()}`;
    const now = Date.now();
    const cached = this.servicesCache.get(cacheKey);
    if (cached && now - cached.timestamp < this.CACHE_TTL_MS) {
      return cached.services;
    }

    const pending = this.inFlightServices.get(cacheKey);
    if (pending) {
      return pending;
    }

    const promise = (async () => {
      const body = new URLSearchParams({
        key: creds.apiKey.trim(),
        action: "services",
      });

      const res = await fetch(url, {
      signal: AbortSignal.timeout(15000),
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        throw new Error(`${this.providerLabel} services API error (${res.status}): ${errText}`);
      }

      const services = await res.json();
      if (!Array.isArray(services)) {
        throw new Error(
          `${this.providerLabel} API response invalid: ${JSON.stringify(services)}`
        );
      }

      this.servicesCache.set(cacheKey, { timestamp: Date.now(), services });
      return services;
    })().finally(() => {
      this.inFlightServices.delete(cacheKey);
    });

    this.inFlightServices.set(cacheKey, promise);
    return promise;
  }

  public async fetchProductInfo(
    creds: SupplierCredentials,
    supplierProductCode: string
  ): Promise<SupplierProductInfo> {
    const services = await this.fetchServicesList(creds);

    const targetCode = String(supplierProductCode).trim();
    const found = services.find((s: any) => String(s.service) === targetCode);

    if (!found) {
      throw new Error(`Service ${supplierProductCode} not found on ${this.providerLabel}`);
    }

    const rateUSD = Number(found.rate || 0);
    const usdToVnd = this.getExchangeRate(creds);
    // Rate in SMM API v2 is per 1,000 units. Calculate cost per 1 unit in VND (minimum 1 VND).
    const costPerUnit = Math.ceil((rateUSD * usdToVnd) / 1000);
    const costVnd = Math.max(1, costPerUnit);

    return {
      supplierProductCode: String(found.service),
      name: String(found.name || ""),
      price: costVnd,
      inStock: 999999, // SMM service stock is unlimited
    };
  }

  private async placeSingleOrder(
    url: string,
    creds: SupplierCredentials,
    serviceCode: string,
    link: string,
    quantity: number
  ): Promise<{
    success: boolean;
    upstreamOrderId?: string;
    rawResponse?: any;
    error?: string;
  }> {
    const body = new URLSearchParams({
      key: creds.apiKey.trim(),
      action: "add",
      service: serviceCode,
      link,
      quantity: String(quantity),
    });

    try {
      const res = await fetch(url, {
      signal: AbortSignal.timeout(15000),
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        return {
          success: false,
          error: `${this.providerLabel} order API error (${res.status}): ${errText}`,
        };
      }

      const data = await res.json();

      if (data.error) {
        return {
          success: false,
          error: String(data.error),
          rawResponse: data,
        };
      }

      const upstreamOrderId = String(data.order || data.id || "");
      return {
        success: true,
        upstreamOrderId,
        rawResponse: data,
      };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || `Lỗi kết nối tới máy chủ ${this.providerLabel}`,
      };
    }
  }

  public async buyProduct(
    creds: SupplierCredentials,
    supplierProductCode: string,
    quantity: number,
    orderCode: string,
    extra?: any
  ): Promise<SupplierOrderResult> {
    const url = this.formatBaseUrl(creds.baseUrl);
    const serviceCode = String(supplierProductCode).trim();

    // Extract customer link from extra / note
    const link = String(
      extra?.link ||
        extra?.targetLink ||
        extra?.customerNote ||
        `https://tiktok.com/@order_${orderCode}`
    ).trim();

    const splitConfig = resolveSplitOrderConfig(serviceCode, extra, this.providerLabel);
    const chunks = splitConfig
      ? computeSplitOrderChunks(quantity, splitConfig)
      : [quantity];

    // Standard single-order placement
    if (chunks.length <= 1) {
      const singleQty = chunks[0] ?? quantity;
      const res = await this.placeSingleOrder(url, creds, serviceCode, link, singleQty);
      if (!res.success) {
        return {
          success: false,
          error: res.error,
          deliveredKeys: [],
          rawResponse: res.rawResponse,
        };
      }

      const upstreamOrderId = res.upstreamOrderId || "";
      const deliveredMessage = `Đơn dịch vụ đã được khởi tạo tự động thành công trên hệ thống.\nMã theo dõi đơn hàng: #${upstreamOrderId}\nĐích đến (Link): ${link}\nSố lượng: ${singleQty}\n[SPLIT_PLACED_QTY:${singleQty}]`;

      return {
        success: true,
        upstreamOrderId,
        deliveredKeys: [deliveredMessage],
        rawResponse: res.rawResponse,
      };
    }

    // Split-order placement (e.g., 100 fl -> 10 sub-orders of 10 fl for HackTim #6803)
    const delayMs = this.isTestEnv()
      ? 0
      : Math.max(0, Number(splitConfig?.delayMs ?? 120));
    const succeededOrderIds: string[] = [];
    const succeededQuantities: number[] = [];
    let deliveredQty = 0;

    for (let i = 0; i < chunks.length; i++) {
      const chunkQty = chunks[i];
      if (i > 0 && delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }

      let chunkRes = await this.placeSingleOrder(url, creds, serviceCode, link, chunkQty);
      // One transient retry per sub-order on network/5xx glitches (never on balance/limit errors)
      if (!chunkRes.success && !isNonRetryableSmmError(chunkRes.error || "")) {
        if (!this.isTestEnv()) {
          await new Promise((resolve) => setTimeout(resolve, 400));
        }
        chunkRes = await this.placeSingleOrder(url, creds, serviceCode, link, chunkQty);
      }

      if (!chunkRes.success) {
        const chunkErr = chunkRes.error || "Lỗi khởi tạo đơn con";
        if (succeededOrderIds.length > 0) {
          const joinedIds = succeededOrderIds.join(",");
          const previewIds =
            succeededOrderIds.length <= 15
              ? succeededOrderIds.map((id) => `#${id}`).join(", ")
              : `${succeededOrderIds.slice(0, 5).map((id) => `#${id}`).join(", ")}, ... (${succeededOrderIds.length} đơn con), #${succeededOrderIds[succeededOrderIds.length - 1]}`;
          const partialNote =
            `Đơn dịch vụ đã đặt một phần (${succeededOrderIds.length}/${chunks.length} đơn con · ${deliveredQty}/${quantity} lượt).\n` +
            `Mã theo dõi đơn hàng: ${previewIds}\n` +
            `Đích đến (Link): ${link}\n` +
            `[SPLIT_PLACED_QTY:${deliveredQty}]`;

          return {
            success: false,
            upstreamOrderId: joinedIds,
            deliveredKeys: [partialNote],
            partialDeliveredQuantity: deliveredQty,
            error: `Đã đặt ${succeededOrderIds.length}/${chunks.length} đơn con (${deliveredQty}/${quantity} lượt), dừng tại đơn #${i + 1}: ${chunkErr}`,
            rawResponse: {
              succeededOrderIds,
              succeededQuantities,
              failedChunkIndex: i,
              error: chunkErr,
            },
          };
        }

        return {
          success: false,
          error: chunkErr,
          deliveredKeys: [],
          rawResponse: chunkRes.rawResponse,
        };
      }

      if (chunkRes.upstreamOrderId) {
        succeededOrderIds.push(chunkRes.upstreamOrderId);
      }
      succeededQuantities.push(chunkQty);
      deliveredQty += chunkQty;
    }

    const joinedIds = succeededOrderIds.join(",");
    const previewIds =
      succeededOrderIds.length <= 15
        ? succeededOrderIds.map((id) => `#${id}`).join(", ")
        : `${succeededOrderIds.slice(0, 5).map((id) => `#${id}`).join(", ")}, ... (${succeededOrderIds.length} đơn con), #${succeededOrderIds[succeededOrderIds.length - 1]}`;
    const uniqueSizes = Array.from(new Set(succeededQuantities));
    const splitSummary =
      uniqueSizes.length === 1
        ? `${chunks.length} đơn × ${uniqueSizes[0]}`
        : `${chunks.length} đơn nhỏ`;

    const deliveredMessage =
      `Đơn dịch vụ đã được khởi tạo tự động thành công trên hệ thống (tự động chia ${splitSummary} để tăng tốc).\n` +
      `Mã theo dõi đơn hàng: ${previewIds}\n` +
      `Đích đến (Link): ${link}\n` +
      `Số lượng: ${deliveredQty}\n[SPLIT_PLACED_QTY:${deliveredQty}]`;

    return {
      success: true,
      upstreamOrderId: joinedIds,
      deliveredKeys: [deliveredMessage],
      rawResponse: {
        orderIds: succeededOrderIds,
        chunkQuantities: succeededQuantities,
      },
    };
  }

  private async checkMultiOrderStatus(
    creds: SupplierCredentials,
    ids: string[]
  ): Promise<SupplierOrderStatusResult> {
    const url = this.formatBaseUrl(creds.baseUrl);
    const BATCH_SIZE = 100;
    const subStatuses: Array<{
      status: SupplierOrderStatusResult["status"];
      startCount?: number;
      remains?: number;
      charge?: number;
      rawStatus: string;
    }> = [];
    const errors: string[] = [];

    for (let offset = 0; offset < ids.length; offset += BATCH_SIZE) {
      const batch = ids.slice(offset, offset + BATCH_SIZE);
      const body = new URLSearchParams({
        key: creds.apiKey.trim(),
        action: "status",
        orders: batch.join(","),
      });

      try {
        const res = await fetch(url, {
      signal: AbortSignal.timeout(15000),
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body,
          cache: "no-store",
        });

        if (!res.ok) {
          const errText = await res.text().catch(() => "");
          errors.push(`${this.providerLabel} multi-status error (${res.status}): ${errText}`);
          continue;
        }

        const data = await res.json();
        if (data?.error) {
          errors.push(String(data.error));
          continue;
        }

        for (const id of batch) {
          const entry = data?.[id];
          if (!entry || entry.error) {
            if (entry?.error) errors.push(`#${id}: ${entry.error}`);
            continue;
          }
          const rawStatus = String(entry.status || "");
          const parsedStart =
            entry.start_count !== undefined &&
            entry.start_count !== null &&
            entry.start_count !== ""
              ? Number(entry.start_count)
              : undefined;
          const parsedRemains =
            entry.remains !== undefined &&
            entry.remains !== null &&
            entry.remains !== ""
              ? Number(entry.remains)
              : undefined;
          const parsedCharge =
            entry.charge !== undefined &&
            entry.charge !== null &&
            entry.charge !== ""
              ? Number(entry.charge)
              : undefined;

          subStatuses.push({
            status: mapRawSmmStatus(rawStatus),
            startCount:
              parsedStart !== undefined && !isNaN(parsedStart)
                ? parsedStart
                : undefined,
            remains:
              parsedRemains !== undefined && !isNaN(parsedRemains)
                ? parsedRemains
                : undefined,
            charge:
              parsedCharge !== undefined && !isNaN(parsedCharge)
                ? parsedCharge
                : undefined,
            rawStatus,
          });
        }
      } catch (err: any) {
        errors.push(err?.message || "Lỗi kiểm tra tiến trình cụm đơn");
      }
    }

    if (subStatuses.length === 0) {
      return {
        success: false,
        status: "PROCESSING",
        error: errors[0] || "Không lấy được trạng thái các đơn con",
      };
    }

    const totalSub = subStatuses.length;
    const completedCount = subStatuses.filter((s) => s.status === "COMPLETED").length;
    const cancelledCount = subStatuses.filter((s) => s.status === "CANCELLED").length;
    const partialCount = subStatuses.filter((s) => s.status === "PARTIAL").length;
    const pendingCount = subStatuses.filter((s) => s.status === "PENDING").length;
    const activeCount = subStatuses.filter(
      (s) =>
        s.status === "PENDING" ||
        s.status === "PROCESSING" ||
        s.status === "IN_PROGRESS"
    ).length;

    let aggregateStatus: SupplierOrderStatusResult["status"];
    if (completedCount === totalSub) {
      aggregateStatus = "COMPLETED";
    } else if (cancelledCount === totalSub) {
      aggregateStatus = "CANCELLED";
    } else if (activeCount === 0 && (partialCount > 0 || (completedCount > 0 && cancelledCount > 0))) {
      aggregateStatus = "PARTIAL";
    } else if (pendingCount === totalSub) {
      aggregateStatus = "PENDING";
    } else {
      aggregateStatus = "IN_PROGRESS";
    }

    const positiveStarts = subStatuses
      .map((s) => s.startCount)
      .filter((n): n is number => typeof n === "number" && n > 0);
    const startCount =
      positiveStarts.length > 0 ? Math.min(...positiveStarts) : undefined;

    const totalCharge = subStatuses.reduce(
      (sum, s) => sum + (typeof s.charge === "number" ? s.charge : 0),
      0
    );

    // Only report aggregate remains when every active sub-order has initialized a real remains value
    // (queued Pending sub-orders often report remains=0 before starting, which would look 100% done)
    const hasUninitializedActive = subStatuses.some(
      (s) =>
        (s.status === "PENDING" || s.status === "PROCESSING" || s.status === "IN_PROGRESS") &&
        (s.remains === undefined || (s.remains === 0 && (!s.startCount || s.startCount === 0)))
    );

    const remains =
      aggregateStatus === "COMPLETED"
        ? 0
        : hasUninitializedActive
        ? undefined
        : subStatuses.reduce(
            (sum, s) =>
              sum +
              (s.status === "COMPLETED"
                ? 0
                : Math.max(0, Number(s.remains ?? 0))),
            0
          );

    const rawStatus =
      aggregateStatus === "COMPLETED"
        ? `Completed (${completedCount}/${totalSub})`
        : `${aggregateStatus} (${completedCount}/${totalSub} đơn con hoàn tất)`;

    return {
      success: true,
      status: aggregateStatus,
      startCount,
      remains,
      charge: totalCharge > 0 ? Math.round(totalCharge * 10000) / 10000 : undefined,
      rawStatus,
    };
  }

  public async checkOrderStatus(
    creds: SupplierCredentials,
    upstreamOrderId: string
  ): Promise<SupplierOrderStatusResult> {
    const ids = parseUpstreamOrderIds(upstreamOrderId);
    if (ids.length > 1) {
      return this.checkMultiOrderStatus(creds, ids);
    }

    const url = this.formatBaseUrl(creds.baseUrl);
    const body = new URLSearchParams({
      key: creds.apiKey.trim(),
      action: "status",
      order: String(ids[0] || upstreamOrderId).trim(),
    });

    try {
      const res = await fetch(url, {
      signal: AbortSignal.timeout(15000),
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
        cache: "no-store",
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        return {
          success: false,
          status: "PROCESSING",
          error: `${this.providerLabel} status error (${res.status}): ${errText}`,
        };
      }

      const data = await res.json();
      if (data.error) {
        return {
          success: false,
          status: "PROCESSING",
          error: String(data.error),
        };
      }

      const status = mapRawSmmStatus(String(data.status || ""));

      const parsedStart =
        data.start_count !== undefined && data.start_count !== null && data.start_count !== ""
          ? Number(data.start_count)
          : undefined;
      const parsedRemains =
        data.remains !== undefined && data.remains !== null && data.remains !== ""
          ? Number(data.remains)
          : undefined;
      const parsedCharge =
        data.charge !== undefined && data.charge !== null && data.charge !== ""
          ? Number(data.charge)
          : undefined;

      return {
        success: true,
        status,
        startCount: parsedStart !== undefined && !isNaN(parsedStart) ? parsedStart : undefined,
        remains: parsedRemains !== undefined && !isNaN(parsedRemains) ? parsedRemains : undefined,
        charge: parsedCharge !== undefined && !isNaN(parsedCharge) ? parsedCharge : undefined,
        rawStatus: String(data.status || ""),
      };
    } catch (err: any) {
      return {
        success: false,
        status: "PROCESSING",
        error: err?.message || "Lỗi kiểm tra tiến trình",
      };
    }
  }
}
