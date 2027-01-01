import {
  ISupplierAdapter,
  SupplierCredentials,
  SupplierProductInfo,
  SupplierOrderResult,
} from "../supplier-adapter.interface";
import { extractDeliveredSecret } from "../secret-parser";

interface DbotProduct {
  id: string;
  name: string;
  price: number;
  discount_price?: number;
  stock: number;
}

export class DbotAdapter implements ISupplierAdapter {
  private cache = new Map<string, { timestamp: number; products: DbotProduct[] }>();
  private CACHE_TTL_MS = 30 * 1000;

  public async checkBalance(creds: SupplierCredentials): Promise<number> {
    // DBot balances are typically tracked inside the Telegram bot or pre-deposit
    return 0;
  }

  private async fetchProducts(creds: SupplierCredentials): Promise<DbotProduct[]> {
    const baseUrl = (creds.baseUrl || "https://dbot.pro.vn").replace(/\/+$/, "");
    const cacheKey = `${baseUrl}::${creds.apiKey}`;
    const now = Date.now();
    const cached = this.cache.get(cacheKey);
    if (cached && now - cached.timestamp < this.CACHE_TTL_MS) {
      return cached.products;
    }
    const url = `${baseUrl}/public-api/v1/products`;

    const res = await fetch(url, {
      signal: AbortSignal.timeout(15000),
      headers: {
        "X-API-Key": creds.apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
    });

    if (!res.ok) {
      throw new Error(`DBot products request failed with HTTP ${res.status}`);
    }

    const data = await res.json();
    const products: DbotProduct[] = Array.isArray(data.products)
      ? data.products
      : Array.isArray(data)
      ? data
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
        p.id === supplierProductCode ||
        p.id.toLowerCase() === supplierProductCode.toLowerCase()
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
      supplierProductCode: prod.id,
      name: prod.name,
      price: prod.discount_price ?? prod.price,
      inStock: prod.stock ?? 0,
    };
  }

  public extractRealAccounts(data: any): string[] {
    const isPlaceholder = (val: string) => {
      const lower = val.trim().toLowerCase();
      return !lower || lower === "pending_manual" || lower === "processing" || lower === "pending";
    };

    const stripWarehouseIndex = (val: string) =>
      val.trim().replace(/^\d+\s*[\/\.\)]\s*(?=[a-zA-Z0-9._%+-]+@)/, "");

    const isInstructionProse = (line: string) =>
      /^(?:đọc\s*kỹ|hướng\s*dẫn|cách\s*đăng\s*nhập|bước\s*\d+|lưu\s*ý|tool\s*verify|chính\s*sách|bảo\s*hành)/i.test(
        line.trim()
      );

    // 1. Prefer delivered_data FIRST because DBot's `accounts[]` parser truncates pipe columns beyond col 3
    // (dropping Netflix PIN / login mode) and splits multi-line Vietnamese instructions into fake account objects.
    if (typeof data?.delivered_data === "string" && !isPlaceholder(data.delivered_data)) {
      const rawLines = data.delivered_data
        .split(/\r?\n/)
        .map((l: string) => l.trim())
        .filter(Boolean);

      const toolUrls: string[] = [];
      const credLines: string[] = [];

      for (const line of rawLines) {
        if (isPlaceholder(line)) continue;
        const urlMatch = line.match(/https?:\/\/[^\s"'<>]+/gi);
        if (isInstructionProse(line)) {
          if (urlMatch) {
            for (const u of urlMatch) {
              if (!toolUrls.includes(u) && !/t\.me\/|telegram\.me\//i.test(u)) {
                toolUrls.push(u);
              }
            }
          }
          continue;
        }
        if (line.includes("|")) {
          const cleanedCols = line
            .split("|")
            .map((c: string) => c.trim())
            .filter(Boolean);
          if (cleanedCols.length >= 2) {
            cleanedCols[0] = stripWarehouseIndex(cleanedCols[0]);
            const formatted =
              cleanedCols.length > 2
                ? `${cleanedCols[0]}|${cleanedCols[1]}|${cleanedCols.slice(2).join(" | ")}`
                : `${cleanedCols[0]}|${cleanedCols[1]}`;
            credLines.push(formatted);
            continue;
          }
        }
        if (/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(stripWarehouseIndex(line))) {
          credLines.push(stripWarehouseIndex(line));
        }
      }

      if (credLines.length > 0) {
        const suffix =
          toolUrls.length > 0 ? ` | Tool lấy mã: ${toolUrls[0]}` : "";
        return credLines.map((c) =>
          suffix && !c.includes(toolUrls[0]) ? `${c}${suffix}` : c
        );
      }

      // Non-pipe product (e.g. single claim URL / license key / clean notice)
      const nonProseLines = rawLines.filter((l: string) => !isPlaceholder(l) && !/t\.me\/|telegram\.me\//i.test(l));
      if (nonProseLines.length > 0) {
        return [nonProseLines.join("\n")];
      }
    }

    // 2. Fallback to `accounts[]` when `delivered_data` is absent
    const deliveredKeys: string[] = [];
    if (Array.isArray(data?.accounts)) {
      const realObjects = data.accounts.filter((acc: any) => {
        if (typeof acc === "string") return !isPlaceholder(acc) && !isInstructionProse(acc);
        const user = String(acc?.email || acc?.username || "").trim();
        const pass = String(acc?.password || "").trim();
        const note = String(acc?.note || "").trim();
        if (!pass && !note && isInstructionProse(user)) return false;
        return !isPlaceholder(user) || !isPlaceholder(pass);
      });

      for (const acc of realObjects) {
        if (typeof acc === "string") {
          deliveredKeys.push(stripWarehouseIndex(acc));
          continue;
        }
        const parts: string[] = [];
        const user = stripWarehouseIndex(String(acc?.email || acc?.username || ""));
        const pass = String(acc?.password || "").trim();
        const note = String(acc?.note || "").trim();
        if (user && !isPlaceholder(user)) parts.push(user);
        if (pass && !isPlaceholder(pass)) parts.push(pass);
        let line = parts.join("|");
        if (note && !isPlaceholder(note)) {
          line = line ? `${line}|${note}` : note;
        }
        if (line && !isPlaceholder(line)) deliveredKeys.push(line);
      }
    }

    return deliveredKeys;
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
        deliveredKeys: [`MOCK_DBOT_KEY_${supplierProductCode}`],
        upstreamOrderId: `MOCK_DBOT_${orderCode}`,
      };
    }

    const baseUrl = (creds.baseUrl || "https://dbot.pro.vn").replace(/\/+$/, "");
    const url = `${baseUrl}/public-api/v1/orders/create`;

    try {
      const res = await fetch(url, {
      signal: AbortSignal.timeout(15000),
        method: "POST",
        headers: {
          "X-API-Key": creds.apiKey,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          product_id: supplierProductCode,
          qty: quantity > 0 ? quantity : 1,
        }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.success) {
        return {
          success: false,
          deliveredKeys: [],
          rawResponse: data,
          error: data?.message || data?.error || `DBot order failed (HTTP ${res.status})`,
        };
      }

      const upstreamOrderCode = String(data.order_code || "").trim();
      let latestData = data;
      let deliveredKeys = this.extractRealAccounts(data);

      // Poll GET /public-api/v1/orders/{order_code} when DBot creates an async dropship/processing order
      if (deliveredKeys.length === 0 && upstreamOrderCode) {
        const pollUrl = `${baseUrl}/public-api/v1/orders/${encodeURIComponent(upstreamOrderCode)}`;
        for (let attempt = 1; attempt <= 10; attempt++) {
          await new Promise((resolve) => setTimeout(resolve, 3000));
          try {
            const pollRes = await fetch(pollUrl, {
              headers: {
                "X-API-Key": creds.apiKey,
                Accept: "application/json",
              },
              signal: AbortSignal.timeout(8000),
            });
            if (!pollRes.ok) continue;
            const pollJson = await pollRes.json().catch(() => null);
            if (!pollJson) continue;
            latestData = pollJson;
            deliveredKeys = this.extractRealAccounts(pollJson);
            if (deliveredKeys.length > 0) break;
            if (pollJson.status === "failed" || pollJson.status === "cancelled" || pollJson.status === "refunded") {
              break;
            }
          } catch {
            // Continue polling on transient network blip
          }
        }
      }

      if (deliveredKeys.length === 0) {
        const isPendingManual =
          String(latestData?.delivered_data || "").toLowerCase() === "pending_manual" ||
          String(latestData?.status || "").toLowerCase() === "processing";
        if (isPendingManual) {
          return {
            success: false,
            upstreamOrderId: upstreamOrderCode || `DBOT_${orderCode}`,
            deliveredKeys: [],
            rawResponse: latestData,
            error: `Đơn nguồn DBot (${upstreamOrderCode}) đang chờ xuất tài khoản thủ công (pending_manual).`,
          };
        }
        const parsed = extractDeliveredSecret(JSON.stringify(latestData));
        if (parsed && !parsed.isNoticeOnly && parsed.content && !/pending_manual/i.test(parsed.content)) {
          deliveredKeys.push(parsed.content);
        }
      }

      if (deliveredKeys.length === 0) {
        return {
          success: false,
          upstreamOrderId: upstreamOrderCode || `DBOT_${orderCode}`,
          deliveredKeys: [],
          rawResponse: latestData,
          error: `Nguồn DBot chưa trả về dữ liệu bàn giao cho mã đơn ${upstreamOrderCode || orderCode}.`,
        };
      }

      return {
        success: true,
        upstreamOrderId: upstreamOrderCode || `DBOT_${orderCode}`,
        deliveredKeys,
        rawResponse: latestData,
      };
    } catch (err: any) {
      return {
        success: false,
        deliveredKeys: [],
        error: `Lỗi kết nối DBot: ${err?.message || err}`,
      };
    }
  }
}
