import crypto from "crypto";
import {
  ISupplierAdapter,
  SupplierCredentials,
  SupplierProductInfo,
  SupplierOrderResult,
} from "../supplier-adapter.interface";
import { sanitizeDeliveredKeys } from "./taphoammo.adapter";

const DEFAULT_BASE_URL = "https://dshop.clawd.io.vn/api/buyer/v1";
const CACHE_TTL_MS = 15_000;

type DShopProduct = {
  product_id?: unknown;
  title?: unknown;
  category?: unknown;
  price_vnd?: unknown;
  available_quantity?: unknown;
  stock_unlimited?: unknown;
};

type DShopEnvelope = {
  data?: any;
  error?: { code?: unknown; message?: unknown; order_code?: unknown };
};

function sanitizeSecret(value: unknown, apiKey: string): unknown {
  if (typeof value === "string") {
    return value
      .replaceAll(apiKey, "[redacted]")
      .replace(/Bearer\s+\S+/gi, "Bearer [redacted]");
  }
  if (Array.isArray(value)) return value.map((item) => sanitizeSecret(item, apiKey));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, sanitizeSecret(item, apiKey)])
    );
  }
  return value;
}

export function buildDShopRequestId(orderCode?: string): string {
  if (!orderCode?.trim()) return `req_${crypto.randomBytes(12).toString("hex")}`;

  const source = orderCode.trim();
  const normalized = source.replace(/[^A-Za-z0-9_-]/g, "_");
  const suffix = crypto.createHash("sha256").update(source).digest("hex").slice(0, 8);
  const base = normalized.length >= 8 ? normalized : `req_${normalized}`;
  if (base.length <= 64 && base.length >= 8 && base === source) return base;
  return `${base.slice(0, 55)}_${suffix}`.slice(0, 64);
}

export class DShopApiAdapter implements ISupplierAdapter {
  private productsCache = new Map<string, { timestamp: number; products: DShopProduct[] }>();

  private baseUrl(creds: SupplierCredentials): string {
    const apiUrl = (creds as SupplierCredentials & { apiUrl?: string }).apiUrl;
    return (apiUrl || creds.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  private headers(creds: SupplierCredentials, post = false): Record<string, string> {
    return {
      Authorization: `Bearer ${creds.apiKey}`,
      Accept: "application/json",
      ...(post ? { "Content-Type": "application/json" } : {}),
    };
  }

  private async request(
    creds: SupplierCredentials,
    path: string,
    init: RequestInit = {}
  ): Promise<{ response: Response; json: DShopEnvelope | null }> {
    const response = await fetch(`${this.baseUrl(creds)}${path}`, {
      ...init,
      headers: { ...this.headers(creds, init.method === "POST"), ...init.headers },
      signal: init.signal || AbortSignal.timeout(15_000),
    });
    const json = (await response.json().catch(() => null)) as DShopEnvelope | null;
    if (!response.ok) this.invalidate(creds);
    return { response, json };
  }

  private cacheKey(creds: SupplierCredentials): string {
    return `${this.baseUrl(creds)}::${creds.apiKey}`;
  }

  private invalidate(creds: SupplierCredentials): void {
    this.productsCache.delete(this.cacheKey(creds));
  }

  private errorMessage(json: DShopEnvelope | null, status: number, apiKey: string): string {
    const code = String(json?.error?.code || "").trim();
    const apiMessage = String(json?.error?.message || "").replaceAll(apiKey, "[redacted]");
    if (code === "INSUFFICIENT_BALANCE" || status === 402) {
      return `INSUFFICIENT_BALANCE: Số dư ví DShop chưa đủ${apiMessage ? ` (${apiMessage})` : ""}`;
    }
    if (["INSUFFICIENT_STOCK", "STOCK_CHANGED", "NOT_FULFILLABLE"].includes(code)) {
      return `${code}: Sản phẩm DShop không đủ tồn kho để xử lý${apiMessage ? ` (${apiMessage})` : ""}`;
    }
    if (code === "PRODUCT_NOT_AVAILABLE" || status === 422) {
      return `${code || "PRODUCT_NOT_AVAILABLE"}: Sản phẩm DShop hiện không khả dụng${apiMessage ? ` (${apiMessage})` : ""}`;
    }
    if (code === "RATE_LIMITED" || status === 429) {
      return `RATE_LIMITED: DShop đang giới hạn yêu cầu${apiMessage ? ` (${apiMessage})` : ""}`;
    }
    return `${code ? `${code}: ` : ""}${apiMessage || `DShop API request failed (HTTP ${status})`}`;
  }

  public async checkBalance(creds: SupplierCredentials): Promise<number> {
    const { response, json } = await this.request(creds, "/balance");
    if (!response.ok) throw new Error(this.errorMessage(json, response.status, creds.apiKey));
    return Math.round(Number(json?.data?.balance_vnd ?? 0));
  }

  private async fetchProducts(creds: SupplierCredentials): Promise<DShopProduct[]> {
    const key = this.cacheKey(creds);
    const cache = this.productsCache.get(key);
    if (cache && Date.now() - cache.timestamp < CACHE_TTL_MS) return cache.products;

    try {
      const { response, json } = await this.request(creds, "/products");
      if (!response.ok) throw new Error(this.errorMessage(json, response.status, creds.apiKey));
      const products = Array.isArray(json?.data) ? json.data : [];
      this.productsCache.set(key, { timestamp: Date.now(), products });
      return products;
    } catch (error) {
      this.invalidate(creds);
      throw error;
    }
  }

  public async fetchProductInfo(
    creds: SupplierCredentials,
    supplierProductCode: string
  ): Promise<SupplierProductInfo> {
    const target = supplierProductCode.trim();
    const products = await this.fetchProducts(creds);
    const product =
      products.find((item) => String(item.product_id ?? "") === target) ||
      products.find((item) => String(item.product_id ?? "").toLowerCase() === target.toLowerCase()) ||
      (() => {
        const matches = products.filter(
          (item) => String(item.title ?? "").trim().toLowerCase() === target.toLowerCase()
        );
        return matches.length === 1 ? matches[0] : undefined;
      })();

    if (!product) throw new Error(`Product not found on DShop API: ${target}`);
    return {
      supplierProductCode: String(product.product_id ?? target),
      name: String(product.title ?? ""),
      price: Math.max(0, Math.round(Number(product.price_vnd ?? 0))),
      inStock:
        product.stock_unlimited === true
          ? 99
          : Math.max(0, Math.floor(Number(product.available_quantity ?? 0))),
    };
  }

  private extractLines(data: any): string[] {
    if (!Array.isArray(data?.items)) return [];
    const lines: string[] = [];
    for (const item of data.items) {
      if (typeof item === "string") lines.push(item);
      else if (item && typeof item === "object") {
        if (Array.isArray(item.lines)) lines.push(...item.lines.filter((line: unknown) => typeof line === "string"));
        else if (typeof item.line === "string") lines.push(item.line);
      }
    }
    return sanitizeDeliveredKeys(lines);
  }

  public async buyProduct(
    creds: SupplierCredentials,
    supplierProductCode: string,
    quantity: number,
    orderCode: string
  ): Promise<SupplierOrderResult> {
    const requestId = buildDShopRequestId(orderCode);
    let latest: DShopEnvelope | null = null;
    let upstreamOrderId: string | undefined;
    try {
      const { response, json } = await this.request(creds, "/purchase", {
        method: "POST",
        body: JSON.stringify({ product_id: supplierProductCode, qty: quantity, request_id: requestId }),
      });
      this.invalidate(creds);
      latest = json;
      if (!response.ok) {
        const retryAfter = Number(response.headers.get("Retry-After") || 0);
        if (response.status === 429 && retryAfter > 0 && retryAfter <= 2) {
          await new Promise((resolve) => setTimeout(resolve, retryAfter * 1000));
        }
        return {
          success: false,
          deliveredKeys: [],
          error: this.errorMessage(json, response.status, creds.apiKey),
          rawResponse: sanitizeSecret(json, creds.apiKey),
        };
      }

      let data = json?.data;
      upstreamOrderId = data?.order_code ? String(data.order_code) : undefined;
      if (data?.status === "paid" && upstreamOrderId) {
        for (let attempt = 0; attempt < 5; attempt++) {
          await new Promise((resolve) => setTimeout(resolve, 1200));
          const polled = await this.request(creds, `/orders/${encodeURIComponent(upstreamOrderId)}`);
          latest = polled.json;
          if (!polled.response.ok) {
            return {
              success: false,
              upstreamOrderId,
              deliveredKeys: [],
              error: this.errorMessage(polled.json, polled.response.status, creds.apiKey),
              rawResponse: sanitizeSecret(latest, creds.apiKey),
            };
          }
          data = polled.json?.data;
          if (data?.status !== "paid") break;
        }
      }

      const deliveredKeys = this.extractLines(data);
      if (data?.status !== "delivered" || deliveredKeys.length < quantity) {
        const code = String(data?.error?.code || json?.error?.code || "");
        const message =
          data?.status === "needs_attention"
            ? `DShop order needs attention${code ? ` (${code})` : ""}`
            : data?.status === "paid"
              ? "DShop order is still paid and has no delivered items after polling"
              : `DShop returned ${deliveredKeys.length} delivered item(s); expected ${quantity}`;
        return {
          success: false,
          upstreamOrderId,
          deliveredKeys,
          error: message,
          rawResponse: sanitizeSecret(latest, creds.apiKey),
        };
      }

      return {
        success: true,
        upstreamOrderId,
        deliveredKeys,
        rawResponse: sanitizeSecret(latest, creds.apiKey),
      };
    } catch (error: any) {
      this.invalidate(creds);
      const message = String(error?.message || "DShop API request failed").replaceAll(creds.apiKey, "[redacted]");
      return {
        success: false,
        upstreamOrderId,
        deliveredKeys: [],
        error: message,
        rawResponse: sanitizeSecret(latest, creds.apiKey),
      };
    }
  }
}
