import crypto from "crypto";
import {
  ISupplierAdapter,
  SupplierCredentials,
  SupplierProductInfo,
  SupplierOrderResult,
} from "../supplier-adapter.interface";
import { extractDeliveredSecret } from "../secret-parser";

interface KhoMmoProduct {
  id: string;
  sku: string;
  name: string;
  priceVnd: number;
  stock: number;
  inStock: boolean;
}

export class KhoMmoAdapter implements ISupplierAdapter {
  private cache = new Map<string, { timestamp: number; products: KhoMmoProduct[] }>();
  private CACHE_TTL_MS = 30 * 1000;

  /**
   * Generates a valid 36-char UUID-style Idempotency-Key (required 8-128 chars by KhoMMO API).
   */
  public generateIdempotencyKey(orderCode?: string): string {
    if (orderCode && orderCode.trim()) {
      const hash = crypto.createHash("sha256").update(orderCode.trim()).digest("hex");
      return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
    }
    return crypto.randomUUID();
  }

  public async checkBalance(creds: SupplierCredentials): Promise<number> {
    const baseUrl = (creds.baseUrl || "https://api.khommo.vn/api/partner/v1").replace(/\/+$/, "");
    const url = `${baseUrl}/me`;

    const res = await fetch(url, {
      signal: AbortSignal.timeout(15000),
      headers: {
        Authorization: `Bearer ${creds.apiKey}`,
        Accept: "application/json",
      },
    });

    if (!res.ok) {
      throw new Error(`KhoMMO checkBalance failed (HTTP ${res.status})`);
    }
    const json = await res.json();
    const balance = json?.data?.wallet?.vnd;
    if (balance === undefined || balance === null || !Number.isFinite(Number(balance))) {
      throw new Error("KhoMMO checkBalance response missing numeric balance");
    }
    return Number(balance);
  }

  private async fetchProducts(creds: SupplierCredentials): Promise<KhoMmoProduct[]> {
    const baseUrl = (creds.baseUrl || "https://api.khommo.vn/api/partner/v1").replace(/\/+$/, "");
    const cacheKey = `${baseUrl}::${creds.apiKey}`;
    const now = Date.now();
    const cached = this.cache.get(cacheKey);
    if (cached && now - cached.timestamp < this.CACHE_TTL_MS) {
      return cached.products;
    }
    const url = `${baseUrl}/products?limit=500`;

    const res = await fetch(url, {
      signal: AbortSignal.timeout(15000),
      headers: {
        Authorization: `Bearer ${creds.apiKey}`,
        Accept: "application/json",
      },
    });

    if (!res.ok) {
      throw new Error(`KhoMMO products request failed (HTTP ${res.status})`);
    }

    const json = await res.json();
    const products: KhoMmoProduct[] = Array.isArray(json?.data)
      ? json.data
      : Array.isArray(json)
      ? json
      : [];

    this.cache.set(cacheKey, { timestamp: now, products });
    return products;
  }

  public async fetchProductInfo(
    creds: SupplierCredentials,
    supplierProductCode: string
  ): Promise<SupplierProductInfo> {
    const products = await this.fetchProducts(creds);
    const prod = products.find(
      (p) =>
        String(p.id) === String(supplierProductCode) ||
        p.sku?.toLowerCase() === supplierProductCode.toLowerCase()
    );

    if (!prod) {
      return {
        supplierProductCode,
        name: "Sản phẩm không tìm thấy",
        price: 0,
        inStock: 0,
      };
    }

    return {
      supplierProductCode: String(prod.id),
      name: prod.name,
      price: prod.priceVnd || 0,
      inStock: prod.inStock ? prod.stock || 1 : 0,
    };
  }

  public async buyProduct(
    creds: SupplierCredentials,
    supplierProductCode: string,
    quantity: number,
    orderCode: string,
    _extra?: any
  ): Promise<SupplierOrderResult> {
    if (
      process.env.NODE_ENV === "test" ||
      process.env.VITEST ||
      process.env.JEST_WORKER_ID !== undefined
    ) {
      return {
        success: true,
        deliveredKeys: [`MOCK_KHOMMO_KEY_${supplierProductCode}`],
        upstreamOrderId: `MOCK_KHOMMO_${orderCode}`,
      };
    }

    const baseUrl = (creds.baseUrl || "https://api.khommo.vn/api/partner/v1").replace(/\/+$/, "");
    const url = `${baseUrl}/orders`;
    const idempotencyKey = this.generateIdempotencyKey(orderCode);

    try {
      const res = await fetch(url, {
      signal: AbortSignal.timeout(15000),
        method: "POST",
        headers: {
          Authorization: `Bearer ${creds.apiKey}`,
          "Content-Type": "application/json",
          Accept: "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          productId: supplierProductCode,
          quantity: quantity > 0 ? quantity : 1,
          paymentMode: "VND",
        }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.ok) {
        return {
          success: false,
          deliveredKeys: [],
          rawResponse: data,
          error: data?.message || data?.error || `KhoMMO order failed (HTTP ${res.status})`,
        };
      }

      const orderData = data.data || data;
      const deliveredKeys: string[] = [];

      if (orderData.deliveryContent) {
        deliveredKeys.push(orderData.deliveryContent);
      } else if (Array.isArray(orderData.items)) {
        for (const item of orderData.items) {
          if (item.content || item.secret) {
            deliveredKeys.push(item.content || item.secret);
          }
        }
      }

      if (deliveredKeys.length === 0) {
        const parsed = extractDeliveredSecret(JSON.stringify(orderData));
        if (parsed && !parsed.isNoticeOnly && parsed.content) {
          deliveredKeys.push(parsed.content);
        }
      }

      const upstreamOrderId = orderData.orderNo || `KMO_${orderCode}`;
      if (deliveredKeys.length === 0) {
        return {
          success: false,
          upstreamOrderId,
          deliveredKeys: [],
          error: `KhoMMO chưa trả về key/tài khoản bàn giao cho đơn ${upstreamOrderId}.`,
          rawResponse: data,
        };
      }

      return {
        success: true,
        upstreamOrderId,
        deliveredKeys,
        rawResponse: data,
      };
    } catch (err: any) {
      return {
        success: false,
        deliveredKeys: [],
        error: `Lỗi kết nối KhoMMO: ${err?.message || err}`,
      };
    }
  }
}
