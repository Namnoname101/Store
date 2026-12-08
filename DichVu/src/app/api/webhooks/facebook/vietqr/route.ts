import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { SUPPORTED_BANKS } from "@/lib/vietqr";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const vietQrPngCache = new Map<string, { buf: Buffer; expiresAt: number }>();

function resolveBankBin(bankCode: string): string {
  const clean = bankCode.trim().toUpperCase();
  const bank = SUPPORTED_BANKS[clean] || SUPPORTED_BANKS.TPB;
  return bank?.bin || "970423";
}

/**
 * Serves a genuine `image/png` VietQR payment image for an existing order code.
 * Facebook Messenger & Smax.ai require real PNG/JPG images (img.vietqr.io quick-links return SVG).
 */
export async function GET(req: NextRequest) {
  const orderCode = (req.nextUrl.searchParams.get("order") || "").trim().toUpperCase();
  if (!/^ORD[A-Z0-9]{4,12}$/.test(orderCode)) {
    return NextResponse.json({ ok: false, error: "Invalid order code" }, { status: 400 });
  }

  const cached = vietQrPngCache.get(orderCode);
  if (cached && cached.expiresAt > Date.now()) {
    return new NextResponse(new Uint8Array(cached.buf), {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Content-Length": String(cached.buf.length),
        "Cache-Control": "public, max-age=300",
      },
    });
  }

  const order = await prisma.order.findUnique({
    where: { orderCode },
    select: { orderCode: true, totalAmount: true },
  });

  if (!order) {
    return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });
  }

  const bankId = process.env.BANK_ID || "TPB";
  const accountNo = process.env.BANK_ACCOUNT_NO || "93320022006";
  const accountName = process.env.BANK_ACCOUNT_NAME || "TRUONG CONG QUANG DAI";
  const acqId = resolveBankBin(bankId);

  try {
    const res = await fetch("https://api.vietqr.io/v2/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accountNo,
        accountName,
        acqId,
        amount: Math.round(order.totalAmount),
        addInfo: order.orderCode,
        format: "text",
        template: "compact2",
      }),
      signal: AbortSignal.timeout(8000),
    });

    const data = await res.json().catch(() => null);
    const dataUrl: string = data?.data?.qrDataURL || "";
    if (!res.ok || data?.code !== "00" || !dataUrl.includes("base64,")) {
      return NextResponse.json(
        { ok: false, error: data?.desc || "Failed to generate VietQR PNG" },
        { status: 502 }
      );
    }

    const base64 = dataUrl.slice(dataUrl.indexOf("base64,") + "base64,".length);
    const pngBuf = Buffer.from(base64, "base64");

    // Keep lightweight cache (max 100 entries, 10m TTL)
    if (vietQrPngCache.size > 100) {
      const oldest = vietQrPngCache.keys().next().value;
      if (oldest) vietQrPngCache.delete(oldest);
    }
    vietQrPngCache.set(orderCode, { buf: pngBuf, expiresAt: Date.now() + 10 * 60 * 1000 });

    return new NextResponse(new Uint8Array(pngBuf), {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Content-Length": String(pngBuf.length),
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "VietQR generation timeout" },
      { status: 504 }
    );
  }
}
