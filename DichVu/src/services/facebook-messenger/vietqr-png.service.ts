import { SUPPORTED_BANKS } from "@/lib/vietqr";

export interface BankTransferInfo {
  bankCode: string;
  bankShortName: string;
  bin: string;
  accountNo: string;
  accountName: string;
}

const vietQrPngCache = new Map<string, { buf: Buffer; expiresAt: number }>();
const inFlightVietQr = new Map<string, Promise<Buffer | null>>();

export function getBankTransferInfo(): BankTransferInfo {
  const bankCode = (process.env.BANK_ID || "TPB").trim().toUpperCase();
  const bank = SUPPORTED_BANKS[bankCode] || SUPPORTED_BANKS.TPB;
  return {
    bankCode: bank?.code || "TPB",
    bankShortName: bank?.shortName || "TPBank",
    bin: bank?.bin || "970423",
    accountNo: (process.env.BANK_ACCOUNT_NO || "93320022006").trim(),
    accountName: (process.env.BANK_ACCOUNT_NAME || "TRUONG CONG QUANG DAI").trim(),
  };
}

export function getCachedVietQrPng(orderCode: string): Buffer | null {
  const key = orderCode.trim().toUpperCase();
  const cached = vietQrPngCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.buf;
  }
  if (cached) {
    vietQrPngCache.delete(key);
  }
  return null;
}

/**
 * Generates (or returns cached/coalesced) genuine PNG bytes for an order's VietQR code.
 * Coalesces concurrent callers for the same orderCode so pre-warming during checkout
 * and Facebook Messenger CDN's immediate GET request share a single upstream call.
 */
export async function getOrGenerateVietQrPng(params: {
  orderCode: string;
  totalAmount: number;
  timeoutMs?: number;
}): Promise<Buffer | null> {
  const key = params.orderCode.trim().toUpperCase();
  const existing = getCachedVietQrPng(key);
  if (existing) return existing;

  const inflight = inFlightVietQr.get(key);
  if (inflight) return inflight;

  const bank = getBankTransferInfo();
  const work = (async (): Promise<Buffer | null> => {
    try {
      const res = await fetch("https://api.vietqr.io/v2/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountNo: bank.accountNo,
          accountName: bank.accountName,
          acqId: bank.bin,
          amount: Math.round(params.totalAmount),
          addInfo: key,
          format: "text",
          template: "compact2",
        }),
        signal: AbortSignal.timeout(params.timeoutMs ?? 8000),
      });

      const data = await res.json().catch(() => null);
      const dataUrl: string = data?.data?.qrDataURL || "";
      if (!res.ok || data?.code !== "00" || !dataUrl.includes("base64,")) {
        return null;
      }

      const base64 = dataUrl.slice(dataUrl.indexOf("base64,") + "base64,".length);
      const pngBuf = Buffer.from(base64, "base64");

      if (vietQrPngCache.size >= 100) {
        const oldest = vietQrPngCache.keys().next().value;
        if (oldest) vietQrPngCache.delete(oldest);
      }
      vietQrPngCache.set(key, {
        buf: pngBuf,
        expiresAt: Date.now() + 10 * 60 * 1000,
      });

      return pngBuf;
    } catch {
      return null;
    } finally {
      inFlightVietQr.delete(key);
    }
  })();

  inFlightVietQr.set(key, work);
  return work;
}

/**
 * Starts warming the VietQR PNG cache immediately upon order creation in the background (non-blocking by default)
 * so the bridge JSON returns in ~20ms while api.vietqr.io finishes in parallel before Facebook CDN fetches the PNG.
 */
export async function prewarmVietQrPng(params: {
  orderCode: string;
  totalAmount: number;
  maxWaitMs?: number;
}): Promise<void> {
  if (
    process.env.NODE_ENV === "test" ||
    process.env.VITEST ||
    process.env.CI ||
    process.env.JEST_WORKER_ID !== undefined
  ) {
    return;
  }

  const warmPromise = getOrGenerateVietQrPng({
    orderCode: params.orderCode,
    totalAmount: params.totalAmount,
    timeoutMs: 8000,
  }).catch(() => null);

  const waitMs = params.maxWaitMs ?? 0;
  if (waitMs <= 0) {
    void warmPromise;
    return;
  }

  await Promise.race([
    warmPromise,
    new Promise<void>((resolve) => setTimeout(resolve, waitMs)),
  ]);
}
