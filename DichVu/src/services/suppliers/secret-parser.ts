/**
 * Smart Secret Parser for Supplier Delivery Messages.
 * Extracts claim links, account credentials (user|pass), activation keys, and notes
 * from raw bot delivery messages.
 *
 * Guarantees:
 * 1. Supplier wholesale cost, wallet balance, and order codes are NEVER leaked to customers.
 * 2. Robust multi-pattern extraction for credentials (space-separated, pipe-separated, colon-separated, labeled).
 * 3. Sanitized instructions for customer guidance.
 */

import {
  cleanSecretToken,
  extractJsonItemStrings,
  formatCanonicalCredentialString,
  isServiceNoticeContent,
  parseSecretItem,
  parseSingleAccountLine,
  scrubSupplierBillingText,
} from "@/lib/secret-delivery-parser";

export interface ParsedSecret {
  type: "link" | "credentials" | "key" | "text";
  content: string;
  instructions?: string;
  rawText: string;
  isNoticeOnly?: boolean;
  deliveredKeys: string[];
}

const cleanPart = cleanSecretToken;

/**
 * Sanitizes instructions by removing any supplier sensitive info:
 * wholesale price, wallet balance, supplier order ID, and supplier branding.
 */
export function sanitizeInstructions(text: string, extractedCredentials: string[] = []): string {
  if (!text) return "";

  const lines = text.split("\n");
  const sanitizedLines: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();

    // Remove horizontal rules / decorative dividers
    if (/^[━─=\-_*~]{4,}$/.test(trimmed)) {
      continue;
    }

    // Skip supplier billing / order metadata lines
    if (
      /(?:mã đơn|mã đơn hàng|mã giao dịch|order id|trans id|order\s*#?\d+|đơn\s*(?:hàng)?\s*#?\d*|🧾)/i.test(trimmed) ||
      /(?:thanh toán|giá tiền|giá vốn|số tiền|💵)/i.test(trimmed) ||
      /(?:số dư còn lại|số dư ví|số dư|ví của bạn|💰)/i.test(trimmed) ||
      /(?:đơn hàng.*thành công|mua hàng.*thành công|thành công!|✅|🎉)/i.test(trimmed) ||
      /(?:cảm ơn bạn đã mua|cảm ơn quý khách|thanks for purchasing|chúc bạn một ngày tốt lành)/i.test(trimmed) ||
      /(?:t\.me\/|telegram\.me\/|@\w+_bot|@\w{4,}|nhắn\s*tin\s*trực\s*tiếp\s*admin)/i.test(trimmed) ||
      /(?:mô tả lúc bán|định dạng: email|loại tài khoản: dùng riêng tư)/i.test(trimmed) ||
      /(?:vui\s*lòng\s*lưu\s*lại\s*thông\s*tin)/i.test(trimmed) ||
      /(?:bảo hành \d+\s*(?:ngày|tháng))/i.test(trimmed)
    ) {
      continue;
    }

    // Skip section headers that only announce the account
    if (/^(?:🔐|🔑)?\s*\**THÔNG TIN TÀI KHOẢN\**\s*:?$/i.test(trimmed)) {
      continue;
    }

    // Skip lines that contain the extracted credentials themselves
    let isCredentialLine = false;
    for (const cred of extractedCredentials) {
      const parts = cred.split("|");
      const u = parts[0];
      const p = parts[1];
      if ((u && trimmed.includes(u)) || (p && trimmed.includes(p))) {
        isCredentialLine = true;
        break;
      }
    }
    if (isCredentialLine) {
      continue;
    }

    // Skip standalone list index lines like "1)" or "1."
    if (/^\d+\)\s*$/i.test(trimmed) || /^\d+\.\s*$/i.test(trimmed)) {
      continue;
    }

    sanitizedLines.push(line);
  }

  // Remove consecutive empty lines and trim
  return sanitizedLines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/**
 * Checks if a URL is merely a general portal, homepage, or utility link (like login portal or 2fa.live)
 * rather than a genuine single-use claim link or team invite.
 */
export function isUtilityOrNonClaimUrl(url: string): boolean {
  if (!url) return true;
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return true;
  }
  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname.toLowerCase();
  const lower = url.toLowerCase();

  // Internal / Social / Messenger / 2FA portals
  if (
    host === "t.me" ||
    host.endsWith(".t.me") ||
    host === "telegram.me" ||
    host.endsWith("facebook.com") ||
    host === "fb.com" ||
    host.includes("2fa.") ||
    host.includes("authenticator")
  ) {
    return true;
  }

  // Strict allowlist of genuine invite / redeem / claim domains (prevents unknown supplier URL leaks)
  const isHost = (...domains: string[]) =>
    domains.some((d) => host === d || host.endsWith(`.${d}`));

  if (isHost("google.com", "g.co")) {
    return !(
      host === "families.google.com" ||
      lower.includes("g.co/family") ||
      path.includes("/invitation") ||
      path.includes("/family") ||
      path.includes("/redeem")
    );
  }
  if (isHost("capcut.com")) {
    return !(path.includes("/invite") || path.includes("/join") || lower.includes("token="));
  }
  if (isHost("canva.com")) {
    return !(path.includes("/brand/join") || path.includes("/invite") || lower.includes("token="));
  }
  if (isHost("youtube.com", "youtu.be")) {
    return !(path.includes("/redeem") || path.includes("/family") || path.includes("invite"));
  }
  if (isHost("microsoft.com", "office.com", "microsoft365.com")) {
    return !(path.includes("/redeem") || path.includes("/invite") || path.includes("family"));
  }
  if (isHost("spotify.com")) {
    return !(path.includes("/invite") || path.includes("/redeem") || path.includes("/family"));
  }
  if (isHost("netflix.com")) {
    return !(path.includes("/redeem") || path.includes("/invite"));
  }
  if (isHost("duolingo.com", "zoom.us", "adobe.com", "elevenlabs.io", "figma.com", "notion.so")) {
    return !(path.includes("/invite") || path.includes("/redeem") || path.includes("/join") || lower.includes("token="));
  }
  if (isHost("daitruongstore.fly.dev", "locket.cam")) {
    return false;
  }

  // Any other unknown domain (including supplier websites/panels) is rejected as non-claim URL
  return true;
}

/**
 * Extracts all account credentials (user|pass, user|pass|Web OTP: ..., user|Web OTP: ..., etc.) from text.
 * Uses the shared order-independent credential parser so supplier format tweaks never break delivery.
 */
export function extractAccountsFromText(text: string): string[] {
  if (!text || !text.trim()) return [];

  const results: string[] = [];
  const seen = new Set<string>();

  const pushCanonical = (val: string | null | undefined) => {
    const clean = (val || "").trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      results.push(clean);
    }
  };

  // 1. Line-by-line scan using shared order-independent parser (skips billing/metadata lines)
  const lines = text.split(/\r?\n/);
  for (const rawLine of lines) {
    const trimmedLine = rawLine.trim();
    if (!trimmedLine) continue;
    if (
      /^(?:định\s*dạng|loại\s*tài\s*khoản|mô\s*tả|chính\s*sách|hướng\s*dẫn|bảo\s*hành|lưu\s*ý|thanh\s*toán|số\s*dư|mã\s*đơn)/i.test(
        trimmedLine.replace(/^[-*•📌📝🛡️⚠️✅🟢🧾💵💰]+\s*/, "")
      )
    ) {
      continue;
    }

    const strippedLine = trimmedLine
      .replace(/^\s*(?:\d+[\.\)]|[-*•])\s*/, "")
      .replace(/^(?:định\s*dạng|thông\s*tin)\s*[:：\-]\s*/i, "");

    const parsed = parseSingleAccountLine(strippedLine);
    if (parsed) {
      pushCanonical(formatCanonicalCredentialString(parsed, strippedLine));
    }
  }
  if (results.length > 0) {
    return results;
  }

  // 2. Multi-line labeled credential blocks (e.g. `Tài khoản: ...\nMật khẩu: ...` or `Email: ...\nWeb OTP: ...\nPassword: ...`)
  const labeledRegex =
    /(?:(?<!(?:Loại|Tên|Dạng|Định dạng|Thông tin)\s*)(?:Tài\s*khoản|Email|Username|User|TK)):\s*`?([^\n\r`|]+)`?[\s\S]*?(?:Mật\s*khẩu|Pass|Password|MK):\s*`?([^\s\n\r`|]+)`?(?:[^\S\r\n]*(?:Full\s*Mail|Mail|2FA|Cookie|Token|Web\s*OTP|Webmail):\s*`?([^\n\r`]+)`?)?/gi;
  let match: RegExpExecArray | null;
  while ((match = labeledRegex.exec(text)) !== null) {
    const snippet = match[0];
    const parsedBlock = parseSecretItem(snippet);
    if (parsedBlock.isAccount) {
      pushCanonical(formatCanonicalCredentialString(parsedBlock, snippet));
    }
  }
  if (results.length > 0) {
    return results;
  }

  // Fallback whole-block order-independent scan (handles Web OTP before Password across newlines)
  const scrubbedBlock = scrubSupplierBillingText(text);
  const wholeParsed = parseSecretItem(scrubbedBlock || text);
  if (wholeParsed.isAccount) {
    pushCanonical(formatCanonicalCredentialString(wholeParsed, scrubbedBlock || text));
  }

  return results;
}

export function extractDeliveredSecret(rawText: string): ParsedSecret {
  if (!rawText || !rawText.trim()) {
    return { type: "text", content: "", rawText: "", deliveredKeys: [] };
  }

  const text = rawText.trim();

  // 0. Unwrap supplier JSON payloads ({"delivered_accounts":[{"account":"..."}]}, {"data":{...}}, arrays)
  if (/^[\[{]/.test(text)) {
    try {
      const data = JSON.parse(text);
      const root = data?.data ?? data;
      const list: any[] = Array.isArray(root)
        ? root
        : Array.isArray(root?.delivered_accounts)
          ? root.delivered_accounts
          : Array.isArray(root?.accounts)
            ? root.accounts
            : Array.isArray(root?.items)
              ? root.items
              : [root];
      const inner = list
        .map((x) =>
          typeof x === "string"
            ? x
            : x?.account ?? x?.content ?? x?.credential ?? x?.code ?? x?.deliveryContent
        )
        .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
        .join("\n")
        .trim();
      if (inner && inner !== text) return extractDeliveredSecret(inner);
      // Unparsed JSON metadata (e.g., {"status":"processing","cost":85000}) MUST NOT be delivered as a secret!
      return {
        type: "text",
        content: "",
        instructions: "Supplier returned metadata without deliverable credentials",
        rawText: text,
        isNoticeOnly: true,
        deliveredKeys: [],
      };
    } catch {
      // not valid JSON
    }
  }

  // 0b. Reject raw HTML error/maintenance pages (e.g., <html>502 Bad Gateway</html>)
  if (/<(?:!doctype|html|head|body|script|style|div|h1|h2|table|iframe)\b/i.test(text)) {
    return {
      type: "text",
      content: "",
      instructions: "Supplier returned HTML error page",
      rawText: text,
      isNoticeOnly: true,
      deliveredKeys: [],
    };
  }

  // 1. Guard against error messages, balance alerts, or failure notices
  const isErrorNotice =
    /(?:số dư|ví)[^.]*không đủ|thất bại|không đủ để (?:mua|thanh toán|thực hiện)|nạp thêm tiền|hết hàng|error|failed|❌/i.test(
      text
    );
  if (isErrorNotice) {
    return {
      type: "text",
      content: "",
      instructions: text,
      rawText: text,
      isNoticeOnly: true,
      deliveredKeys: [],
    };
  }

  // 2. CRITICAL: Check account credentials FIRST (user|pass, email|pass|2fa, etc.)
  // When suppliers deliver accounts (ChatGPT, CapCut, Netflix, etc.), they routinely include
  // utility links (like https://chatgpt.com, https://2fa.live). Those utility links must NEVER
  // displace or hide the genuine account credentials!
  const accounts = extractAccountsFromText(text);
  if (accounts.length > 0) {
    return {
      type: "credentials",
      content: accounts.join("\n"),
      instructions: sanitizeInstructions(text, accounts),
      rawText: text,
      deliveredKeys: accounts,
    };
  }

  // 3. Check for License Key: e.g. "Key: XXXXX-XXXXX" or "Mã kích hoạt: XXXXX" or sk-...
  const keyMatch =
    text.match(/(?:Key|Mã\s*(?:kích\s*hoạt|key|bản\s*quyền|thẻ)):\s*`?([A-Z0-9-]{8,})`?/i) ||
    text.match(/`?(sk-[a-zA-Z0-9_-]{20,})`?/);

  if (keyMatch && keyMatch[1]) {
    const key = cleanPart(keyMatch[1]);
    return {
      type: "key",
      content: key,
      instructions: sanitizeInstructions(text, [key]),
      rawText: text,
      deliveredKeys: [key],
    };
  }

  // 4. Check for genuine invite/claim URLs (Google Family, Gemini, Canva, Office...)
  // Strictly filter out internal Telegram links, social media, and utility/portal URLs (chatgpt.com, 2fa.live, etc.)
  const linkMatches = text.match(/https?:\/\/[^\s`"')]+/gi);
  if (linkMatches && linkMatches.length > 0) {
    const validClaimLinks = linkMatches.filter((url) => !isUtilityOrNonClaimUrl(url));
    if (validClaimLinks.length > 0) {
      return {
        type: "link",
        content: validClaimLinks[0],
        instructions: sanitizeInstructions(text, [validClaimLinks[0]]),
        rawText: text,
        deliveredKeys: validClaimLinks,
      };
    }
  }

  // 5. Check if message is merely a delivery notification pointing to an attached file or video
  const isNotice = /(?:nằm trong file|file\s*(?:txt|đính kèm)|video\s*kiểm\s*tra)/i.test(text);
  if (isNotice) {
    return {
      type: "text",
      content: "",
      instructions: text,
      rawText: text,
      isNoticeOnly: true,
      deliveredKeys: [],
    };
  }

  // 6. Fallback: sanitize the text so wholesale prices & balances are NEVER leaked
  const sanitizedFallback = sanitizeInstructions(text);
  return {
    type: "text",
    content: sanitizedFallback,
    rawText: text,
    deliveredKeys: sanitizedFallback ? [sanitizedFallback] : [],
  };
}

/**
 * Normalizes a single delivered string or JSON wrapper into clean customer-ready item(s).
 * - Unwraps `{"delivered_accounts":[{"account":"..."}]}` / `{"data":...}` / JSON arrays
 * - Converts inline labeled lines (`Email: u password: p Full Mail: ...`, `u password: p`) into canonical `u|p` / `u|p|Full Mail: ...`
 * - Preserves multi-line guides (Locket DNS, SMM tracking, Slot Family notices), URLs, and API/license keys as-is.
 */
export function normalizeDeliveredItemStrings(raw: string): string[] {
  if (!raw || typeof raw !== "string") return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];

  const jsonItems = extractJsonItemStrings(trimmed);
  if (jsonItems && jsonItems.length > 0) {
    return jsonItems.flatMap(normalizeDeliveredItemStrings);
  }

  if (isServiceNoticeContent(trimmed)) {
    return [trimmed];
  }

  // Single-line delivery string: normalize any labeled / order-varied credential cleanly
  if (!/[\r\n]/.test(trimmed)) {
    const parsed = parseSingleAccountLine(trimmed);
    if (parsed) {
      const canonical = formatCanonicalCredentialString(parsed, trimmed);
      if (canonical) return [canonical];
    }
    return [trimmed];
  }

  // Multi-line batch of individual accounts vs single multi-line labeled record vs instruction notice
  const nonEmptyLines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const parsedPerLine = nonEmptyLines.map((l) => ({
    line: l,
    parsed: parseSingleAccountLine(l),
  }));
  if (
    parsedPerLine.length >= 2 &&
    parsedPerLine.every((entry) => entry.parsed !== null)
  ) {
    return parsedPerLine
      .map((entry) => formatCanonicalCredentialString(entry.parsed!, entry.line))
      .filter((x): x is string => Boolean(x));
  }

  const singleMultiLine = parseSecretItem(trimmed);
  if (singleMultiLine.isAccount) {
    const canonical = formatCanonicalCredentialString(singleMultiLine, trimmed);
    if (canonical) return [canonical];
  }

  return [trimmed];
}
