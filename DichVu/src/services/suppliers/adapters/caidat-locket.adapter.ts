import {
  ISupplierAdapter,
  SupplierCredentials,
  SupplierProductInfo,
  SupplierOrderResult,
} from "../supplier-adapter.interface";
import { extractLocketUsernameFromNote } from "@/lib/locket-username";

interface CaidatPlan {
  id: string;
  name: string;
  amount: number;
  duration_days: number | null;
}

interface CaidatPlansResponse {
  ok: boolean;
  balance?: number;
  trials_open?: boolean;
  lifetime_available?: boolean | null;
  plans?: CaidatPlan[];
}

export interface CloudflareAiKeyPair {
  accountId: string;
  token: string;
}

const DEFAULT_CAIDAT_BASE_URL = "https://caidat.xyz/api/v1";

/**
 * Parses one or more Cloudflare AI key pairs from env/apiSecret string.
 * Supported formats:
 * - "account_id:token"
 * - "account_id1:token1,account_id2:token2" (comma / semicolon / newline separated)
 * - "account_id token" (single space-separated pair)
 */
export function parseCloudflareAiKeys(raw?: string | null): CloudflareAiKeyPair[] {
  if (!raw || typeof raw !== "string") return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];

  const entries = trimmed
    .split(/[\r\n,;]+/)
    .map((e) => e.trim())
    .filter(Boolean);

  const pairs: CloudflareAiKeyPair[] = [];
  for (const entry of entries) {
    let accountId = "";
    let token = "";

    const colonIdx = entry.indexOf(":");
    if (colonIdx > 0) {
      accountId = entry.slice(0, colonIdx).trim();
      token = entry.slice(colonIdx + 1).trim();
    } else {
      const parts = entry.split(/\s+/).filter(Boolean);
      if (parts.length >= 2) {
        accountId = parts[0].trim();
        token = parts[1].trim();
      }
    }

    if (accountId && token) {
      pairs.push({ accountId, token });
    }
  }

  return pairs;
}

/**
 * Adapter for Locket Gold iOS DNS Partner REST API v1 (https://caidat.xyz/api/v1)
 * Auth: Authorization: Bearer <API_KEY>
 * Plans: "year" (1 năm - 10.000đ), "vv" (Vĩnh viễn - 30.000đ)
 */
export class CaidatLocketAdapter implements ISupplierAdapter {
  private cache = new Map<
    string,
    { timestamp: number; data: CaidatPlansResponse }
  >();
  private CACHE_TTL_MS = 20 * 1000;
  private cfKeyCursor = 0;

  private pickCloudflareAiKey(creds: SupplierCredentials): CloudflareAiKeyPair | null {
    const pool = parseCloudflareAiKeys(
      creds.apiSecret?.trim() || process.env.LOCKET_CLOUDFLARE_AI_KEYS
    );
    if (pool.length === 0) return null;
    const picked = pool[this.cfKeyCursor % pool.length];
    this.cfKeyCursor = (this.cfKeyCursor + 1) % pool.length;
    return picked;
  }

  private async attachCloudflareAiKey(params: {
    baseUrl: string;
    apiKey: string;
    username: string;
    cfKey: CloudflareAiKeyPair;
  }): Promise<boolean> {
    try {
      const res = await fetch(
        `${params.baseUrl}/accounts/${encodeURIComponent(params.username)}/ai-key`,
        {
          method: "POST",
          headers: this.buildHeaders(params.apiKey),
          body: JSON.stringify({
            account_id: params.cfKey.accountId,
            token: params.cfKey.token,
          }),
          signal: AbortSignal.timeout(10000),
        }
      );

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        console.warn(
          `[CaidatLocketAdapter] Auto attach Cloudflare AI key failed for @${params.username} (${res.status}): ${errText}`
        );
        return false;
      }

      const payload = await res.json().catch(() => null);
      return Boolean(payload?.ok || payload?.has_key);
    } catch (err: any) {
      console.warn(
        `[CaidatLocketAdapter] Auto attach Cloudflare AI key error for @${params.username}:`,
        err?.message || err
      );
      return false;
    }
  }

  private formatBaseUrl(baseUrl?: string): string {
    return (baseUrl?.trim() || DEFAULT_CAIDAT_BASE_URL).replace(/\/+$/, "");
  }

  private buildHeaders(
    apiKey: string,
    idempotencyKey?: string
  ): Record<string, string> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${apiKey.trim()}`,
    };
    if (idempotencyKey) {
      headers["Idempotency-Key"] = idempotencyKey;
    }
    return headers;
  }

  public async checkBalance(creds: SupplierCredentials): Promise<number> {
    const baseUrl = this.formatBaseUrl(creds.baseUrl);
    const res = await fetch(`${baseUrl}/me`, {
      method: "GET",
      headers: this.buildHeaders(creds.apiKey),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      throw new Error(`Locket DNS checkBalance failed (HTTP ${res.status})`);
    }

    const data = await res.json().catch(() => null);
    if (!data?.ok || data.balance === undefined || !Number.isFinite(Number(data.balance))) {
      throw new Error("Locket DNS checkBalance response invalid");
    }
    return Math.round(Number(data.balance));
  }

  private async fetchPlans(
    creds: SupplierCredentials
  ): Promise<CaidatPlansResponse> {
    const baseUrl = this.formatBaseUrl(creds.baseUrl);
    const cacheKey = `${baseUrl}:${creds.apiKey.trim()}`;
    const now = Date.now();
    const cached = this.cache.get(cacheKey);
    if (cached && now - cached.timestamp < this.CACHE_TTL_MS) {
      return cached.data;
    }

    const res = await fetch(`${baseUrl}/plans`, {
      method: "GET",
      headers: this.buildHeaders(creds.apiKey),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Locket DNS API error (${res.status}): ${errText}`);
    }

    const data: CaidatPlansResponse = await res.json();
    this.cache.set(cacheKey, { timestamp: now, data });
    return data;
  }

  public async fetchProductInfo(
    creds: SupplierCredentials,
    supplierProductCode: string
  ): Promise<SupplierProductInfo> {
    const payload = await this.fetchPlans(creds);
    const plans = Array.isArray(payload?.plans) ? payload.plans : [];
    const targetCode = String(supplierProductCode).trim().toLowerCase();

    const found = plans.find(
      (p) =>
        String(p.id).trim().toLowerCase() === targetCode ||
        String(p.name || "").trim().toLowerCase() === targetCode
    );

    if (!found) {
      return {
        supplierProductCode: String(supplierProductCode).trim(),
        name: "Gói Locket Gold không tìm thấy",
        price: 0,
        inStock: 0,
      };
    }

    const isUnavailableLifetime =
      found.id === "vv" && payload.lifetime_available === false;

    return {
      supplierProductCode: String(found.id),
      name: String(found.name || ""),
      price: Math.round(Number(found.amount ?? 0)),
      inStock: isUnavailableLifetime ? 0 : 999999,
    };
  }

  private extractDnsUrl(payload: any): string | undefined {
    const candidates = [
      payload?.dns_url,
      payload?.profile_url,
      payload?.order?.dns_url,
      payload?.order?.profile_url,
      payload?.account?.dns_url,
      payload?.data?.dns_url,
      payload?.data?.order?.dns_url,
    ];
    for (const c of candidates) {
      if (typeof c === "string" && c.trim().startsWith("http")) {
        return c.trim();
      }
    }
    return undefined;
  }

  private extractOrderCode(payload: any): string | undefined {
    const candidates = [
      payload?.order_code,
      payload?.code,
      payload?.order?.order_code,
      payload?.order?.code,
      payload?.data?.order_code,
      payload?.id,
    ];
    for (const c of candidates) {
      if (c !== undefined && c !== null && String(c).trim().length > 0) {
        return String(c).trim();
      }
    }
    return undefined;
  }

  private formatDeliveredSecret(params: {
    username: string;
    planId: string;
    dnsUrl?: string;
    aiKeyAttached?: boolean;
  }): string {
    const planLabel =
      params.planId === "vv"
        ? "Locket Gold Vĩnh Viễn (iOS DNS)"
        : params.planId === "year"
        ? "Locket Gold 1 Năm (365 ngày • iOS DNS)"
        : `Locket Gold (${params.planId})`;

    const lines = [
      `Username Locket: @${params.username}`,
      `Gói đã kích hoạt: ${planLabel}`,
    ];

    if (params.dnsUrl) {
      lines.push(`Link cài hồ sơ DNS (Mở bằng Safari trên iOS): ${params.dnsUrl}`);
    }

    if (params.aiKeyAttached) {
      lines.push(
        `Filter AI: Đã kích hoạt sẵn tự động (Cài DNS xong dùng ngay, không cần tự tạo key Cloudflare)`
      );
    }

    lines.push(
      `Hướng dẫn nhanh: Gỡ sạch mọi DNS cũ -> Mở link trên bằng Safari -> Cài đặt -> Đã tải về hồ sơ -> Cài đặt -> Cài đặt chung -> Giới thiệu -> Cài đặt tin cậy chứng nhận -> Bật tin cậy "Locket Private CA" -> Tắt hẳn app Locket mở lại (KHÔNG bật VPN).`
    );

    return lines.join("\n");
  }

  public async buyProduct(
    creds: SupplierCredentials,
    supplierProductCode: string,
    quantity: number,
    orderCode: string,
    extra?: any
  ): Promise<SupplierOrderResult> {
    if (quantity > 1) {
      return {
        success: false,
        deliveredKeys: [],
        error: "Gói Locket Gold DNS chỉ hỗ trợ kích hoạt từng tài khoản (số lượng = 1 mỗi đơn).",
      };
    }

    if (process.env.CI === "true" || process.env.DISABLE_LIVE_SUPPLIER === "true") {
      return {
        success: false,
        deliveredKeys: [],
        error: "Live supplier ordering disabled in CI environment.",
      };
    }

    const planId = String(supplierProductCode).trim().toLowerCase();
    const username = extractLocketUsernameFromNote(
      extra?.customerNote,
      extra?.link
    );

    if (!username) {
      return {
        success: false,
        deliveredKeys: [],
        error:
          "Thiếu Username Locket hợp lệ trong đơn hàng. Vui lòng liên hệ hỗ trợ để cung cấp @username Locket.",
      };
    }

    // Price Safety Check if expectedPrice is provided
    if (extra?.expectedPrice && Number(extra.expectedPrice) > 0) {
      try {
        const info = await this.fetchProductInfo(creds, planId);
        if (info.price > 0 && info.price > Number(extra.expectedPrice)) {
          return {
            success: false,
            deliveredKeys: [],
            error: `PRICE_SAFETY_VIOLATION: Giá gói nguồn (${info.price.toLocaleString(
              "vi-VN"
            )}đ) vượt giá vốn dự kiến (${Number(extra.expectedPrice).toLocaleString(
              "vi-VN"
            )}đ).`,
          };
        }
      } catch {
        // Non-fatal if pre-check fails; upstream order endpoint validates balance & plan
      }
    }

    const baseUrl = this.formatBaseUrl(creds.baseUrl);
    const idempotencyKey = `dt_${orderCode}_${username}_${planId}`;

    try {
      const res = await fetch(`${baseUrl}/orders`, {
        method: "POST",
        headers: this.buildHeaders(creds.apiKey, idempotencyKey),
        body: JSON.stringify({
          username,
          plan_id: planId,
        }),
        signal: AbortSignal.timeout(20000),
      });

      const payload = await res.json().catch(() => null);

      if (!res.ok || !payload?.ok) {
        const rawErr =
          payload?.message ||
          payload?.error ||
          payload?.detail ||
          `HTTP ${res.status}`;
        const lowerErr = String(rawErr).toLowerCase();

        if (
          res.status === 402 ||
          lowerErr.includes("balance") ||
          lowerErr.includes("số dư") ||
          lowerErr.includes("không đủ") ||
          lowerErr.includes("insufficient")
        ) {
          return {
            success: false,
            deliveredKeys: [],
            rawResponse: payload,
            error: `Số dư ví nhà cung cấp không đủ (${rawErr}).`,
          };
        }

        return {
          success: false,
          deliveredKeys: [],
          rawResponse: payload,
          error: `Lỗi kích hoạt Locket Gold (${res.status}): ${rawErr}`,
        };
      }

      const upstreamOrderId = this.extractOrderCode(payload);
      let dnsUrl = this.extractDnsUrl(payload);

      // Fallback 1: Fetch order detail if dns_url not immediately present
      if (!dnsUrl && upstreamOrderId) {
        try {
          const orderRes = await fetch(
            `${baseUrl}/orders/${encodeURIComponent(upstreamOrderId)}`,
            {
              method: "GET",
              headers: this.buildHeaders(creds.apiKey),
              signal: AbortSignal.timeout(10000),
            }
          );
          if (orderRes.ok) {
            const orderDetail = await orderRes.json().catch(() => null);
            dnsUrl = this.extractDnsUrl(orderDetail);
          }
        } catch {
          // Ignore and try account lookup
        }
      }

      // Fallback 2: Fetch account detail by username to retrieve dns_url
      if (!dnsUrl) {
        try {
          const accRes = await fetch(
            `${baseUrl}/accounts/${encodeURIComponent(username)}`,
            {
              method: "GET",
              headers: this.buildHeaders(creds.apiKey),
              signal: AbortSignal.timeout(10000),
            }
          );
          if (accRes.ok) {
            const accDetail = await accRes.json().catch(() => null);
            dnsUrl = this.extractDnsUrl(accDetail);
          }
        } catch {
          // Non-fatal
        }
      }

      // Auto-attach Shop Cloudflare AI key so customer gets Filter AI immediately (non-fatal)
      let aiKeyAttached = false;
      const cfKey = this.pickCloudflareAiKey(creds);
      if (cfKey) {
        aiKeyAttached = await this.attachCloudflareAiKey({
          baseUrl,
          apiKey: creds.apiKey,
          username,
          cfKey,
        });
      }

      const formatted = this.formatDeliveredSecret({
        username,
        planId,
        dnsUrl,
        aiKeyAttached,
      });

      const deliveredKeys = Array.from(
        { length: Math.max(1, quantity) },
        () => formatted
      );

      return {
        success: true,
        upstreamOrderId: upstreamOrderId || idempotencyKey,
        deliveredKeys,
        rawResponse: payload,
      };
    } catch (err: any) {
      return {
        success: false,
        deliveredKeys: [],
        error: `Lỗi kết nối Locket DNS API: ${err?.message || err}`,
      };
    }
  }
}
