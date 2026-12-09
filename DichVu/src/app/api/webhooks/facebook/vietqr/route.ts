import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getCachedVietQrPng,
  getOrGenerateVietQrPng,
} from "@/services/facebook-messenger/vietqr-png.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Serves a genuine `image/png` VietQR payment image for an existing order code.
 * Facebook Messenger & Smax.ai require real PNG/JPG images (img.vietqr.io quick-links return SVG).
 */
export async function GET(req: NextRequest) {
  const orderCode = (req.nextUrl.searchParams.get("order") || "").trim().toUpperCase();
  if (!/^ORD[A-Z0-9]{4,12}$/.test(orderCode)) {
    return NextResponse.json({ ok: false, error: "Invalid order code" }, { status: 400 });
  }

  const cached = getCachedVietQrPng(orderCode);
  if (cached) {
    return new NextResponse(new Uint8Array(cached), {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Content-Length": String(cached.length),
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

  const pngBuf = await getOrGenerateVietQrPng({
    orderCode: order.orderCode,
    totalAmount: order.totalAmount,
    timeoutMs: 8000,
  });

  if (!pngBuf) {
    return NextResponse.json(
      { ok: false, error: "Failed to generate VietQR PNG" },
      { status: 502 }
    );
  }

  return new NextResponse(new Uint8Array(pngBuf), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Content-Length": String(pngBuf.length),
      "Cache-Control": "public, max-age=300",
    },
  });
}
