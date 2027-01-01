import fs from "fs";
import path from "path";
import React from "react";
import { ImageResponse } from "next/og";
import { NextRequest, NextResponse } from "next/server";
import { resolveProductThumbnail } from "@/lib/catalog-grouping";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limiter";
import { resolveProductInstruction } from "@/lib/product-guides";
import {
  hexToRgba,
  resolveStorefrontThumbnailAsset,
  type ParsedStorefrontThumbnail,
} from "@/services/facebook-messenger/fb-product-card-thumb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let cachedFonts: { regular: ArrayBuffer; bold: ArrayBuffer } | null = null;
const cardPngCache = new Map<string, { buf: Buffer; expiresAt: number }>();

async function renderBufferedPng(
  element: React.ReactElement,
  fontOptions:
    | Array<{ name: string; data: ArrayBuffer; weight: 400 | 700; style: "normal" }>
    | undefined,
  cacheKey?: string
): Promise<NextResponse> {
  const imgRes = new ImageResponse(element, {
    width: 1200,
    height: 630,
    fonts: fontOptions,
  });
  const buf = Buffer.from(await imgRes.arrayBuffer());
  if (cacheKey) {
    if (cardPngCache.size >= 30) {
      const oldest = cardPngCache.keys().next().value;
      if (oldest) cardPngCache.delete(oldest);
    }
    cardPngCache.set(cacheKey, { buf, expiresAt: Date.now() + 60 * 60 * 1000 });
  }
  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Content-Length": String(buf.length),
      "Cache-Control": "public, max-age=1800",
    },
  });
}

function loadVietnameseFonts(): { regular: ArrayBuffer; bold: ArrayBuffer } | null {
  if (cachedFonts) return cachedFonts;
  try {
    const fontsDir = path.join(process.cwd(), "public", "fonts");
    const regBuf = fs.readFileSync(path.join(fontsDir, "BeVietnamPro-Regular.ttf"));
    const boldBuf = fs.readFileSync(path.join(fontsDir, "BeVietnamPro-Bold.ttf"));
    cachedFonts = {
      regular: regBuf.buffer.slice(regBuf.byteOffset, regBuf.byteOffset + regBuf.byteLength),
      bold: boldBuf.buffer.slice(boldBuf.byteOffset, boldBuf.byteOffset + boldBuf.byteLength),
    };
    return cachedFonts;
  } catch (err) {
    console.warn("[ProductCardOG] Failed to load local BeVietnamPro fonts:", err);
    return null;
  }
}

function formatVnd(amount: number): string {
  return `${Math.round(amount || 0).toLocaleString("vi-VN")}đ`;
}

function truncateAtWord(input: string, maxLen: number): string {
  const clean = String(input || "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(" ");
  const cut = lastSpace > maxLen * 0.55 ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.replace(/[\s,.;:(\-–]+$/, "")}…`;
}

function extractKeyHighlights(description: string, fallbackNote?: string): string[] {
  const lines = String(description || "")
    .split(/\r?\n/)
    .map((l) => l.replace(/^[•\-*✅📌🔹👉]+\s*/, "").trim())
    .filter((l) => l.length >= 8 && l.length <= 180);

  const unique: string[] = [];
  for (const line of lines) {
    if (unique.length >= 3) break;
    unique.push(truncateAtWord(line, 76));
  }
  if (unique.length === 0 && fallbackNote) {
    unique.push(truncateAtWord(fallbackNote, 76));
  }
  if (unique.length === 0) {
    unique.push("Giao hàng tự động sau 5–30 giây ngay trong Messenger.");
  }
  return unique;
}

function renderStorefrontHeroThumbnail(thumb: ParsedStorefrontThumbnail, fallbackTitle: string) {
  if (thumb.kind === "external_raster" && thumb.iconDataUri) {
    return (
      <div
        style={{
          width: 448,
          height: 468,
          borderRadius: 26,
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          background: `linear-gradient(155deg, ${thumb.bgStart} 0%, ${thumb.bgEnd} 100%)`,
          border: `1.5px solid ${hexToRgba(thumb.accentColor, 0.42)}`,
          boxShadow: "0 24px 60px rgba(0, 0, 0, 0.55)",
          flexShrink: 0,
        }}
      >
        <img
          src={thumb.iconDataUri}
          width={448}
          height={468}
          style={{ objectFit: "cover" }}
        />
      </div>
    );
  }

  // Faithful reproduction of the website's product thumbnail card (background gradient + glowing official logo + exact web headline & pill!)
  const displayHeadline = truncateAtWord(thumb.headline || fallbackTitle.toUpperCase(), 24);
  const displaySubtitle = truncateAtWord(thumb.subtitle || "CHÍNH HÃNG • GIAO TỰ ĐỘNG 24/7", 34);

  return (
    <div
      style={{
        width: 448,
        height: 468,
        borderRadius: 26,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "34px 28px 34px 28px",
        backgroundImage: `radial-gradient(circle at 50% 36%, ${thumb.bgStart} 0%, ${thumb.bgEnd} 90%)`,
        border: `1.5px solid ${hexToRgba(thumb.accentColor, 0.42)}`,
        boxShadow: "0 24px 60px rgba(0, 0, 0, 0.58)",
        flexShrink: 0,
      }}
    >
      {/* Top subtle store pill */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          padding: "6px 14px",
          borderRadius: 999,
          background: "rgba(255, 255, 255, 0.08)",
          border: "1px solid rgba(255, 255, 255, 0.14)",
          fontSize: 13,
          fontWeight: 700,
          color: "#e2e8f0",
          letterSpacing: "0.06em",
        }}
      >
        KHO DEE OFFICIAL
      </div>

      {/* Center Official Brand Icon (Razor-sharp native <img> for raster logos or centered clean vector SVG) */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 240,
          height: 215,
          borderRadius: 36,
          backgroundImage: `radial-gradient(circle, ${hexToRgba(thumb.accentColor, 0.30)} 0%, rgba(0,0,0,0) 72%)`,
        }}
      >
        {thumb.kind === "raster_card" && thumb.iconDataUri ? (
          <div
            style={{
              display: "flex",
              width: 176,
              height: 176,
              borderRadius: 40,
              overflow: "hidden",
              border: `2.5px solid ${hexToRgba(thumb.accentColor, 0.55)}`,
              boxShadow: `0 16px 40px ${hexToRgba(thumb.accentColor, 0.28)}`,
            }}
          >
            <img
              src={thumb.iconDataUri}
              width={176}
              height={176}
              style={{ objectFit: "cover" }}
            />
          </div>
        ) : thumb.vectorSvgUri ? (
          <img
            src={thumb.vectorSvgUri}
            width={186}
            height={186}
            style={{ objectFit: "contain" }}
          />
        ) : null}
      </div>

      {/* Exact Storefront Headline + Pill Badge (rendered crisply with BeVietnamPro-Bold!) */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "12px",
          width: "100%",
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 30,
            fontWeight: 700,
            color: "#ffffff",
            textAlign: "center",
            letterSpacing: "0.02em",
          }}
        >
          {displayHeadline}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "8px 18px",
            borderRadius: 999,
            background: hexToRgba(thumb.accentColor, 0.2),
            border: `1.5px solid ${hexToRgba(thumb.accentColor, 0.52)}`,
            color: "#f8fafc",
            fontSize: 15,
            fontWeight: 700,
            letterSpacing: "0.04em",
            textAlign: "center",
          }}
        >
          {displaySubtitle}
        </div>
      </div>
    </div>
  );
}

function renderMiniRowThumbnail(thumb: ParsedStorefrontThumbnail | null) {
  if (!thumb) return null;
  if ((thumb.kind === "raster_card" || thumb.kind === "external_raster") && thumb.iconDataUri) {
    return (
      <div
        style={{
          width: 96,
          height: 68,
          borderRadius: 14,
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundImage: `radial-gradient(circle at 50% 45%, ${thumb.bgStart} 0%, ${thumb.bgEnd} 100%)`,
          border: `1px solid ${hexToRgba(thumb.accentColor, 0.42)}`,
          flexShrink: 0,
        }}
      >
        <div
          style={{
            display: "flex",
            width: 50,
            height: 50,
            borderRadius: 12,
            overflow: "hidden",
            border: `1px solid ${hexToRgba(thumb.accentColor, 0.5)}`,
          }}
        >
          <img
            src={thumb.iconDataUri}
            width={50}
            height={50}
            style={{ objectFit: "cover" }}
          />
        </div>
      </div>
    );
  }
  if (thumb.vectorSvgUri) {
    return (
      <div
        style={{
          width: 96,
          height: 68,
          borderRadius: 14,
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundImage: `radial-gradient(circle at 50% 45%, ${thumb.bgStart} 0%, ${thumb.bgEnd} 100%)`,
          border: `1px solid ${hexToRgba(thumb.accentColor, 0.42)}`,
          flexShrink: 0,
        }}
      >
        <img
          src={thumb.vectorSvgUri}
          width={52}
          height={52}
          style={{ objectFit: "contain" }}
        />
      </div>
    );
  }
  return null;
}

export async function GET(req: NextRequest) {
  if (process.env.NODE_ENV !== "test" && !process.env.VITEST) {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`fb-product-card:${ip}`, { limit: 30, windowMs: 60 * 1000 });
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
  }
  const slugParam = (req.nextUrl.searchParams.get("slug") || "")
    .trim()
    .replace(/^v\d+:/i, "");
  const slugsParam = (req.nextUrl.searchParams.get("slugs") || "")
    .trim()
    .replace(/^v\d+:/i, "");
  const rawSlugs = Array.from(
    new Set(
      [
        ...(slugParam ? [slugParam] : []),
        ...slugsParam
          .split(",")
          .map((s) => s.trim().replace(/^v\d+:/i, ""))
          .filter(Boolean),
      ].slice(0, 3)
    )
  );

  const requestedSlugsKey = rawSlugs.join(",");
  const cacheKey = requestedSlugsKey || "__default__";
  const cached = cardPngCache.get(cacheKey);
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

  const products =
    rawSlugs.length > 0
      ? await prisma.product.findMany({
          where: { slug: { in: rawSlugs }, isActive: true },
          include: { category: { select: { name: true, slug: true } } },
        })
      : [];

  // Preserve requested ordering
  const ordered = rawSlugs
    .map((s) => products.find((p) => p.slug === s))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const fonts = loadVietnameseFonts();
  const fontOptions = fonts
    ? [
        { name: "BeVietnamPro", data: fonts.regular, weight: 400 as const, style: "normal" as const },
        { name: "BeVietnamPro", data: fonts.bold, weight: 700 as const, style: "normal" as const },
      ]
    : undefined;

  if (ordered.length === 0 && rawSlugs.length > 0) {
    return NextResponse.json({ error: "Product card not found" }, { status: 404 });
  }

  if (ordered.length === 0) {
    return renderBufferedPng(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "56px 64px",
            background: "linear-gradient(135deg, #090d16 0%, #111827 55%, #0b2239 100%)",
            color: "#f8fafc",
            fontFamily: "BeVietnamPro, sans-serif",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 16,
                background: "linear-gradient(135deg, #10b981, #06b6d4)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 28,
                fontWeight: 700,
                color: "#04121b",
              }}
            >
              K
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: 24, fontWeight: 700, letterSpacing: "0.04em" }}>KHO DEE</span>
              <span style={{ fontSize: 16, color: "#94a3b8" }}>Tài khoản bản quyền & AI tự động 24/7</span>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div style={{ fontSize: 48, fontWeight: 700, lineHeight: 1.2 }}>
              ChatGPT Plus • Gemini 4 Argon • Claude 5.5 • Canva • Netflix
            </div>
            <div style={{ fontSize: 24, color: "#34d399" }}>
              Chốt đơn & nhận hàng trực tiếp ngay tại Messenger trong 5–30 giây
            </div>
          </div>
          <div style={{ fontSize: 18, color: "#94a3b8" }}>
            Nhắn tên gói bạn cần ngay trong khung chat để nhận báo giá & mã QR!
          </div>
        </div>
      ),
      fontOptions,
      cacheKey
    );
  }

  // Resolve real storefront thumbnails for all requested products
  const resolvedThumbs = await Promise.all(
    ordered.map((p) => {
      const thumbPath = resolveProductThumbnail(
        p.title,
        p.slug,
        p.thumbnailUrl,
        p.category?.slug || ""
      );
      return resolveStorefrontThumbnailAsset(thumbPath);
    })
  );

  // Check if all products belong to the SAME storefront thumbnail (e.g. Locket Gold 1 Năm + Vĩnh Viễn, ChatGPT Plus 189k + 369k, Canva Pro 99k + 149k, or Single Product!)
  const firstThumb = resolvedThumbs[0];
  const allShareSameBrandThumb =
    Boolean(firstThumb) &&
    resolvedThumbs.every((t) => t && t.sourceKey === firstThumb!.sourceKey);

  // LAYOUT 1: Faithful Full Storefront Product Thumbnail (Left) + Crisp Pricing/Tiers (Right)
  if (ordered.length === 1 || allShareSameBrandThumb) {
    const primaryProd = ordered[0];
    const primaryGuide = resolveProductInstruction({
      slug: primaryProd.slug,
      title: primaryProd.title,
      type: primaryProd.type,
    });
    const rawWarrantyNote = (
      primaryGuide.note || "Quét mã VietQR xác nhận tự động 5–30s & giao hàng ngay trong Messenger."
    ).replace(/^lưu\s*ý(?:\s+bắt\s+buộc(?:\s+từ\s+hệ\s+thống)?)?\s*[:\-–]\s*/i, "");
    const warrantyNote = truncateAtWord(rawWarrantyNote, 96);

    return renderBufferedPng(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "40px 48px",
            background: "linear-gradient(135deg, #060913 0%, #0e1628 55%, #091d35 100%)",
            color: "#f8fafc",
            fontFamily: "BeVietnamPro, sans-serif",
          }}
        >
          {/* Main Split Row: Exact Storefront Thumbnail (Left) + Package Details/Tiers (Right) */}
          <div style={{ display: "flex", alignItems: "center", gap: "36px", flex: 1 }}>
            {firstThumb
              ? renderStorefrontHeroThumbnail(firstThumb, primaryProd.title)
              : null}

            {/* Right Panel */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                flex: 1,
                height: 468,
              }}
            >
              {/* Status Badge */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 17, color: "#94a3b8", fontWeight: 700 }}>
                  {primaryProd.category?.name || "Sản phẩm số bản quyền"}
                </span>
                <div
                  style={{
                    display: "flex",
                    padding: "7px 16px",
                    borderRadius: 999,
                    background: "rgba(16, 185, 129, 0.16)",
                    border: "1px solid rgba(52, 211, 153, 0.45)",
                    color: "#6ee7b7",
                    fontSize: 15,
                    fontWeight: 700,
                  }}
                >
                  Sẵn kho • Giao tự động 5–30s
                </div>
              </div>

              {ordered.length === 1 ? (
                /* Single product spotlight */
                <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
                  <div style={{ fontSize: 32, fontWeight: 700, lineHeight: 1.26, color: "#ffffff" }}>
                    {truncateAtWord(primaryProd.title, 74)}
                  </div>
                  <div style={{ display: "flex", alignItems: "baseline", gap: "16px" }}>
                    <span style={{ fontSize: 52, fontWeight: 700, color: "#34d399" }}>
                      {formatVnd(primaryProd.price)}
                    </span>
                    {primaryProd.originalPrice && primaryProd.originalPrice > primaryProd.price ? (
                      <span
                        style={{
                          fontSize: 24,
                          color: "#64748b",
                          textDecoration: "line-through",
                        }}
                      >
                        {formatVnd(primaryProd.originalPrice)}
                      </span>
                    ) : null}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                      padding: "16px 18px",
                      borderRadius: 16,
                      background: "rgba(255, 255, 255, 0.05)",
                      border: "1px solid rgba(255, 255, 255, 0.11)",
                    }}
                  >
                    {extractKeyHighlights(primaryProd.description, primaryGuide.note)
                      .slice(0, 2)
                      .map((line, i) => (
                        <div key={i} style={{ display: "flex", fontSize: 16, color: "#e2e8f0" }}>
                          {`• ${line}`}
                        </div>
                      ))}
                  </div>
                </div>
              ) : (
                /* Same-brand multi-tier list (e.g. Locket Gold 1 Năm + Vĩnh Viễn, ChatGPT Plus 189k + 369k) */
                <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  {ordered.map((p, idx) => {
                    const shortBullet =
                      extractKeyHighlights(p.description)[0] || "Sẵn kho giao tự động 24/7";
                    return (
                      <div
                        key={p.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: ordered.length === 2 ? "20px 20px" : "14px 18px",
                          borderRadius: 18,
                          background:
                            idx === 0
                              ? "rgba(16, 185, 129, 0.12)"
                              : "rgba(255, 255, 255, 0.05)",
                          border:
                            idx === 0
                              ? "1.5px solid rgba(52, 211, 153, 0.48)"
                              : "1px solid rgba(255, 255, 255, 0.12)",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "14px",
                            maxWidth: "70%",
                          }}
                        >
                          <div
                            style={{
                              width: 34,
                              height: 34,
                              borderRadius: 10,
                              background: idx === 0 ? "#10b981" : "#1e293b",
                              color: idx === 0 ? "#04121b" : "#38bdf8",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontSize: 18,
                              fontWeight: 700,
                              flexShrink: 0,
                            }}
                          >
                            {idx + 1}
                          </div>
                          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                            <span style={{ fontSize: 18, fontWeight: 700, color: "#ffffff", lineHeight: 1.3 }}>
                              {truncateAtWord(p.title, 68)}
                            </span>
                            <span style={{ fontSize: 14, color: "#cbd5e1" }}>
                              {truncateAtWord(shortBullet, 56)}
                            </span>
                          </div>
                        </div>
                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "flex-end",
                            flexShrink: 0,
                          }}
                        >
                          <span style={{ fontSize: 28, fontWeight: 700, color: "#34d399" }}>
                            {formatVnd(p.price)}
                          </span>
                          {p.originalPrice && p.originalPrice > p.price ? (
                            <span
                              style={{
                                fontSize: 15,
                                color: "#64748b",
                                textDecoration: "line-through",
                              }}
                            >
                              {formatVnd(p.originalPrice)}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Bottom Note Strip inside Right Panel */}
              <div
                style={{
                  display: "flex",
                  padding: "13px 16px",
                  borderRadius: 14,
                  background: "rgba(251, 191, 36, 0.10)",
                  border: "1px solid rgba(251, 191, 36, 0.32)",
                  fontSize: 15,
                  color: "#fde68a",
                  fontWeight: 700,
                }}
              >
                {`Lưu ý: ${warrantyNote}`}
              </div>
            </div>
          </div>

          {/* Clean Footer */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginTop: "22px",
              fontSize: 16,
              color: "#94a3b8",
            }}
          >
            <span>Bấm chọn gói bên dưới hoặc nhắn trực tiếp trong Messenger để lấy mã QR</span>
            <span style={{ color: "#38bdf8", fontWeight: 700 }}>Hỗ trợ 24/7</span>
          </div>
        </div>
      ),
      fontOptions,
      cacheKey
    );
  }

  // LAYOUT 2: Multi-Brand Comparison Card (2–3 different brands, e.g. AI Menu -> ChatGPT + Gemini)
  const sharedNote =
    "Quét mã VietQR xác nhận tự động 5–30 giây & giao hàng + hướng dẫn ngay trong Messenger.";

  return renderBufferedPng(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "40px 52px",
          background: "linear-gradient(135deg, #070b14 0%, #0f172a 55%, #0c2440 100%)",
          color: "#f8fafc",
          fontFamily: "BeVietnamPro, sans-serif",
        }}
      >
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: "linear-gradient(135deg, #10b981, #06b6d4)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 22,
                fontWeight: 700,
                color: "#04121b",
              }}
            >
              K
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: 22, fontWeight: 700 }}>KHO DEE • BẢNG GIÁ SẴN KHO</span>
              <span style={{ fontSize: 15, color: "#94a3b8" }}>
                Chọn gói phù hợp & chốt trực tiếp ngay trong Messenger
              </span>
            </div>
          </div>
          <div
            style={{
              display: "flex",
              padding: "8px 18px",
              borderRadius: 999,
              background: "rgba(16, 185, 129, 0.16)",
              border: "1px solid rgba(52, 211, 153, 0.45)",
              color: "#6ee7b7",
              fontSize: 17,
              fontWeight: 700,
            }}
          >
            Giao tự động 5–30s
          </div>
        </div>

        {/* Option Rows with Crisp Official Storefront Icons */}
        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          {ordered.map((p, idx) => {
            const shortBullet = extractKeyHighlights(p.description)[0] || "Sẵn kho tự động 24/7";
            const rowThumb = resolvedThumbs[idx];
            return (
              <div
                key={p.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "15px 22px",
                  borderRadius: 18,
                  background:
                    idx === 0
                      ? "rgba(16, 185, 129, 0.12)"
                      : "rgba(255, 255, 255, 0.06)",
                  border:
                    idx === 0
                      ? "1.5px solid rgba(52, 211, 153, 0.5)"
                      : "1px solid rgba(255, 255, 255, 0.12)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "16px", maxWidth: "74%" }}>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      background: idx === 0 ? "#10b981" : "#1e293b",
                      color: idx === 0 ? "#04121b" : "#38bdf8",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 19,
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    {idx + 1}
                  </div>
                  {renderMiniRowThumbnail(rowThumb)}
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <span style={{ fontSize: 21, fontWeight: 700, color: "#ffffff" }}>
                      {truncateAtWord(p.title, 56)}
                    </span>
                    <span style={{ fontSize: 15, color: "#cbd5e1" }}>
                      {truncateAtWord(shortBullet, 64)}
                    </span>
                  </div>
                </div>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-end",
                  }}
                >
                  <span style={{ fontSize: 30, fontWeight: 700, color: "#34d399" }}>
                    {formatVnd(p.price)}
                  </span>
                  {p.originalPrice && p.originalPrice > p.price ? (
                    <span
                      style={{
                        fontSize: 15,
                        color: "#64748b",
                        textDecoration: "line-through",
                      }}
                    >
                      {formatVnd(p.originalPrice)}
                    </span>
                  ) : (
                    <span style={{ fontSize: 14, color: "#94a3b8" }}>
                      Chốt gói {idx + 1}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Note */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "13px 20px",
            borderRadius: 14,
            background: "rgba(251, 191, 36, 0.10)",
            border: "1px solid rgba(251, 191, 36, 0.32)",
            fontSize: 16,
            color: "#fde68a",
          }}
        >
          <span>Lưu ý: {sharedNote}</span>
        </div>
      </div>
    ),
    fontOptions,
    cacheKey
  );
}
