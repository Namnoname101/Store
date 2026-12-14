/**
 * Canonical, Order-Independent Secret Delivery Parser.
 * Single Source of Truth shared by backend supplier adapters, customer handover UI (`SecretDisplay`),
 * order history (`ProfileClient`), `.txt` receipt export, and adaptive usage instructions (`product-guides`).
 */

export type SecretDeliveryMode =
  | "ACCOUNT_PASSWORD"
  | "ACCOUNT_PASSWORD_WEB_OTP"
  | "ACCOUNT_WEB_OTP"
  | "ACCOUNT_2FA"
  | "ACCOUNT_FULL_MAIL"
  | "ACCOUNT_PIN_PROFILE"
  | "ACCOUNT_TOKEN_COOKIE"
  | "CLAIM_LINK"
  | "API_OR_LICENSE_KEY"
  | "SERVICE_NOTICE"
  | "TEXT";

export interface ParsedSecretCredential {
  isAccount: boolean;
  username?: string;
  password?: string;
  twoFactor?: string;
  webOtpUrl?: string;
  mailPassword?: string;
  fullMailToken?: string;
  recoveryEmail?: string;
  pin?: string;
  profile?: string;
  cookieOrToken?: string;
  claimUrl?: string;
  deliveryMode: SecretDeliveryMode;
  raw: string;
}

export function cleanSecretToken(val: string): string {
  return String(val || "")
    .trim()
    .replace(/^[`'"]+|[`'"]+$/g, "")
    .trim();
}

const EMAIL_EXACT_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const URL_REGEX = /^https?:\/\/[^\s"'<>|`]+$/i;
const URL_ANYWHERE_REGEX = /https?:\/\/[^\s"'<>|`]+/i;
const SUPPLIER_NON_VALUE_USERNAME =
  /^(?:dùng riêng tư|cá nhân|email \+ mật khẩu|full date|30 ngày|bảo hành|mô tả|thông tin|định dạng|loại|tên|dạng|email|tài\s*khoản|tk|user(?:name)?|pass(?:word)?|mk|mật\s*khẩu|http|https|email\s*#\d+|tài\s*khoản\s*#\d+)$/i;
const SUPPLIER_NON_VALUE_PASSWORD =
  /^(?:pass(?:word)?|mật\s*khẩu|mk|pwd|otp|web\s*otp|webmail|2fa|pin|profile|token|cookie|full\s*mail|mail)\s*[:：=]?$/i;

export function isServiceNoticeContent(text: string): boolean {
  const trimmed = String(text || "").trim();
  if (!trimmed) return false;
  return (
    /^(?:EMAIL\s*#\d+|TÀI\s*KHOẢN\s*#\d+|Username\s+Locket|Đơn\s+dịch\s+vụ|Đã\s+(?:gửi|nạp|tiếp\s*nhận|bàn\s*giao|nhận\s*đơn))/i.test(
      trimmed
    ) ||
    /^✅\s*(?:Đã\s+(?:nạp|gửi|tiếp\s*nhận|kích\s*hoạt|bàn\s*giao|nhận\s*đơn)|Nạp\s+Credit|Hoàn\s*tất)/i.test(
      trimmed
    ) ||
    /\[SPLIT_PLACED_QTY:\d+\]/i.test(trimmed) ||
    /\|\s*(?:GÓI|TRẠNG\s*THÁI|HƯỚNG\s*DẪN)\s*:/i.test(trimmed)
  );
}

/**
 * Scrubs any leaked supplier billing, wallet balance, or Telegram admin tags from fallback display text.
 */
export function scrubSupplierBillingText(text: string): string {
  return String(text || "")
    .split("\n")
    .filter((line) => {
      const l = line.trim();
      return (
        !/(?:mã đơn|order id|trans id|🧾)/i.test(l) &&
        !/(?:thanh toán|giá tiền|giá vốn|số tiền|💵)/i.test(l) &&
        !/(?:số dư còn lại|số dư ví|số dư|ví của bạn|💰)/i.test(l) &&
        !/(?:cảm ơn bạn đã mua|cảm ơn quý khách)/i.test(l) &&
        !/(?:t\.me\/|telegram\.me\/|@\w+_bot)/i.test(l)
      );
    })
    .join("\n")
    .trim();
}

export function isUtilityPortalHomepageUrl(url: string): boolean {
  const lower = url.toLowerCase().trim();
  if (!lower) return true;
  if (lower.includes("t.me/") || lower.includes("telegram.me/") || lower.includes("facebook.com/") || lower.includes("fb.com/")) {
    return true;
  }
  if (lower.includes("2fa.live") || lower.includes("2fa.online")) {
    return true;
  }

  let parsedUrl: URL | null = null;
  try {
    parsedUrl = new URL(lower);
  } catch {
    return false;
  }
  const pathClean = parsedUrl.pathname.replace(/\/+$/, "");
  const isBareRoot = !pathClean || pathClean === "/login" || pathClean === "/signin" || pathClean === "/auth";
  if (
    isBareRoot &&
    /(?:chatgpt\.com|openai\.com|netflix\.com|spotify\.com|adobe\.com|canva\.com|capcut\.com|youtube\.com|muse\.ai|grok\.com|cursor\.com|google\.com|gmail\.com)$/i.test(
      parsedUrl.hostname
    )
  ) {
    return true;
  }
  return false;
}

export function isBase32TotpSecret(token: string): boolean {
  const clean = token.replace(/[\s-]+/g, "");
  return (
    clean.length >= 12 &&
    clean.length <= 64 &&
    /^[A-Z2-7]{12,64}$/i.test(clean) &&
    !/^\d+$/.test(clean)
  );
}

export function extractStructuredJsonPayload(raw: string): string {
  const trimmed = raw.trim();
  if (!/^[\[{]/.test(trimmed)) return trimmed;

  const formatStructuredObj = (obj: Record<string, any>): string | null => {
    const directStr =
      obj.account ?? obj.content ?? obj.credential ?? obj.code ?? obj.deliveryContent ?? obj.delivered;
    if (typeof directStr === "string" && directStr.trim()) {
      return directStr.trim();
    }
    const u = obj.email ?? obj.username ?? obj.user ?? obj.tk ?? obj.login;
    const p = obj.password ?? obj.pass ?? obj.mk;
    const webOtp = obj.webOtp ?? obj.web_otp ?? obj.otpUrl ?? obj.otp_url ?? obj.webmail ?? obj.otpLink;
    const tfa = obj.twoFactor ?? obj.two_factor ?? obj["2fa"] ?? obj.totp ?? obj.secret;
    const pin = obj.pin ?? obj.passcode;
    const profile = obj.profile ?? obj.slot;
    const token = obj.token ?? obj.cookie ?? obj.session;
    const mailPass = obj.mailPassword ?? obj.mail_password;
    const other = obj.otherInfo ?? obj.note ?? obj.recoveryEmail;

    if (typeof u === "string" && u.trim()) {
      const segs = [`Email: ${u.trim()}`];
      if (typeof p === "string" && p.trim()) segs.push(`Password: ${p.trim()}`);
      if (typeof webOtp === "string" && webOtp.trim()) segs.push(`Web OTP: ${webOtp.trim()}`);
      if (typeof tfa === "string" && tfa.trim()) segs.push(`2FA: ${tfa.trim()}`);
      if (typeof mailPass === "string" && mailPass.trim()) segs.push(`Mail Pass: ${mailPass.trim()}`);
      if (typeof profile === "string" && profile.trim()) segs.push(`Profile: ${profile.trim()}`);
      if (typeof pin === "string" && pin.trim()) segs.push(`PIN: ${pin.trim()}`);
      if (typeof token === "string" && token.trim()) segs.push(`Token: ${token.trim()}`);
      if (typeof other === "string" && other.trim()) segs.push(`Note: ${other.trim()}`);
      if (segs.length >= 2 || (typeof u === "string" && typeof webOtp === "string")) {
        return segs.join(" | ");
      }
    }
    return null;
  };

  try {
    const data = JSON.parse(trimmed);
    const root = data?.data ?? data;
    const list: any[] = Array.isArray(root)
      ? root
      : Array.isArray(root?.delivered_accounts)
        ? root.delivered_accounts
        : Array.isArray(root?.accounts)
          ? root.accounts
          : Array.isArray(root?.items)
            ? root.items
            : Array.isArray(root?.credentials)
              ? root.credentials
              : [root];
    const extracted = list
      .map((x) => {
        if (typeof x === "string") return x.trim();
        if (x && typeof x === "object") return formatStructuredObj(x);
        return null;
      })
      .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
      .join("\n");
    if (extracted) return extracted.trim();
  } catch {
    const fallbackAcc = trimmed.match(/"(?:account|content|credential|code)"\s*:\s*"((?:\\.|[^"\\])+)/);
    if (fallbackAcc?.[1]) {
      return fallbackAcc[1].replace(/\\"/g, '"').replace(/\\n/g, "\n").trim();
    }
  }
  return trimmed;
}

export function extractJsonItemStrings(raw: string): string[] | null {
  const trimmed = raw.trim();
  if (!/^[\[{]/.test(trimmed)) return null;
  const unwrapped = extractStructuredJsonPayload(trimmed);
  if (unwrapped === trimmed) return null;
  return unwrapped
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

interface ExtraTailFields {
  twoFactor?: string;
  webOtpUrl?: string;
  mailPassword?: string;
  fullMailToken?: string;
  recoveryEmail?: string;
  pin?: string;
  profile?: string;
  cookieOrToken?: string;
}

export function parseExtraAccountTail(username: string, rawExtra?: string): ExtraTailFields {
  if (!rawExtra) return {};
  const cleaned = cleanSecretToken(rawExtra);
  if (!cleaned) return {};

  const hadMailLabel = /^(?:Full\s*Mail|Mail\s*gốc|Email\s*gốc|Hotmail|Web\s*mail|Webmail|Mail)\s*[:：=]/i.test(
    cleaned
  );
  const body = cleaned
    .replace(/^(?:Full\s*Mail|Mail\s*gốc|Email\s*gốc|Hotmail|Web\s*mail|Webmail|Mail)\s*[:：=]\s*/i, "")
    .trim();

  // Direct single-segment Web OTP / URL check before pipe split
  if (URL_REGEX.test(body) && !isUtilityPortalHomepageUrl(body)) {
    return { webOtpUrl: body };
  }

  const sub = body.split("|").map(cleanSecretToken).filter(Boolean);

  // Detect Full Mail / Hotmail bundle: `mail@domain|mailPass|M.C5...oauthToken|clientUuid|recoveryMail`
  if (
    sub.length >= 2 &&
    EMAIL_EXACT_REGEX.test(sub[0]) &&
    !/^M\.[A-Z0-9_.*!-]{16,}/i.test(sub[1]) &&
    !/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(sub[1]) &&
    !URL_REGEX.test(sub[1]) &&
    !sub[1].includes("@") &&
    (hadMailLabel || sub.length >= 3 || sub[0].toLowerCase() === username.toLowerCase())
  ) {
    const mailAddr = sub[0];
    const mailPassword = sub[1];
    const tailParts = sub.slice(2);
    const oauthIdx = tailParts.findIndex((t) => /^M\.[A-Z0-9_.*!-]{16,}/i.test(t) || t.length > 80);
    const uuidIdx = tailParts.findIndex((t) =>
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t)
    );

    const fullMailToken =
      oauthIdx >= 0
        ? [mailAddr, mailPassword, tailParts[oauthIdx], ...(uuidIdx >= 0 ? [tailParts[uuidIdx]] : [])].join("|")
        : undefined;

    const leftover = tailParts.filter((_, idx) => idx !== oauthIdx && idx !== uuidIdx);
    if (mailAddr.toLowerCase() !== username.toLowerCase()) {
      leftover.unshift(`Mail gốc: ${mailAddr}`);
    }

    return {
      mailPassword,
      fullMailToken,
      recoveryEmail: leftover.length > 0 ? leftover.join(" | ") : undefined,
    };
  }

  const out: ExtraTailFields = {};
  const leftoverNotes: string[] = [];

  for (const seg of sub) {
    const segUrlMatch = seg.match(URL_ANYWHERE_REGEX);
    if (
      /^(?:Web\s*mail\s*OTP|Web\s*OTP|WebOTP|Link\s*(?:lấy\s*(?:mã\s*)?)?OTP|OTP\s*(?:Link|URL)|Tool\s*(?:lấy\s*mã|OTP)|Read\s*mail|Check\s*mail|Web\s*mail|Webmail|Hộp\s*thư|Link\s*code|Link\s*verify|Verify\s*URL|Mail\s*URL|Mail\s*Login|OTP|Web)\s*[:：=]/i.test(
        seg
      ) &&
      segUrlMatch
    ) {
      if (!out.webOtpUrl) {
        out.webOtpUrl = segUrlMatch[0];
        continue;
      }
    }

    if (URL_REGEX.test(seg) && !isUtilityPortalHomepageUrl(seg)) {
      if (!out.webOtpUrl) {
        out.webOtpUrl = seg;
        continue;
      }
    }

    const pinMatch = seg.match(/^(?:Mã\s*PIN|Profile\s*PIN|Passcode|PIN)\s*[:：=]\s*(.+)$/i);
    if (pinMatch?.[1]) {
      out.pin = cleanSecretToken(pinMatch[1]);
      continue;
    }

    const profileMatch = seg.match(/^(?:Profile|Hồ\s*sơ|Slot|Màn\s*hình)\s*[:：=#]?\s*(.+)$/i);
    if (profileMatch?.[1] && /^(?:profile|hồ\s*sơ|slot|màn\s*hình)\b/i.test(seg)) {
      out.profile = cleanSecretToken(profileMatch[1]);
      continue;
    }

    const tokenMatch = seg.match(/^(?:Cookies?|Session|Access\s*Token|Refresh\s*Token|Token)\s*[:：=]\s*(.+)$/i);
    if (tokenMatch?.[1]) {
      out.cookieOrToken = cleanSecretToken(tokenMatch[1]);
      continue;
    }

    const mailPassMatch = seg.match(
      /^(?:Mail\s*Pass(?:word)?|MK\s*Mail|Mật\s*khẩu\s*(?:Mail|Email|Hộp\s*thư))\s*[:：=]\s*(.+)$/i
    );
    if (mailPassMatch?.[1]) {
      out.mailPassword = cleanSecretToken(mailPassMatch[1]);
      continue;
    }

    const tfaLabelMatch = seg.match(
      /^(?:Mã\s*2FA|2FA\s*Secret|Two-Factor|2FA|TOTP|OTP\s*Secret|Secret(?:\s*Key)?|Auth\s*Key|Mã\s*bảo\s*mật)\s*[:：=]\s*(.+)$/i
    );
    if (tfaLabelMatch?.[1]) {
      const val = cleanSecretToken(tfaLabelMatch[1]);
      if (URL_REGEX.test(val) && !out.webOtpUrl) {
        out.webOtpUrl = val;
      } else {
        out.twoFactor = val;
      }
      continue;
    }

    if (!hadMailLabel && !out.twoFactor && isBase32TotpSecret(seg) && !seg.includes("@") && !URL_REGEX.test(seg)) {
      out.twoFactor = seg;
      continue;
    }

    const recMatch = seg.match(/^(?:Email\s*khôi\s*phục|Mail\s*khôi\s*phục|Recovery(?:\s*(?:Mail|Email))?|Note|Ghi\s*chú)\s*[:：=]\s*(.+)$/i);
    if (recMatch?.[1]) {
      leftoverNotes.push(cleanSecretToken(recMatch[1]));
      continue;
    }

    leftoverNotes.push(seg);
  }

  if (leftoverNotes.length > 0) {
    out.recoveryEmail = leftoverNotes.join(" | ");
  }
  return out;
}

type CanonicalLabelKind =
  | "USERNAME"
  | "PASSWORD"
  | "WEB_OTP_URL"
  | "MAIL_PASSWORD"
  | "FULL_MAIL"
  | "RECOVERY"
  | "TWO_FACTOR"
  | "PIN"
  | "PROFILE"
  | "COOKIE_TOKEN"
  | "OTP_GENERIC"
  | "NOTE";

interface LabelSpan {
  kind: CanonicalLabelKind;
  rawLabel: string;
  labelStart: number;
  valueStart: number;
}

const KNOWN_LABEL_DEFS: Array<{ kind: CanonicalLabelKind; pattern: string }> = [
  {
    kind: "WEB_OTP_URL",
    pattern:
      "Web\\s*mail\\s*OTP|Web\\s*OTP|WebOTP|Link\\s*lấy\\s*(?:mã\\s*)?OTP|Link\\s*OTP|OTP\\s*Link|OTP\\s*URL|Tool\\s*lấy\\s*mã|Tool\\s*OTP|Read\\s*mail|Check\\s*mail|Web\\s*mail|Webmail|Hộp\\s*thư|Link\\s*code|Link\\s*verify|Verify\\s*URL|Mail\\s*URL|Mail\\s*Login",
  },
  {
    kind: "MAIL_PASSWORD",
    pattern: "Mail\\s*Pass(?:word)?|MK\\s*Mail|Mật\\s*khẩu\\s*(?:Mail|Email|Hộp\\s*thư)",
  },
  {
    kind: "FULL_MAIL",
    pattern: "Full\\s*Mail|Mail\\s*gốc|Email\\s*gốc|Hotmail|Outlook",
  },
  {
    kind: "RECOVERY",
    pattern: "Email\\s*khôi\\s*phục|Mail\\s*khôi\\s*phục|Recovery\\s*(?:Mail|Email)?|Backup\\s*(?:Mail|Email)",
  },
  {
    kind: "TWO_FACTOR",
    pattern: "Mã\\s*2FA|2FA\\s*Secret|Two-Factor|2FA|TOTP|OTP\\s*Secret|Secret(?:\\s*Key)?|Auth\\s*Key|Mã\\s*bảo\\s*mật",
  },
  {
    kind: "PASSWORD",
    pattern: "Mật\\s*khẩu(?:\\s*tài\\s*khoản)?|Password|Pass(?:\\s*TK)?|Pwd|MK",
  },
  {
    kind: "PIN",
    pattern: "Mã\\s*PIN|Profile\\s*PIN|Passcode|PIN",
  },
  {
    kind: "PROFILE",
    pattern: "Profile|Hồ\\s*sơ|Màn\\s*hình",
  },
  {
    kind: "COOKIE_TOKEN",
    pattern: "Cookies?|Session|Access\\s*Token|Refresh\\s*Token|Token",
  },
  {
    kind: "USERNAME",
    pattern: "Tài\\s*khoản|Account|Acc|Username|User|E-mail|Email|TK|Login|Mail",
  },
  {
    kind: "OTP_GENERIC",
    pattern: "OTP|Web|Link|URL",
  },
  {
    kind: "NOTE",
    pattern: "Note|Notes|Ghi\\s*chú|Lưu\\s*ý",
  },
];

const COMBINED_LABEL_REGEX = new RegExp(
  `(?:^|[\\s|;•])((?:${KNOWN_LABEL_DEFS.map((d) => d.pattern).join("|")})\\s*[:：=])`,
  "gi"
);

function classifyLabel(rawLabel: string): CanonicalLabelKind {
  const clean = rawLabel.replace(/[:：=\s]+$/g, "").trim();
  for (const def of KNOWN_LABEL_DEFS) {
    if (new RegExp(`^(?:${def.pattern})$`, "i").test(clean)) {
      return def.kind;
    }
  }
  return "NOTE";
}

function classifyDeliveryMode(parsed: Omit<ParsedSecretCredential, "deliveryMode">): SecretDeliveryMode {
  if (parsed.isAccount) {
    if (parsed.fullMailToken || parsed.mailPassword) return "ACCOUNT_FULL_MAIL";
    if (parsed.webOtpUrl && parsed.password) return "ACCOUNT_PASSWORD_WEB_OTP";
    if (parsed.webOtpUrl && !parsed.password) return "ACCOUNT_WEB_OTP";
    if (parsed.twoFactor) return "ACCOUNT_2FA";
    if (parsed.cookieOrToken && !parsed.password) return "ACCOUNT_TOKEN_COOKIE";
    if (parsed.pin || parsed.profile) return "ACCOUNT_PIN_PROFILE";
    return "ACCOUNT_PASSWORD";
  }
  if (isServiceNoticeContent(parsed.raw)) return "SERVICE_NOTICE";
  if (parsed.claimUrl) return "CLAIM_LINK";
  if (/^sk-[a-zA-Z0-9_-]{16,}/i.test(parsed.raw) || /^[A-Z0-9]{4,8}(?:-[A-Z0-9]{4,8}){2,}$/i.test(parsed.raw)) {
    return "API_OR_LICENSE_KEY";
  }
  return "TEXT";
}

function finalizeAccountResult(
  acc: {
    username?: string;
    password?: string;
    twoFactor?: string;
    webOtpUrl?: string;
    mailPassword?: string;
    fullMailToken?: string;
    recoveryEmail?: string;
    pin?: string;
    profile?: string;
    cookieOrToken?: string;
  },
  raw: string
): ParsedSecretCredential | null {
  if (!acc.username) return null;
  if (/^https?:\/\//i.test(acc.username)) return null;
  if (SUPPLIER_NON_VALUE_USERNAME.test(acc.username)) return null;
  if (acc.password && SUPPLIER_NON_VALUE_PASSWORD.test(acc.password)) return null;

  // Reject descriptive multi-word fake usernames that aren't emails
  if (/\s/.test(acc.username) && !EMAIL_EXACT_REGEX.test(acc.username)) {
    return null;
  }

  // Must look like an authentic credential bundle:
  // Either has password OR (email username + webOtpUrl/2FA/fullMail/cookieToken)
  const hasSecondaryAuth = Boolean(acc.webOtpUrl || acc.twoFactor || acc.fullMailToken || acc.cookieOrToken);
  if (!acc.password && !(EMAIL_EXACT_REGEX.test(acc.username) && hasSecondaryAuth)) {
    return null;
  }

  const base = {
    isAccount: true,
    username: acc.username,
    password: acc.password,
    twoFactor: acc.twoFactor,
    webOtpUrl: acc.webOtpUrl,
    mailPassword: acc.mailPassword,
    fullMailToken: acc.fullMailToken,
    recoveryEmail: acc.recoveryEmail,
    pin: acc.pin,
    profile: acc.profile,
    cookieOrToken: acc.cookieOrToken,
    raw,
  };
  return {
    ...base,
    deliveryMode: classifyDeliveryMode(base),
  };
}

function mergeExtraTail(
  target: {
    twoFactor?: string;
    webOtpUrl?: string;
    mailPassword?: string;
    fullMailToken?: string;
    recoveryEmail?: string;
    pin?: string;
    profile?: string;
    cookieOrToken?: string;
  },
  extra: ExtraTailFields
) {
  if (extra.twoFactor && !target.twoFactor) target.twoFactor = extra.twoFactor;
  if (extra.webOtpUrl && !target.webOtpUrl) target.webOtpUrl = extra.webOtpUrl;
  if (extra.mailPassword && !target.mailPassword) target.mailPassword = extra.mailPassword;
  if (extra.fullMailToken && !target.fullMailToken) target.fullMailToken = extra.fullMailToken;
  if (extra.pin && !target.pin) target.pin = extra.pin;
  if (extra.profile && !target.profile) target.profile = extra.profile;
  if (extra.cookieOrToken && !target.cookieOrToken) target.cookieOrToken = extra.cookieOrToken;
  if (extra.recoveryEmail) {
    target.recoveryEmail = target.recoveryEmail
      ? `${target.recoveryEmail} | ${extra.recoveryEmail}`
      : extra.recoveryEmail;
  }
}

/**
 * Parses an order-independent labeled record such as:
 * - `milowood838@nyxuex.online Web OTP: https://nyxuex.cyou/ Password: M9brJZ?FlZjs`
 * - `Email: x password: y Full Mail: ...`
 * - `TK: a@b.com | Webmail: https://... | MK: 123 | PIN: 9999`
 */
function tryParseLabeledRecord(text: string): ParsedSecretCredential | null {
  const spans: LabelSpan[] = [];
  const regex = new RegExp(COMBINED_LABEL_REGEX.source, "gi");
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    const full = match[0];
    const labelWithColon = match[1];
    const offsetInMatch = full.indexOf(labelWithColon);
    const labelStart = match.index + offsetInMatch;

    // Guard against matching inside an active URL token or descriptive phrase like "Thông tin tài khoản:"
    const prefixBeforeLabel = text.slice(0, labelStart);
    if (/https?:\/\/\S+$/i.test(prefixBeforeLabel)) {
      continue;
    }
    if (/(?:loại|thông\s*tin|tên|dạng|định\s*dạng|mô\s*tả)\s+$/i.test(prefixBeforeLabel)) {
      continue;
    }

    spans.push({
      kind: classifyLabel(labelWithColon),
      rawLabel: labelWithColon,
      labelStart,
      valueStart: match.index + full.length,
    });
  }

  if (spans.length === 0) return null;

  const acc: {
    username?: string;
    password?: string;
    twoFactor?: string;
    webOtpUrl?: string;
    mailPassword?: string;
    fullMailToken?: string;
    recoveryEmail?: string;
    pin?: string;
    profile?: string;
    cookieOrToken?: string;
  } = {};

  // Inspect leading unlabeled text before the first label (e.g. bare email or `email pass`)
  const leading = text
    .slice(0, spans[0].labelStart)
    .replace(/^[\s|;•]+|[\s|;•]+$/g, "")
    .replace(/^\s*(?:\d+[\.\)]|[-*•])\s*/, "")
    .trim();

  if (leading) {
    if (leading.includes("|")) {
      const leadParts = leading.split("|").map(cleanSecretToken).filter(Boolean);
      if (leadParts.length >= 1 && !SUPPLIER_NON_VALUE_USERNAME.test(leadParts[0])) {
        acc.username = leadParts[0];
        if (leadParts.length >= 2 && !URL_REGEX.test(leadParts[1]) && !SUPPLIER_NON_VALUE_PASSWORD.test(leadParts[1])) {
          acc.password = leadParts[1];
        }
      }
    } else {
      const wsTokens = leading.split(/\s+/).map(cleanSecretToken).filter(Boolean);
      if (wsTokens.length === 1 && !SUPPLIER_NON_VALUE_USERNAME.test(wsTokens[0])) {
        if (EMAIL_EXACT_REGEX.test(wsTokens[0]) || /^[a-zA-Z0-9._-]{3,64}$/.test(wsTokens[0])) {
          acc.username = wsTokens[0];
        }
      } else if (wsTokens.length >= 2 && EMAIL_EXACT_REGEX.test(wsTokens[0])) {
        acc.username = wsTokens[0];
        if (URL_REGEX.test(wsTokens[1]) && !isUtilityPortalHomepageUrl(wsTokens[1])) {
          acc.webOtpUrl = wsTokens[1];
        } else if (!SUPPLIER_NON_VALUE_PASSWORD.test(wsTokens[1])) {
          acc.password = wsTokens[1];
        }
      }
    }
  }

  const notes: string[] = [];

  for (let i = 0; i < spans.length; i++) {
    const span = spans[i];
    const nextStart = i + 1 < spans.length ? spans[i + 1].labelStart : text.length;
    const rawVal = cleanSecretToken(
      text
        .slice(span.valueStart, nextStart)
        .replace(/^[\s|;•]+|[\s|;•]+$/g, "")
    );
    if (!rawVal) continue;

    switch (span.kind) {
      case "USERNAME": {
        if (span.rawLabel.trim().toLowerCase().startsWith("mail") && rawVal.includes("|")) {
          mergeExtraTail(acc, parseExtraAccountTail(acc.username || "", `Full Mail: ${rawVal}`));
          break;
        }
        const firstTok = cleanSecretToken(rawVal.split(/[\s|]+/)[0]);
        if (firstTok && /[a-zA-Z0-9@]/.test(firstTok) && !SUPPLIER_NON_VALUE_USERNAME.test(firstTok)) {
          if (!acc.username) {
            acc.username = firstTok;
          } else if (firstTok.toLowerCase() !== acc.username.toLowerCase()) {
            notes.push(`Mail kèm theo: ${rawVal}`);
          }
        }
        break;
      }

      case "PASSWORD": {
        // Password value can contain special symbols (`?`, `!`, `@`) — take first token before spaces/pipes
        const passParts = rawVal.split(/[\s|]+/).filter(Boolean);
        const candidatePass = cleanSecretToken(passParts[0]);
        if (
          candidatePass &&
          !SUPPLIER_NON_VALUE_PASSWORD.test(candidatePass) &&
          !URL_REGEX.test(candidatePass) &&
          !acc.password
        ) {
          acc.password = candidatePass;
        }
        if (passParts.length > 1) {
          const rest = passParts.slice(1).join(" ");
          mergeExtraTail(acc, parseExtraAccountTail(acc.username || "", rest));
        }
        break;
      }

      case "WEB_OTP_URL": {
        const urlMatch = rawVal.match(URL_ANYWHERE_REGEX);
        if (urlMatch && !acc.webOtpUrl) {
          acc.webOtpUrl = urlMatch[0];
          const remainder = rawVal.replace(urlMatch[0], "").trim();
          if (remainder) {
            mergeExtraTail(acc, parseExtraAccountTail(acc.username || "", remainder));
          }
        } else if (rawVal.includes("|")) {
          mergeExtraTail(acc, parseExtraAccountTail(acc.username || "", `Full Mail: ${rawVal}`));
        } else {
          notes.push(rawVal);
        }
        break;
      }

      case "OTP_GENERIC": {
        const urlMatch = rawVal.match(URL_ANYWHERE_REGEX);
        if (urlMatch && !isUtilityPortalHomepageUrl(urlMatch[0])) {
          if (!acc.webOtpUrl) acc.webOtpUrl = urlMatch[0];
        } else if (isBase32TotpSecret(rawVal) && !acc.twoFactor) {
          acc.twoFactor = rawVal;
        } else {
          notes.push(rawVal);
        }
        break;
      }

      case "MAIL_PASSWORD": {
        if (!acc.mailPassword) acc.mailPassword = cleanSecretToken(rawVal.split(/\s+/)[0]);
        break;
      }

      case "FULL_MAIL": {
        mergeExtraTail(acc, parseExtraAccountTail(acc.username || "", `Full Mail: ${rawVal}`));
        break;
      }

      case "TWO_FACTOR": {
        const urlMatch = rawVal.match(URL_ANYWHERE_REGEX);
        if (urlMatch && !acc.webOtpUrl) {
          acc.webOtpUrl = urlMatch[0];
        } else if (!acc.twoFactor) {
          acc.twoFactor = cleanSecretToken(rawVal.split("|")[0]);
          const rest = rawVal.includes("|") ? rawVal.split("|").slice(1).join("|") : "";
          if (rest) mergeExtraTail(acc, parseExtraAccountTail(acc.username || "", rest));
        }
        break;
      }

      case "PIN": {
        if (!acc.pin) acc.pin = cleanSecretToken(rawVal.split(/[\s|]+/)[0]);
        break;
      }

      case "PROFILE": {
        if (!acc.profile) acc.profile = rawVal;
        break;
      }

      case "COOKIE_TOKEN": {
        if (!acc.cookieOrToken) acc.cookieOrToken = rawVal;
        break;
      }

      case "RECOVERY": {
        notes.push(rawVal);
        break;
      }

      case "NOTE": {
        const urlMatch = rawVal.match(URL_ANYWHERE_REGEX);
        if (urlMatch && !isUtilityPortalHomepageUrl(urlMatch[0]) && !acc.webOtpUrl) {
          acc.webOtpUrl = urlMatch[0];
        } else {
          notes.push(rawVal);
        }
        break;
      }
    }
  }

  if (notes.length > 0) {
    mergeExtraTail(acc, { recoveryEmail: notes.join(" | ") });
  }

  return finalizeAccountResult(acc, text);
}

/**
 * Main adaptive item parser used across UI components (`SecretDisplay`, `ProfileClient`)
 * and dynamic guides (`resolveProductInstruction`).
 */
export function parseSecretItem(content: string, _type?: string): ParsedSecretCredential {
  if (!content) {
    return { isAccount: false, deliveryMode: "TEXT", raw: "" };
  }

  let trimmed = extractStructuredJsonPayload(content);

  // Guard: Never misinterpret Slot/Family/Locket/SMM/Topup notices as credentials
  if (isServiceNoticeContent(trimmed)) {
    return { isAccount: false, deliveryMode: "SERVICE_NOTICE", raw: trimmed };
  }

  // 1. Direct Pipe-Separated Record (`u|p`, `u|p|2fa`, `u|Web OTP: url|p`, `u|p|Full Mail: ...`)
  if (trimmed.includes("|")) {
    const parts = trimmed.split("|").map(cleanSecretToken).filter(Boolean);
    if (parts.length >= 2 && !/^https?:\/\//i.test(parts[0])) {
      // Check if pipe-delimited string contains labeled fields anywhere (`Email: ... | Web OTP: ... | Pass: ...`)
      if (
        parts.some((seg) =>
          /^(?:Web\s*OTP|WebOTP|Link\s*OTP|Web\s*mail|Webmail|Password|Pass|MK|Mật\s*khẩu|Tài\s*khoản|Email|TK|User)\s*[:：=]/i.test(
            seg
          )
        )
      ) {
        const labeledPipeResult = tryParseLabeledRecord(parts.join(" | "));
        if (labeledPipeResult) return labeledPipeResult;
      }

      let u = parts[0];
      // Strip optional leading label on first column (`Email: a@b.com` or `TK: a@b.com`)
      u = u.replace(/^(?:Tài\s*khoản|Account|Username|User|Email|TK)\s*[:：=]\s*/i, "").trim();

      const acc: {
        username: string;
        password?: string;
        twoFactor?: string;
        webOtpUrl?: string;
        mailPassword?: string;
        fullMailToken?: string;
        recoveryEmail?: string;
        pin?: string;
        profile?: string;
        cookieOrToken?: string;
      } = { username: u };

      // Check if column 1 actually contains inline labels (`pass123 Full Mail: ...` or `pass123 Web OTP: ...`)
      const restParts = parts.slice(1);
      if (
        restParts[0] &&
        !/^(?:Full\s*Mail|Mail\s*gốc|Email\s*gốc|Hotmail|Web\s*mail|Webmail|Web\s*OTP|Link\s*OTP|Tool\s*lấy\s*mã|PIN|Profile|2FA|Cookie|Token|Mail|OTP)\s*[:：=]/i.test(
          restParts[0]
        ) &&
        !URL_REGEX.test(restParts[0])
      ) {
        const inlineInPass = restParts[0].match(
          /^([^\s]+)\s+((?:Full\s*Mail|Mail\s*gốc|Email\s*gốc|Hotmail|Web\s*OTP|Webmail|Web\s*mail|Link\s*OTP|2FA|PIN|Profile|Cookie|Token|Mail)\s*[:：=].+)$/i
        );
        if (inlineInPass) {
          acc.password = cleanSecretToken(inlineInPass[1]);
          restParts[0] = inlineInPass[2];
        } else {
          acc.password = cleanSecretToken(restParts.shift()!);
        }
      }

      if (restParts.length > 0) {
        mergeExtraTail(acc, parseExtraAccountTail(u, restParts.join("|")));
      }

      const finalized = finalizeAccountResult(acc, trimmed);
      if (finalized) return finalized;
    }
  }

  // 2. Order-Independent Labeled Key-Value Record (fixes `#ORD221103`: `email Web OTP: url Password: pass`)
  const labeledResult = tryParseLabeledRecord(trimmed);
  if (labeledResult) {
    return labeledResult;
  }

  // 3. Unlabeled Single-Line Space / Tab / Colon Separated Email + Tokens (`user@domain pass123 [url] [2fa]`)
  const singleLineTokens = !/[\r\n]/.test(trimmed) ? trimmed.split(/\s+/).map(cleanSecretToken).filter(Boolean) : [];
  if (singleLineTokens.length >= 2 && EMAIL_EXACT_REGEX.test(singleLineTokens[0])) {
    const acc: {
      username: string;
      password?: string;
      twoFactor?: string;
      webOtpUrl?: string;
      recoveryEmail?: string;
    } = { username: singleLineTokens[0] };

    const extraNotes: string[] = [];
    for (let i = 1; i < singleLineTokens.length; i++) {
      const tok = singleLineTokens[i];
      // Reject word followed by `:` (partial label like `Web OTP:`)
      if (/:$/.test(tok)) break;
      if (URL_REGEX.test(tok) && !isUtilityPortalHomepageUrl(tok)) {
        if (!acc.webOtpUrl) acc.webOtpUrl = tok;
        else extraNotes.push(tok);
      } else if (!acc.password && !SUPPLIER_NON_VALUE_PASSWORD.test(tok)) {
        acc.password = tok;
      } else if (!acc.twoFactor && isBase32TotpSecret(tok) && !tok.includes("@")) {
        acc.twoFactor = tok;
      } else {
        extraNotes.push(tok);
      }
    }
    if (extraNotes.length > 0) acc.recoveryEmail = extraNotes.join(" ");
    const finalized = finalizeAccountResult(acc, trimmed);
    if (finalized) return finalized;
  }

  // Direct `email:password` (single line, no `https://`)
  if (!/[\r\n]/.test(trimmed) && !/https?:\/\//i.test(trimmed) && !/^sk-/i.test(trimmed)) {
    const sep = trimmed.includes("----")
      ? /-{4,}/
      : trimmed.includes("\t")
        ? /\t+/
        : trimmed.includes(";")
          ? /\s*;\s*/
          : /^[^\s:]+:[^\s:]+(?::[^\s]*)*$/.test(trimmed)
            ? /:/
            : null;
    if (sep) {
      const parts = trimmed.split(sep).map(cleanSecretToken).filter(Boolean);
      if (parts.length >= 2 && !SUPPLIER_NON_VALUE_USERNAME.test(parts[0])) {
        const [u, p, ...rest] = parts;
        let twoFactor: string | undefined;
        if (rest.length && isBase32TotpSecret(rest[0]) && !rest[0].includes("@")) {
          twoFactor = rest.shift();
        }
        const finalized = finalizeAccountResult(
          {
            username: u,
            password: p,
            twoFactor,
            recoveryEmail: rest.length ? rest.join(" | ") : undefined,
          },
          trimmed
        );
        if (finalized) return finalized;
      }
    }
  }

  // 4. Fallback Non-Account Classification (Claim Link vs API/License Key vs Clean Text)
  const scrubbed = scrubSupplierBillingText(trimmed);
  const displayRaw = scrubbed || trimmed;
  const urlMatch = displayRaw.match(URL_ANYWHERE_REGEX);
  const claimUrl = urlMatch && !isUtilityPortalHomepageUrl(urlMatch[0]) ? urlMatch[0] : undefined;

  const base = {
    isAccount: false,
    claimUrl,
    raw: displayRaw,
  };
  return {
    ...base,
    deliveryMode: classifyDeliveryMode(base),
  };
}

/**
 * Formats a parsed account credential into canonical pipe-separated storage string,
 * preserving structured tails (Full Mail / Web OTP / 2FA / PIN / Profile / Token).
 */
export function formatCanonicalCredentialString(
  parsed: ParsedSecretCredential,
  originalLine?: string
): string | null {
  if (!parsed.isAccount || !parsed.username) return null;

  // Preserve exact `Full Mail: ...` tail when present so Hotmail/Canva OAuth bundles round-trip faithfully
  if (parsed.fullMailToken || parsed.mailPassword) {
    const fullMailRawMatch = originalLine?.match(
      /((?:Full\s*Mail|Mail\s*gốc|Email\s*gốc|Hotmail)\s*[:：]\s*`?[^\n\r`]+`?)/i
    );
    if (fullMailRawMatch?.[1] && parsed.password) {
      const cleanedMailTag = cleanSecretToken(
        fullMailRawMatch[1].replace(/^(?:Full\s*Mail|Mail\s*gốc|Email\s*gốc|Hotmail)\s*[:：]\s*/i, "Full Mail: ")
      );
      const parts = [parsed.username, parsed.password, cleanedMailTag];
      if (parsed.webOtpUrl) parts.push(`Web OTP: ${parsed.webOtpUrl}`);
      return parts.join("|");
    }
  }

  const cols: string[] = [parsed.username];
  if (parsed.password) cols.push(parsed.password);
  if (parsed.twoFactor) cols.push(parsed.twoFactor);
  if (parsed.mailPassword && !parsed.fullMailToken) cols.push(`Mail Pass: ${parsed.mailPassword}`);
  if (parsed.webOtpUrl) cols.push(`Web OTP: ${parsed.webOtpUrl}`);
  if (parsed.profile) cols.push(`Profile: ${parsed.profile}`);
  if (parsed.pin) cols.push(`PIN: ${parsed.pin}`);
  if (parsed.cookieOrToken) cols.push(`Token: ${parsed.cookieOrToken}`);
  if (parsed.recoveryEmail) cols.push(parsed.recoveryEmail);

  return cols.length >= 2 ? cols.join("|") : null;
}

/**
 * Parses a single raw delivery line (used by `normalizeDeliveredItemStrings` & multi-line scanners).
 */
export function parseSingleAccountLine(line: string): ParsedSecretCredential | null {
  const cleanedLine = cleanSecretToken(line).replace(/^\s*(?:\d+[\.\)]|[-*•])\s*/, "");
  if (!cleanedLine) return null;
  if (isServiceNoticeContent(cleanedLine)) return null;
  const parsed = parseSecretItem(cleanedLine);
  return parsed.isAccount ? parsed : null;
}
