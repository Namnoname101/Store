import { isAccountUpgradeProduct, validateUpgradeAccountsInput } from "@/lib/account-upgrade";
import { isValidEmailAddress } from "@/lib/email-validation";
import {
  isLocketDnsProduct,
  LOCKET_USERNAME_MARKER,
  normalizeLocketUsername,
} from "@/lib/locket-username";
import {
  getSmmLinkMeta,
  getSmmUnitLabel,
  isSmmServiceTitleOrSlug,
} from "@/lib/product-types";
import {
  buildSlotInviteNote,
  extractInviteEmailFromNote,
  isSlotEmailInviteProduct,
} from "@/lib/slot-invite";
import { isCodexProduct } from "@/services/codex-fulfillment.service";
import { verifyLocketUsernameLive } from "@/services/locket-verify.service";
import { ModelApiService } from "@/services/modelapi/modelapi.service";
import { stripVietnameseAccents } from "@/services/telegram-assistant/multi-supplier-catalog.service";

export type MessengerCheckoutKind =
  | "locket_dns"
  | "youtube_family"
  | "slot_email_invite"
  | "account_upgrade"
  | "smm_buff"
  | "codex_credit"
  | "instant";

export interface CheckoutProductMeta {
  id: string;
  slug: string;
  title: string;
  type?: string;
  price: number;
  categorySlug: string;
  requiresLink?: boolean;
  isCustomQuantity?: boolean;
  minQuantity?: number;
  maxQuantity?: number | null;
}

export interface PendingCheckoutData {
  targetLink?: string;
  quantity?: number;
}

export type CollectCheckoutInputResult =
  | {
      status: "ready";
      kind: MessengerCheckoutKind;
      quantity: number;
      customerEmail?: string;
      customerNote?: string;
      targetLink?: string;
      confirmedSummary?: string;
    }
  | {
      status: "need_input" | "invalid";
      kind: MessengerCheckoutKind;
      messages: string[];
      partialData?: PendingCheckoutData;
    };

function formatVnd(amount: number): string {
  return `${Math.round(amount || 0).toLocaleString("vi-VN")}đ`;
}

/**
 * Classifies any storefront product into its exact website checkout workflow
 * (100% parity with ProductPurchaseBox.tsx & BuffHubClient.tsx).
 */
export function resolveMessengerCheckoutKind(
  product: Pick<
    CheckoutProductMeta,
    "slug" | "title" | "type" | "categorySlug" | "requiresLink" | "isCustomQuantity"
  >
): MessengerCheckoutKind {
  const slugLower = (product.slug || "").toLowerCase();
  const titleLower = (product.title || "").toLowerCase();

  const isSmm = Boolean(
    product.isCustomQuantity ||
      product.requiresLink ||
      isSmmServiceTitleOrSlug({
        categorySlug: product.categorySlug,
        title: product.title,
        slug: product.slug,
      })
  );
  if (isSmm) return "smm_buff";

  if (isCodexProduct({ slug: product.slug, title: product.title, type: product.type })) {
    return "codex_credit";
  }

  const isYoutube = slugLower.includes("youtube") || titleLower.includes("youtube");
  if (isYoutube) return "youtube_family";

  const norm = stripVietnameseAccents(`${product.title} ${product.slug}`).toLowerCase();
  const isCodeOrRedeem = /\b(code|redeem|cdk|voucher)\b/.test(norm);
  const isSlotEmail =
    isSlotEmailInviteProduct({ slug: product.slug, title: product.title }) ||
    (!isCodeOrRedeem && (norm.includes("email chinh chu") || norm.includes("gmail chinh chu")));
  if (isSlotEmail) return "slot_email_invite";

  if (isLocketDnsProduct({ slug: product.slug, title: product.title })) {
    return "locket_dns";
  }

  if (isAccountUpgradeProduct({ slug: product.slug, title: product.title })) {
    return "account_upgrade";
  }

  return "instant";
}

const LOCKET_NOISE_WORDS = new Set([
  "chot",
  "mua",
  "lay",
  "dat",
  "don",
  "goi",
  "locket",
  "gold",
  "vip",
  "ios",
  "dns",
  "nam",
  "thang",
  "vinh",
  "vien",
  "qr",
  "ok",
  "oke",
  "oki",
  "da",
  "sep",
  "shop",
  "ad",
  "admin",
  "em",
  "anh",
  "chi",
  "ban",
  "nha",
  "nhe",
  "ne",
  "di",
  "luon",
  "giup",
  "voi",
  "cho",
  "1",
  "2",
  "3",
]);

/**
 * Extracts a candidate Locket username from customer chat text.
 * On initial checkout turn (`isFollowUp = false`), only extracts explicit @handle / locket.cam URL / labeled username
 * so words like "chốt gói 1" are never misread as a username.
 * On follow-up turn (`isFollowUp = true`), also accepts clean bare usernames and conversational phrasing.
 */
export function extractLocketUsernameFromChatInput(
  rawText: string,
  isFollowUp: boolean
): string | null {
  const trimmed = String(rawText || "").trim();
  if (!trimmed) return null;

  // 1. Explicit locket.cam/<username> link
  const urlMatch = trimmed.match(/locket\.cam\/@?([a-zA-Z0-9._-]{2,40})/i);
  if (urlMatch?.[1]) {
    return urlMatch[1];
  }

  // 2. Explicit @handle (not part of an email address)
  const atMatch = trimmed.match(/(?:^|\s)@([a-zA-Z0-9._-]{2,40})(?=$|\s|[,.;!?])/);
  if (atMatch?.[1] && !LOCKET_NOISE_WORDS.has(atMatch[1].toLowerCase())) {
    return atMatch[1];
  }

  // 3. Explicit labeled format: "username: dai_truong", "nick locket là dai_truong", "tên: dai_truong"
  // Require whitespace or punctuation separator after label so real usernames like "nick_nguyen" or "user123" are never truncated!
  const labeledMatch = trimmed.match(
    /(?:^|\s)(?:username|user|nick(?:\s+locket)?|acc(?:\s+locket)?|id(?:\s+locket)?|t[eê]n(?:\s+locket)?)(?:\s+c[uủ]a\s+(?:e|em|m[iì]nh|t|t[oô]i))?(?:\s+l[aà])?(?:\s*[:=\-]\s*|\s+)@?([a-zA-Z0-9._-]{2,40})(?=$|\s|[,.;!?])/i
  );
  if (labeledMatch?.[1] && !LOCKET_NOISE_WORDS.has(labeledMatch[1].toLowerCase())) {
    return labeledMatch[1];
  }

  if (!isFollowUp) return null;

  // 4. Follow-up turn: strip conversational Vietnamese wrappers & check if a clean username remains
  const stripped = trimmed
    .replace(
      /^(?:d[aạ]\s+|v[aâ]ng\s+|ok[ei]?\s+)?(?:(?:nick|acc|user|username|id|t[eê]n)(?:\s+locket)?(?:\s+c[uủ]a\s+(?:e|em|m[iì]nh|t|t[oô]i))?(?:\s+l[aà])?(?:\s*[:=\-]\s*|\s+))?/i,
      ""
    )
    .replace(
      /\s+(?:nha|nh[eé]|n[eè]|a|[aạ]|shop|ad|admin|s[eế]p|[oơ]i|[dđ][aâ]y|n[aà]y|lu[oô]n|nha\s+shop|nh[eé]\s+shop|[aạ]\s+shop|nha\s+ad)+[!?.]*$/i,
      ""
    )
    .replace(/^[:"'“”‘’(\[]+|[:"'“”‘’)\]!?,;]+$/g, "")
    .trim();

  const normalized = normalizeLocketUsername(stripped);
  if (
    normalized.valid &&
    !LOCKET_NOISE_WORDS.has(normalized.username.toLowerCase()) &&
    !/^\d+$/.test(normalized.username)
  ) {
    return normalized.username;
  }

  return null;
}

/**
 * Validates SMM target link against the exact platform domain rules used in ProductPurchaseBox & BuffHubClient.
 */
export function validateSmmTargetLinkForMessenger(
  link: string,
  productTitle: string,
  categorySlug: string
): string | null {
  const trimmed = link.trim();
  if (!trimmed) return "thiếu link cần buff r";
  const lower = trimmed.toLowerCase();
  if (!lower.startsWith("http://") && !lower.startsWith("https://")) {
    return "link phải bắt đầu bằng https:// hoặc http://";
  }
  const meta = getSmmLinkMeta(productTitle, categorySlug);
  if (meta.isTikTok && !lower.includes("tiktok.com")) {
    return "link này k phải link TikTok";
  }
  if (
    meta.isFacebook &&
    !lower.includes("facebook.com") &&
    !lower.includes("fb.watch") &&
    !lower.includes("fb.com")
  ) {
    return "link này k phải link Facebook";
  }
  if (meta.isInstagram && !lower.includes("instagram.com")) {
    return "link này k phải link Instagram";
  }
  if (meta.isTelegram && !lower.includes("t.me") && !lower.includes("telegram.me")) {
    return "link này k phải link Telegram (https://t.me/...)";
  }
  if (meta.isYoutube && !lower.includes("youtube.com") && !lower.includes("youtu.be")) {
    return "link này k phải link YouTube";
  }
  if (
    meta.isShopee &&
    !lower.includes("shopee.vn") &&
    !lower.includes("shope.ee") &&
    !lower.includes("shp.ee")
  ) {
    return "link này k phải link Shopee";
  }
  return null;
}

/**
 * Extracts a requested SMM quantity (e.g. "1000", "1.000", "500", "1k", "2.5k")
 * after stripping URLs and checkout option indexes ("gói 1", "số 2").
 */
export function extractSmmQuantityFromText(rawText: string, isFollowUp: boolean): number | null {
  const withoutUrls = String(rawText || "")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/\b\d+(?:[.,]\d+)?\s*(?:đ|vnd|dong)(?:\/\S+)?/gi, " ")
    .replace(/\b\d+(?:[.,]\d+)?\s*d\/[a-z]+\b/gi, " ")
    .replace(/\b(?:goi|g[oó]i|so|s[oố]|muc|m[uụ]c|chon|ch[oọ]n)\s*#?\d+\b/gi, " ")
    .trim();

  if (!withoutUrls) return null;

  // Match shorthand "1k", "1.5k", "2k5", "10k"
  const kMatch = withoutUrls.match(/(?:^|\s)(\d+(?:[.,]\d+)?)\s*k(?:\s*(\d))?(?=$|\s|[^\da-z])/i);
  if (kMatch) {
    const base = parseFloat(kMatch[1].replace(",", "."));
    const tail = kMatch[2] ? parseInt(kMatch[2], 10) * 100 : 0;
    const val = Math.round(base * 1000) + tail;
    if (Number.isFinite(val) && val > 0) return val;
  }

  // Match explicit integer like "1000", "1.000", "500"
  const numMatches = Array.from(withoutUrls.matchAll(/(?:^|\s)(\d{1,3}(?:[.,]\d{3})+|\d{2,7})(?=$|\s|[^\d])/g));
  if (numMatches.length > 0) {
    const rawNum = numMatches[numMatches.length - 1][1].replace(/[.,]/g, "");
    const parsed = parseInt(rawNum, 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }

  // On follow-up when user sends just a small bare number (e.g. "50") so we can return minQuantity validation feedback
  if (isFollowUp) {
    const bareSmall = withoutUrls.match(/^\s*(\d{1,6})\s*$/);
    if (bareSmall) {
      const parsed = parseInt(bareSmall[1], 10);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
  }

  return null;
}

/**
 * Full website-parity checkout input collector & live verifier for all service types in Messenger.
 */
export async function collectMessengerCheckoutInput(params: {
  product: CheckoutProductMeta;
  rawText: string;
  isFollowUp: boolean;
  partialData?: PendingCheckoutData;
}): Promise<CollectCheckoutInputResult> {
  const { product, rawText, isFollowUp, partialData } = params;
  const kind = resolveMessengerCheckoutKind(product);

  // 1. INSTANT PRODUCTS (Premade accounts / Redeem Codes / License Keys)
  if (kind === "instant") {
    return { status: "ready", kind, quantity: 1 };
  }

  // 2. LOCKET GOLD iOS DNS (Mandatory Username + Live locket.cam Profile Verification)
  if (kind === "locket_dns") {
    const candidate = extractLocketUsernameFromChatInput(rawText, isFollowUp);
    if (!candidate) {
      if (!isFollowUp) {
        return {
          status: "need_input",
          kind,
          messages: [
            `oke sếp chốt ${product.title} (${formatVnd(product.price)}) nha`,
            `gói này chỉ hỗ trợ iOS (iPhone/iPad), k cần mật khẩu đâu ạ — sếp nhắn username locket (vd @dai_truong hoặc copy link locket.cam/...) để e check đúng nick rồi lên đơn gửi mã qr nha`,
          ],
        };
      }
      return {
        status: "invalid",
        kind,
        messages: [
          `e chưa thấy username locket hợp lệ sếp ơi`,
          `sếp nhắn đúng username không dấu (vd @dai_truong hoặc dán link locket.cam/...) để e check nick rồi lên đơn nha`,
        ],
      };
    }

    const verified = await verifyLocketUsernameLive(candidate);
    if (!verified.ok) {
      if (verified.statusCode === 400) {
        return {
          status: "invalid",
          kind,
          messages: [
            `username locket chưa đúng định dạng sếp ơi (${verified.error || "chỉ gồm chữ không dấu, số, . _ -"})`,
            `sếp mở app locket xem lại đúng username rồi nhắn lại e check nha`,
          ],
        };
      }
      return {
        status: "invalid",
        kind,
        messages: [
          `máy chủ locket đang lag nhẹ nên chưa check đc nick @${candidate} sếp ơi`,
          `sếp đợi vài giây rồi nhắn lại username để e check lại nha`,
        ],
      };
    }

    if (!verified.exists || !verified.profile) {
      return {
        status: "invalid",
        kind,
        messages: [
          `e check k thấy nick locket @${verified.username || candidate} sếp ơi`,
          `sếp mở app locket xem lại đúng username (hoặc copy link locket.cam/...) rồi nhắn lại e check nha`,
        ],
      };
    }

    const uname = verified.profile.username;
    const displayLabel = verified.profile.displayName
      ? `@${uname} (${verified.profile.displayName})`
      : `@${uname}`;

    return {
      status: "ready",
      kind,
      quantity: 1,
      customerNote: `${LOCKET_USERNAME_MARKER}\n${uname}`,
      confirmedSummary: `nick locket ${displayLabel}`,
    };
  }

  // 3. YOUTUBE PREMIUM FAMILY (Mandatory Gmail - No password)
  if (kind === "youtube_family") {
    const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    const extracted = extractInviteEmailFromNote(rawText) || emailMatch?.[0];
    if (!extracted || !isValidEmailAddress(extracted)) {
      if (!isFollowUp) {
        return {
          status: "need_input",
          kind,
          messages: [
            `oke sếp chốt ${product.title} (${formatVnd(product.price)}) nha`,
            `gói này shop gửi thư mời Family qua gmail (k cần mật khẩu) — sếp nhắn địa chỉ gmail cần nâng vào đây để e lên đơn gửi mã qr luôn nha`,
          ],
        };
      }
      return {
        status: "invalid",
        kind,
        messages: [
          `gmail này chưa đúng định dạng sếp ơi`,
          `sếp nhắn đúng địa chỉ gmail (vd ten@gmail.com) để e lên đơn gửi mã qr nha`,
        ],
      };
    }

    return {
      status: "ready",
      kind,
      quantity: 1,
      customerEmail: extracted,
      customerNote: `YOUTUBE_FAMILY_INVITE\n${extracted}`,
      targetLink: extracted,
      confirmedSummary: `gmail ${extracted}`,
    };
  }

  // 4. SLOT EMAIL INVITE (Canva Pro Slot, Gemini 5TB 1Y Slot, Adobe Slot, ChatGPT Business Slot, Autodesk...)
  if (kind === "slot_email_invite") {
    const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    const extracted = extractInviteEmailFromNote(rawText) || emailMatch?.[0];
    if (!extracted || !isValidEmailAddress(extracted)) {
      if (!isFollowUp) {
        return {
          status: "need_input",
          kind,
          messages: [
            `oke sếp chốt ${product.title} (${formatVnd(product.price)}) nha`,
            `gói slot này hệ thống gửi lời mời thẳng vào mail (k cần mật khẩu) — sếp nhắn địa chỉ email/gmail cần nâng cấp vào đây để e lên đơn gửi mã qr nha`,
          ],
        };
      }
      return {
        status: "invalid",
        kind,
        messages: [
          `email này chưa đúng định dạng sếp ơi`,
          `sếp nhắn đúng địa chỉ email cần nhận lời mời slot (vd ten@gmail.com) để e lên đơn nha`,
        ],
      };
    }

    return {
      status: "ready",
      kind,
      quantity: 1,
      customerEmail: extracted,
      customerNote: buildSlotInviteNote(extracted),
      confirmedSummary: `email ${extracted}`,
    };
  }

  // 5. ACCOUNT UPGRADE (Up Pro 5TB Chính Chủ — Mandatory Gmail|MậtKhẩu|Mã2FA)
  if (kind === "account_upgrade") {
    const check = validateUpgradeAccountsInput(rawText, 1);
    if (!check.valid) {
      if (!isFollowUp) {
        return {
          status: "need_input",
          kind,
          messages: [
            `oke sếp chốt ${product.title} (${formatVnd(product.price)}) nha`,
            `gói nâng trực tiếp này bắt buộc đủ 3 phần: Gmail|MậtKhẩu|Mã2FA (mã dự phòng 8 số hoặc khóa 2FA Google) — sếp gửi 1 dòng theo mẫu để e lên đơn gửi mã qr nha`,
          ],
        };
      }
      return {
        status: "invalid",
        kind,
        messages: [
          `thông tin nâng cấp chưa hợp lệ sếp ơi: ${check.errorMessage || "thiếu Gmail|MậtKhẩu|Mã2FA"}`,
          `sếp gửi lại đúng 1 dòng dạng Gmail|MậtKhẩu|Mã2FA (dùng mã dự phòng 8 số thật trong bảo mật Google) nha`,
        ],
      };
    }

    const firstAcc = check.accounts[0];
    return {
      status: "ready",
      kind,
      quantity: 1,
      customerNote: check.formattedNote || rawText.trim(),
      confirmedSummary: `acc ${firstAcc?.user || "chính chủ"}`,
    };
  }

  // 6. SMM BUFF SERVICES (TikTok / Facebook / Instagram / Telegram / YouTube / Shopee — Link + Custom Quantity)
  if (kind === "smm_buff") {
    const linkMeta = getSmmLinkMeta(product.title, product.categorySlug);
    const unitLabel = getSmmUnitLabel(product.title);
    const effectiveMin = Math.max(1, product.minQuantity || 1);
    const minForFloor =
      product.price > 0 ? Math.max(effectiveMin, Math.ceil(1000 / product.price)) : effectiveMin;
    const needsCustomQty = Boolean(product.isCustomQuantity || effectiveMin > 1);

    const urlMatch = rawText.match(/https?:\/\/[^\s"'<>]+/i);
    const incomingUrl = urlMatch?.[0]?.replace(/[.,;!?)]+$/, "");
    const incomingQty = extractSmmQuantityFromText(rawText, isFollowUp);

    let resolvedLink = partialData?.targetLink;
    if (incomingUrl) {
      const linkErr = validateSmmTargetLinkForMessenger(
        incomingUrl,
        product.title,
        product.categorySlug
      );
      if (linkErr) {
        return {
          status: "invalid",
          kind,
          partialData: {
            targetLink: resolvedLink,
            quantity: incomingQty ?? partialData?.quantity,
          },
          messages: [
            `${linkErr} sếp ơi`,
            `sếp dán lại đúng ${linkMeta.label.toLowerCase()} (vd ${linkMeta.placeholder}, nhớ bật công khai) nha`,
          ],
        };
      }
      resolvedLink = incomingUrl;
    }

    let resolvedQty: number | undefined = needsCustomQty
      ? incomingQty ?? partialData?.quantity
      : 1;

    if (needsCustomQty && resolvedQty !== undefined) {
      if (resolvedQty < minForFloor) {
        return {
          status: "invalid",
          kind,
          partialData: { targetLink: resolvedLink },
          messages: [
            `số lượng tối thiểu gói này là ${minForFloor.toLocaleString("vi-VN")} ${unitLabel} (tổng đơn từ 1.000đ) sếp ơi`,
            `sếp nhắn lại số lượng từ ${minForFloor.toLocaleString("vi-VN")} trở lên${resolvedLink ? "" : " kèm link"} giúp e nha`,
          ],
        };
      }
      if (product.maxQuantity && resolvedQty > product.maxQuantity) {
        return {
          status: "invalid",
          kind,
          partialData: { targetLink: resolvedLink },
          messages: [
            `gói này tối đa ${product.maxQuantity.toLocaleString("vi-VN")} ${unitLabel} / đơn sếp ơi`,
            `sếp giảm số lượng xuống dưới ${product.maxQuantity.toLocaleString("vi-VN")} giúp e nha`,
          ],
        };
      }
    }

    if (!resolvedLink && needsCustomQty && resolvedQty === undefined) {
      const suggestedQty = Math.max(minForFloor, effectiveMin >= 500 ? 1000 : 500);
      return {
        status: isFollowUp ? "invalid" : "need_input",
        kind,
        messages: [
          isFollowUp
            ? `e chưa thấy link vs số lượng cần buff sếp ơi`
            : `oke sếp chốt ${product.title} (${formatVnd(product.price)}/${unitLabel}, tối thiểu ${minForFloor.toLocaleString("vi-VN")} ${unitLabel}) nha`,
          `sếp gửi e ${linkMeta.label.toLowerCase()} (nhớ bật công khai) + số lượng muốn buff (vd: ${linkMeta.placeholder} ${suggestedQty}) để e tính tiền vs gửi mã qr nha`,
        ],
      };
    }

    if (!resolvedLink) {
      return {
        status: isFollowUp && !incomingQty ? "invalid" : "need_input",
        kind,
        partialData: { quantity: resolvedQty },
        messages: [
          needsCustomQty && resolvedQty
            ? `oke sếp e note ${resolvedQty.toLocaleString("vi-VN")} ${unitLabel} (${formatVnd(product.price * resolvedQty)}) rồi nha`
            : isFollowUp
            ? `e chưa thấy link hợp lệ sếp ơi`
            : `oke sếp chốt ${product.title} (${formatVnd(product.price)}) nha`,
          `sếp dán ${linkMeta.label.toLowerCase()} (vd ${linkMeta.placeholder}, nhớ bật công khai) vào đây để e lên đơn gửi mã qr nha`,
        ],
      };
    }

    if (needsCustomQty && resolvedQty === undefined) {
      return {
        status: "need_input",
        kind,
        partialData: { targetLink: resolvedLink },
        messages: [
          `e nhận link rồi nha sếp`,
          `sếp muốn buff bao nhiêu ${unitLabel} á (tối thiểu ${minForFloor.toLocaleString("vi-VN")} ${unitLabel}, giá ${formatVnd(product.price)}/${unitLabel}) nhắn số vào đây e lên mã qr luôn nha`,
        ],
      };
    }

    const finalQty = resolvedQty || 1;
    return {
      status: "ready",
      kind,
      quantity: finalQty,
      targetLink: resolvedLink,
      customerNote: resolvedLink,
      confirmedSummary: needsCustomQty
        ? `${finalQty.toLocaleString("vi-VN")} ${unitLabel} cho link ${resolvedLink}`
        : `link ${resolvedLink}`,
    };
  }

  // 7. CODEX API CREDIT (Create New Key OR Top-up Existing sk-... Key with live verify)
  if (kind === "codex_credit") {
    const keyMatch = rawText.match(/sk-[a-zA-Z0-9_\-]{10,}/);
    if (keyMatch?.[0]) {
      const candidateKey = keyMatch[0].trim();
      const verifyRes = await ModelApiService.verifyCustomerKey(candidateKey);
      if (!verifyRes.valid) {
        return {
          status: "invalid",
          kind,
          messages: [
            `api key này k hợp lệ hoặc bị vô hiệu hóa r sếp ơi (${verifyRes.error || "k tìm thấy trên hệ thống"})`,
            `sếp check lại đúng mã sk-... hoặc nhắn 'tạo mới' để hệ thống cấp key mới luôn nha`,
          ],
        };
      }
      return {
        status: "ready",
        kind,
        quantity: 1,
        customerNote: candidateKey,
        targetLink: candidateKey,
        confirmedSummary: `nạp vào key ${verifyRes.name || candidateKey.slice(0, 12) + "..."}`,
      };
    }

    const norm = stripVietnameseAccents(rawText).toLowerCase().trim();
    const wantsNewKey = /\b(tao moi|key moi|cap moi|cap key moi|tao key|new key|moi|new)\b/.test(
      norm
    );
    if (wantsNewKey) {
      // Optional custom name after "tạo mới <name>"
      const customNameMatch = rawText.match(
        /(?:t[aạ]o\s+m[oớ]i|key\s+m[oớ]i|c[aấ]p\s+m[oớ]i|new\s+key)\s*[:=\-]?\s*([a-zA-Z0-9._-]{2,40})/i
      );
      const customName = customNameMatch?.[1]?.trim();
      const note = customName ? `CREATE_NEW_KEY:${customName}` : "CREATE_NEW_KEY";
      return {
        status: "ready",
        kind,
        quantity: 1,
        customerNote: note,
        confirmedSummary: customName ? `tạo key Codex mới (${customName})` : "tạo API Key Codex mới",
      };
    }

    if (!isFollowUp) {
      return {
        status: "need_input",
        kind,
        messages: [
          `oke sếp chốt ${product.title} (${formatVnd(product.price)}) nha`,
          `sếp muốn cấp key mới hay nạp vào key sk-... đang dùng á — nhắn 'tạo mới' hoặc dán mã sk-... vào đây để e lên đơn gửi mã qr nha`,
        ],
      };
    }

    return {
      status: "invalid",
      kind,
      messages: [
        `e chưa rõ sếp muốn tạo key mới hay nạp key cũ á`,
        `sếp nhắn 'tạo mới' (hệ thống tự cấp key mới) hoặc dán mã sk-... đang dùng để e nạp thêm quota nha`,
      ],
    };
  }

  return { status: "ready", kind: "instant", quantity: 1 };
}
