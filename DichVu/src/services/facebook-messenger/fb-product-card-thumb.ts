import fs from "fs";
import path from "path";

export interface ParsedStorefrontThumbnail {
  kind: "raster_card" | "vector_svg" | "external_raster";
  /** For raster_card (Locket, Netflix, YouTube, Duolingo, Grok, Zoom, etc.): exact embedded base64 JPEG/PNG app icon */
  iconDataUri?: string;
  /** For vector_svg (ChatGPT, Gemini, Canva, Spotify, etc.): 100% transparent centered 320x320 official vector emblem SVG data URI */
  vectorSvgUri?: string;
  /** Exact website thumbnail palette extracted from the storefront SVG */
  bgStart: string;
  bgEnd: string;
  accentColor: string;
  /** Exact website thumbnail headline & subtitle pill */
  headline?: string;
  subtitle?: string;
  /** Source path key to detect when multiple product tiers share the exact same storefront brand thumbnail */
  sourceKey: string;
}

const cachedThumbMeta = new Map<string, ParsedStorefrontThumbnail | null>();
const MAX_THUMB_CACHE_ENTRIES = 100;
const MAX_EXTERNAL_THUMB_BYTES = 2 * 1024 * 1024;

function setThumbCache(key: string, val: ParsedStorefrontThumbnail | null) {
  if (cachedThumbMeta.size >= MAX_THUMB_CACHE_ENTRIES) {
    const oldestKey = cachedThumbMeta.keys().next().value;
    if (oldestKey !== undefined) cachedThumbMeta.delete(oldestKey);
  }
  cachedThumbMeta.set(key, val);
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = String(hex || "").replace("#", "").trim();
  if (/^[0-9a-f]{6}$/i.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return `rgba(16, 185, 129, ${alpha})`;
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

export async function resolveStorefrontThumbnailAsset(
  rawUrl?: string | null
): Promise<ParsedStorefrontThumbnail | null> {
  if (!rawUrl) return null;
  if (cachedThumbMeta.has(rawUrl)) return cachedThumbMeta.get(rawUrl) || null;

  // 1. Local storefront SVG or raster asset under /images/...
  if (rawUrl.startsWith("/images/")) {
    try {
      const publicDir = path.join(process.cwd(), "public");
      const safeRel = rawUrl.replace(/^\/+/, "");
      const absPath = path.resolve(publicDir, safeRel);
      if (!absPath.startsWith(publicDir) || !fs.existsSync(absPath)) {
        cachedThumbMeta.set(rawUrl, null);
        return null;
      }
      const ext = path.extname(absPath).toLowerCase();
      if (ext === ".png" || ext === ".jpg" || ext === ".jpeg" || ext === ".webp") {
        const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
        const buf = fs.readFileSync(absPath);
        const parsed: ParsedStorefrontThumbnail = {
          kind: "external_raster",
          iconDataUri: `data:${mime};base64,${buf.toString("base64")}`,
          bgStart: "#0f172a",
          bgEnd: "#070b14",
          accentColor: "#10b981",
          sourceKey: rawUrl,
        };
        cachedThumbMeta.set(rawUrl, parsed);
        return parsed;
      }

      if (ext === ".svg") {
        const svgText = fs.readFileSync(absPath, "utf8");

        // Extract exact website background gradient + halo accent colors
        const bgMatch = svgText.match(
          /id="[^"]*_bg"[\s\S]*?stop-color="([^"]+)"[\s\S]*?stop-color="([^"]+)"/i
        );
        const haloMatch = svgText.match(/id="[^"]*_halo"[\s\S]*?stop-color="([^"]+)"/i);
        const bgStart = bgMatch?.[1] || "#0f172a";
        const bgEnd = bgMatch?.[2] || "#050811";
        const accentColor = haloMatch?.[1] || "#10b981";

        // Extract exact website headline & badge subtitle from the typography block
        const textMatches = Array.from(svgText.matchAll(/<text[^>]*>([^<]+)<\/text>/gi)).map((m) =>
          decodeXmlEntities(m[1])
        );
        const headline = textMatches[0] || undefined;
        const subtitle = textMatches[1] || undefined;

        // Check if this storefront SVG embeds a raster JPEG/PNG app icon (<image href="data:image/...">)
        // Satori/resvg drops nested <image> tags inside data:image/svg+xml, so extracting it natively makes Locket/Netflix/YouTube/Duolingo/Grok/Zoom 100% razor-sharp!
        const embeddedImgMatch = svgText.match(
          /<image[^>]+(?:xlink:)?href="(data:image\/(?:jpeg|jpg|png|webp);base64,[^"]+)"/i
        );
        if (embeddedImgMatch?.[1]) {
          const parsed: ParsedStorefrontThumbnail = {
            kind: "raster_card",
            iconDataUri: embeddedImgMatch[1],
            bgStart,
            bgEnd,
            accentColor,
            headline,
            subtitle,
            sourceKey: rawUrl,
          };
          cachedThumbMeta.set(rawUrl, parsed);
          return parsed;
        }

        // Pure vector SVG (ChatGPT, Gemini, Canva, Spotify, CapCut, Claude, Adobe, Cursor...)
        // Extract ONLY the centered official vector emblem on a 100% transparent 320x320 square canvas
        // (background gradient, spotlight halo, headline & pill are rendered natively in Satori with BeVietnamPro-Bold for zero seams!)
        const cleanedSvg = svgText
          .replace(
            /viewBox="0 0 1200 750"\s+width="1200"\s+height="750"/i,
            'viewBox="440 80 320 320" width="320" height="320"'
          )
          .replace(/<pattern[\s\S]*?<\/pattern>/gi, "")
          .replace(/<rect\s+width="1200"\s+height="750"[^>]*\/>/gi, "")
          .replace(/<circle\s+cx="600"\s+cy="240"\s+r="295"[^>]*\/>/gi, "")
          .replace(/<g\s+transform="translate\(600,\s*470\)"[\s\S]*?<\/svg>/i, "</svg>");

        const vectorSvgUri = `data:image/svg+xml;base64,${Buffer.from(cleanedSvg, "utf8").toString("base64")}`;
        const parsed: ParsedStorefrontThumbnail = {
          kind: "vector_svg",
          vectorSvgUri,
          bgStart,
          bgEnd,
          accentColor,
          headline,
          subtitle,
          sourceKey: rawUrl,
        };
        cachedThumbMeta.set(rawUrl, parsed);
        return parsed;
      }
    } catch {
      cachedThumbMeta.set(rawUrl, null);
      return null;
    }
  }

  // 2. External HTTPS product thumbnail (e.g. Google Drive lh3.googleusercontent.com/d/...)
  if (/^https?:\/\//i.test(rawUrl)) {
    try {
      const res = await fetch(rawUrl, { signal: AbortSignal.timeout(2500) });
      if (res.ok) {
        const lenHeader = Number(res.headers.get("content-length") || 0);
        if (lenHeader > MAX_EXTERNAL_THUMB_BYTES) {
          setThumbCache(rawUrl, null);
          return null;
        }
        const ct = (res.headers.get("content-type") || "image/jpeg").split(";")[0].trim();
        if (ct.startsWith("image/") && !ct.includes("svg")) {
          const buf = Buffer.from(await res.arrayBuffer());
          if (buf.length > MAX_EXTERNAL_THUMB_BYTES) {
            setThumbCache(rawUrl, null);
            return null;
          }
          const parsed: ParsedStorefrontThumbnail = {
            kind: "external_raster",
            iconDataUri: `data:${ct};base64,${buf.toString("base64")}`,
            bgStart: "#0f172a",
            bgEnd: "#070b14",
            accentColor: "#10b981",
            sourceKey: rawUrl,
          };
          setThumbCache(rawUrl, parsed);
          return parsed;
        }
      }
    } catch {
      // Fallback gracefully without failing the card render
    }
  }

  return null;
}
