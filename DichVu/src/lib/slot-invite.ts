/**
 * Helpers for supplier products that activate via customer email invite (`type: "slot"`),
 * such as Gemini Pro 5TB 1Y Slot, Canva Pro 12M Slot, and Adobe All Apps 1M Slot (in addition to YouTube Family).
 */

export const SLOT_INVITE_MARKER = "SLOT_EMAIL_INVITE";
const YOUTUBE_INVITE_MARKER = "YOUTUBE_FAMILY_INVITE";
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;

export function isSlotEmailInviteProduct(params: {
  slug?: string | null;
  title?: string | null;
}): boolean {
  const slugLower = (params.slug || "").toLowerCase();
  const titleLower = (params.title || "").toLowerCase();

  return (
    slugLower.includes("gemini-pro-5tb-1-nam-slot") ||
    (slugLower.includes("gemini") &&
      slugLower.includes("slot") &&
      slugLower.includes("chinh-chu")) ||
    slugLower.includes("canva-pro-12-thang-slot") ||
    slugLower.includes("adobe-all-apps-slot-1-thang") ||
    (slugLower.includes("slot") &&
      (slugLower.includes("canva") || titleLower.includes("canva")) &&
      !slugLower.includes("100-slots")) ||
    (slugLower.includes("slot") &&
      (slugLower.includes("adobe") || titleLower.includes("adobe"))) ||
    (slugLower.includes("slot") &&
      (slugLower.includes("chatgpt") || titleLower.includes("chatgpt")) &&
      !slugLower.includes("admin") &&
      !slugLower.includes("5-slot")) ||
    slugLower.includes("autodesk") ||
    titleLower.includes("autodesk") ||
    (slugLower.includes("icloud") && slugLower.includes("slot"))
  );
}

export function extractInviteEmailFromNote(
  customerNote?: string | null,
  fallbackEmail?: string | null
): string | undefined {
  const trimmedNote = (customerNote || "").trim();
  if (trimmedNote) {
    const slotIdx = trimmedNote.indexOf(SLOT_INVITE_MARKER);
    if (slotIdx !== -1) {
      const afterMarker = trimmedNote.slice(slotIdx + SLOT_INVITE_MARKER.length);
      const matched = afterMarker.match(EMAIL_REGEX);
      if (matched?.[0]) return matched[0].trim();
    }

    const ytIdx = trimmedNote.indexOf(YOUTUBE_INVITE_MARKER);
    if (ytIdx !== -1) {
      const afterMarker = trimmedNote.slice(ytIdx + YOUTUBE_INVITE_MARKER.length);
      const matched = afterMarker.match(EMAIL_REGEX);
      if (matched?.[0]) return matched[0].trim();
    }

    if (/^[^\s@|]+@[^\s@|]+\.[^\s@|]+$/.test(trimmedNote)) {
      const matched = trimmedNote.match(EMAIL_REGEX);
      if (matched?.[0]) return matched[0].trim();
    }
  }

  const trimmedFallback = (fallbackEmail || "").trim();
  if (trimmedFallback && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedFallback)) {
    return trimmedFallback;
  }

  return undefined;
}

export function buildSlotInviteNote(email: string): string {
  return `${SLOT_INVITE_MARKER}\n${email.trim()}`;
}
