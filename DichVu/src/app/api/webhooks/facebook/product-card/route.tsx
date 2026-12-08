import fs from "fs";
import path from "path";
import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import { resolveProductThumbnail } from "@/lib/catalog-grouping";
import { prisma } from "@/lib/prisma";
import { resolveProductInstruction } from "@/lib/product-guides";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let cachedFonts: { regular: ArrayBuffer; bold: ArrayBuffer } | null = null;
const cachedThumbDataUris = new Map<string, string | null>();

function loadLocalThumbnailDataUri(rawUrl?: string | null): string | null {
  if (!rawUrl || !rawUrl.startsWith("/images/")) return null;
  if (cachedThumbDataUris.has(rawUrl)) return cachedThumbDataUris.get(rawUrl) || null;
  try {
    const publicDir = path.join(process.cwd(), "public");
    const safeRel = rawUrl.replace(/^\/+/, "");
    const absPath = path.resolve(publicDir, safeRel);
    if (!absPath.startsWith(publicDir) || !fs.existsSync(absPath)) {
      cachedThumbDataUris.set(rawUrl, null);
      return null;
    }
    const ext = path.extname(absPath).toLowerCase();
    const mime =
      ext === ".svg"
        ? "image/svg+xml"
        : ext === ".png"
        ? "image/png"
        : ext === ".jpg" || ext === ".jpeg"
        ? "image/jpeg"
        : ext === ".webp"
        ? "image/webp"
        : "";
    if (!mime) {
      cachedThumbDataUris.set(rawUrl, null);
      return null;
    }
    let buf = fs.readFileSync(absPath);
    if (ext === ".svg") {
      // Strip text/pill blocks that resvg renders without system fonts and center the official glowing brand emblem cleanly
      const svgText = buf
        .toString("utf8")
        .replace(/<pattern[\s\S]*?<\/pattern>/gi, "")
        .replace(/<rect[^>]*fill="url\(#[^"]*grid[^"]*\)"[^>]*\/>/gi, "")
        .replace(/<g\s+transform="translate\(600,\s*470\)"[\s\S]*?<\/svg>/i, "</svg>")
        .replace(/cy="240"/g, 'cy="375"')
        .replace(/translate\(600,\s*240\)/g, "translate(600, 375)")
        .replace(/scale\(11\.16\)/g, "scale(14.5)");
      buf = Buffer.from(svgText, "utf8");
    }
    const uri = `data:${mime};base64,${buf.toString("base64")}`;
    cachedThumbDataUris.set(rawUrl, uri);
    return uri;
  } catch {
    cachedThumbDataUris.set(rawUrl, null);
    return null;
  }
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
    unique.push(truncateAtWord(line, 84));
  }
  if (unique.length === 0 && fallbackNote) {
    unique.push(truncateAtWord(fallbackNote, 84));
  }
  if (unique.length === 0) {
    unique.push("Giao hàng tự động sau 5–30 giây ngay trong Messenger.");
  }
  return unique;
}

export async function GET(req: NextRequest) {
  const slugParam = (req.nextUrl.searchParams.get("slug") || "").trim();
  const slugsParam = (req.nextUrl.searchParams.get("slugs") || "").trim();
  const rawSlugs = Array.from(
    new Set(
      [
        ...(slugParam ? [slugParam] : []),
        ...slugsParam
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      ].slice(0, 3)
    )
  );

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

  if (ordered.length === 0) {
    return new ImageResponse(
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
      {
        width: 1200,
        height: 630,
        fonts: fontOptions,
        headers: { "Cache-Control": "public, max-age=300" },
      }
    );
  }

  // Single Product Spotlight Card (1200x630 PNG) with Official Product Thumbnail
  if (ordered.length === 1) {
    const prod = ordered[0];
    const guide = resolveProductInstruction({
      slug: prod.slug,
      title: prod.title,
      type: prod.type,
    });
    const highlights = extractKeyHighlights(prod.description, guide.note);
    const warrantyNote = truncateAtWord(
      guide.note || "Thanh toán VietQR tự động xác nhận & bàn giao ngay trong Messenger.",
      98
    );
    const thumbPath = resolveProductThumbnail(
      prod.title,
      prod.slug,
      prod.thumbnailUrl,
      prod.category?.slug || ""
    );
    const thumbUri = loadLocalThumbnailDataUri(thumbPath);

    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "44px 54px",
            background: "linear-gradient(135deg, #070b14 0%, #0f172a 52%, #0a2540 100%)",
            color: "#f8fafc",
            fontFamily: "BeVietnamPro, sans-serif",
          }}
        >
          {/* Top Brand + Category Bar */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 14,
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
                <span style={{ fontSize: 21, fontWeight: 700 }}>KHO DEE OFFICIAL</span>
                <span style={{ fontSize: 15, color: "#94a3b8" }}>
                  {prod.category?.name || "Sản phẩm số bản quyền"}
                </span>
              </div>
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                padding: "9px 18px",
                borderRadius: 999,
                background: "rgba(16, 185, 129, 0.16)",
                border: "1px solid rgba(52, 211, 153, 0.45)",
                color: "#6ee7b7",
                fontSize: 17,
                fontWeight: 700,
              }}
            >
              Sẵn kho • Giao tự động 24/7
            </div>
          </div>

          {/* Center Split: Product Title + Price (Left) & Official Product Thumbnail (Right) */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "32px",
              marginTop: "6px",
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "16px",
                flex: 1,
                maxWidth: thumbUri ? "640px" : "100%",
              }}
            >
              <div style={{ fontSize: 36, fontWeight: 700, lineHeight: 1.24, color: "#ffffff" }}>
                {truncateAtWord(prod.title, 78)}
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: "16px" }}>
                <span style={{ fontSize: 52, fontWeight: 700, color: "#34d399" }}>
                  {formatVnd(prod.price)}
                </span>
                {prod.originalPrice && prod.originalPrice > prod.price ? (
                  <span
                    style={{
                      fontSize: 24,
                      color: "#64748b",
                      textDecoration: "line-through",
                    }}
                  >
                    {formatVnd(prod.originalPrice)}
                  </span>
                ) : null}
              </div>
            </div>
            {thumbUri ? (
              <div
                style={{
                  display: "flex",
                  borderRadius: 22,
                  overflow: "hidden",
                  border: "1.5px solid rgba(255, 255, 255, 0.16)",
                  boxShadow: "0 20px 50px rgba(0, 0, 0, 0.55)",
                  flexShrink: 0,
                }}
              >
                <img src={thumbUri} width={384} height={240} style={{ objectFit: "cover" }} />
              </div>
            ) : null}
          </div>

          {/* Bottom Key Notes + Callout */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              padding: "18px 22px",
              borderRadius: 18,
              background: "rgba(255, 255, 255, 0.06)",
              border: "1px solid rgba(255, 255, 255, 0.12)",
            }}
          >
            {highlights.slice(0, 2).map((line, i) => (
              <div key={i} style={{ display: "flex", fontSize: 18, color: "#e2e8f0" }}>
                • {line}
              </div>
            ))}
            <div style={{ display: "flex", fontSize: 16, color: "#fbbf24", fontWeight: 700 }}>
              Lưu ý: {warrantyNote}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: 17,
              color: "#94a3b8",
            }}
          >
            <span>Bấm "Chốt gói 1" hoặc nhắn trực tiếp trong Messenger để lấy mã QR</span>
            <span style={{ color: "#38bdf8", fontWeight: 700 }}>Hỗ trợ 24/7</span>
          </div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
        fonts: fontOptions,
        headers: { "Cache-Control": "public, max-age=300" },
      }
    );
  }

  // Multi-Tier Comparison Card (2–3 packages in 1 crisp PNG with official product thumbnails)
  const sharedNote =
    "Quét mã VietQR xác nhận tự động 5–30 giây & giao hàng + hướng dẫn ngay trong Messenger.";

  return new ImageResponse(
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

        {/* Option Rows with Official Product Thumbnails */}
        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          {ordered.map((p, idx) => {
            const shortBullet = extractKeyHighlights(p.description)[0] || "Sẵn kho tự động 24/7";
            const rowThumbPath = resolveProductThumbnail(
              p.title,
              p.slug,
              p.thumbnailUrl,
              p.category?.slug || ""
            );
            const rowThumbUri = loadLocalThumbnailDataUri(rowThumbPath);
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
                  {rowThumbUri ? (
                    <div
                      style={{
                        display: "flex",
                        borderRadius: 12,
                        overflow: "hidden",
                        border: "1px solid rgba(255, 255, 255, 0.15)",
                        flexShrink: 0,
                      }}
                    >
                      <img src={rowThumbUri} width={112} height={70} style={{ objectFit: "cover" }} />
                    </div>
                  ) : null}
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
    {
      width: 1200,
      height: 630,
      fonts: fontOptions,
      headers: { "Cache-Control": "public, max-age=300" },
    }
  );
}
