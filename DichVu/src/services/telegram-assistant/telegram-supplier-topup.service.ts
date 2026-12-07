import { TelegramClient, sessions } from "telegram";
const { StringSession } = sessions;

export type LiveTopupFlowType =
  | "CANBOSO"
  | "KHOMMO"
  | "CHODAUMOI"
  | "XOAINON"
  | "NGHIENTRICK";

export interface SupplierTopupProfile {
  botUsername: string;
  flow: LiveTopupFlowType;
  label: string;
  minAmount: number;
}

export interface WebPortalTopupProfile {
  url: string;
  label: string;
}

export interface LiveTelegramTopupResult {
  success: boolean;
  mode: "PHOTO" | "PAYOS_LINK" | "TEXT_ONLY";
  botUsername: string;
  photoBuffer?: Buffer;
  captionText: string;
  paymentUrl?: string;
  error?: string;
}

const TELEGRAM_TOPUP_PROFILES: Record<string, SupplierTopupProfile> = {
  DKEY_API: { botUsername: "dkeyshop_bot", flow: "CANBOSO", label: "DKey Shop", minAmount: 10000 },
  DKEY_TELE: { botUsername: "dkeyshop_bot", flow: "CANBOSO", label: "DKey Shop", minAmount: 10000 },
  SHOPHXN_API: { botUsername: "ShopHXN_bot", flow: "CANBOSO", label: "Shop HXN", minAmount: 10000 },
  SHOPHXN_TELE: { botUsername: "ShopHXN_bot", flow: "CANBOSO", label: "Shop HXN", minAmount: 10000 },
  KHOMMO_API: { botUsername: "KhoMMO_Market_bot", flow: "KHOMMO", label: "Kho MMO", minAmount: 10000 },
  KHOMMO_TELE: { botUsername: "KhoMMO_Market_bot", flow: "KHOMMO", label: "Kho MMO", minAmount: 10000 },
  CHODAUMOI_API: { botUsername: "chodaumoi_bot", flow: "CHODAUMOI", label: "Chợ Đầu Mối", minAmount: 10000 },
  CHODAUMOI_TELE: { botUsername: "chodaumoi_bot", flow: "CHODAUMOI", label: "Chợ Đầu Mối", minAmount: 10000 },
  XOAINON_API: { botUsername: "shopxoainon_bot", flow: "XOAINON", label: "Shop Xoài Non", minAmount: 10000 },
  XOAINON_TELE: { botUsername: "shopxoainon_bot", flow: "XOAINON", label: "Shop Xoài Non", minAmount: 10000 },
  LOCKET_VN: { botUsername: "nghientrickshop_bot", flow: "NGHIENTRICK", label: "Nghiện Trick Shop", minAmount: 10000 },
  NGHIENTRICK_TELE: { botUsername: "nghientrickshop_bot", flow: "NGHIENTRICK", label: "Nghiện Trick Shop", minAmount: 10000 },
};

const WEB_PORTAL_PROFILES: Record<string, WebPortalTopupProfile> = {
  GENZSHOP: { url: "https://genzshop.vn", label: "GenzShop (genzshop.vn)" },
  HACKTIM: { url: "https://hacktim.com", label: "HackTim SMM (hacktim.com)" },
  HACKLIKE17: { url: "https://hacklike17.com", label: "Hacklike17 (hacklike17.com)" },
  CAIDAT_LOCKET: { url: "https://caidat.xyz", label: "Caidat.xyz (caidat.xyz)" },
};

export function resolveTelegramTopupProfile(
  supplierCode?: string | null,
  baseUrl?: string | null
): SupplierTopupProfile | null {
  const code = String(supplierCode || "").trim().toUpperCase();
  if (TELEGRAM_TOPUP_PROFILES[code]) {
    return TELEGRAM_TOPUP_PROFILES[code];
  }
  const lower = `${code} ${baseUrl || ""}`.toLowerCase();
  if (lower.includes("dkey")) return TELEGRAM_TOPUP_PROFILES.DKEY_API;
  if (lower.includes("hxn")) return TELEGRAM_TOPUP_PROFILES.SHOPHXN_API;
  if (lower.includes("khommo")) return TELEGRAM_TOPUP_PROFILES.KHOMMO_API;
  if (lower.includes("chodaumoi") || lower.includes("dbot")) return TELEGRAM_TOPUP_PROFILES.CHODAUMOI_API;
  if (lower.includes("xoainon")) return TELEGRAM_TOPUP_PROFILES.XOAINON_API;
  if (lower.includes("nghientrick") || lower.includes("locket_vn")) return TELEGRAM_TOPUP_PROFILES.LOCKET_VN;
  return null;
}

export function resolveWebPortalTopupProfile(
  supplierCode?: string | null,
  baseUrl?: string | null
): WebPortalTopupProfile | null {
  const code = String(supplierCode || "").trim().toUpperCase();
  if (WEB_PORTAL_PROFILES[code]) return WEB_PORTAL_PROFILES[code];
  const lower = `${code} ${baseUrl || ""}`.toLowerCase();
  if (lower.includes("genzshop")) return WEB_PORTAL_PROFILES.GENZSHOP;
  if (lower.includes("hacktim")) return WEB_PORTAL_PROFILES.HACKTIM;
  if (lower.includes("hacklike17")) return WEB_PORTAL_PROFILES.HACKLIKE17;
  if (lower.includes("caidat")) return WEB_PORTAL_PROFILES.CAIDAT_LOCKET;
  return null;
}

export function isTelegramUserbotConfigured(): boolean {
  const apiId = Number(process.env.TELEGRAM_API_ID || 0);
  const apiHash = String(process.env.TELEGRAM_API_HASH || "").trim();
  const sessionStr = String(
    process.env.TELEGRAM_USER_SESSION || process.env.TELEGRAM_SESSION_STRING || ""
  ).trim();
  return Boolean(apiId && apiHash && sessionStr);
}

// Serialize GramJS MTProto session operations so concurrent topup clicks never collide
let topupMutex: Promise<void> = Promise.resolve();

function withTopupLock<T>(fn: () => Promise<T>): Promise<T> {
  const prev = topupMutex;
  let release!: () => void;
  topupMutex = new Promise<void>((resolve) => {
    release = resolve;
  });
  return prev.then(fn).finally(() => release());
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function clickInlineButton(msg: any, matcher: string | RegExp): Promise<string | null> {
  const rows = msg?.replyMarkup?.rows;
  if (!Array.isArray(rows)) return null;
  for (const row of rows) {
    for (const btn of row.buttons || []) {
      const dataStr = btn?.data ? Buffer.from(btn.data).toString("utf8") : "";
      const matched =
        typeof matcher === "string"
          ? dataStr === matcher
          : matcher.test(dataStr) || matcher.test(String(btn?.text || ""));
      if (matched && btn?.data) {
        await msg.click({ data: btn.data });
        return dataStr;
      }
    }
  }
  return null;
}

function extractFirstButtonUrl(msg: any, pattern?: RegExp): string | undefined {
  const rows = msg?.replyMarkup?.rows;
  if (!Array.isArray(rows)) return undefined;
  for (const row of rows) {
    for (const btn of row.buttons || []) {
      if (btn?.url && (!pattern || pattern.test(btn.url))) {
        return String(btn.url);
      }
    }
  }
  return undefined;
}

function isPhotoMessage(m: any): boolean {
  const cls = String(m?.media?.className || "");
  return cls === "MessageMediaPhoto" || (cls === "MessageMediaDocument" && /image/i.test(String(m?.media?.document?.mimeType || "")));
}

async function pollBotReplies(
  client: TelegramClient,
  entity: any,
  afterId: number,
  predicate: (fresh: any[]) => boolean,
  timeoutMs: number = 9000
): Promise<any[]> {
  const deadline = Date.now() + timeoutMs;
  let latestFresh: any[] = [];
  while (Date.now() < deadline) {
    await sleep(1000);
    const msgs = await client.getMessages(entity, { limit: 8 });
    latestFresh = msgs.filter((m: any) => !m.out && m.id > afterId).reverse();
    if (predicate(latestFresh)) {
      return latestFresh;
    }
  }
  return latestFresh;
}

async function getLatestIncomingId(client: TelegramClient, entity: any): Promise<number> {
  const msgs = await client.getMessages(entity, { limit: 1 });
  return msgs[0]?.id || 0;
}

async function runFlow(
  client: TelegramClient,
  profile: SupplierTopupProfile,
  amount: number
): Promise<LiveTelegramTopupResult> {
  const ent = await client.getEntity(profile.botUsername);
  const safeAmount = Math.max(profile.minAmount, Math.round(amount / 1000) * 1000);

  // 1. KHOMMO: direct `/nap <amount>` returns text + photo message
  if (profile.flow === "KHOMMO") {
    const startId = await getLatestIncomingId(client, ent);
    await client.sendMessage(ent, { message: `/nap ${safeAmount}` });
    const fresh = await pollBotReplies(
      client,
      ent,
      startId,
      (list) => list.some(isPhotoMessage) && list.some((m) => String(m.message || "").trim().length > 10),
      10000
    );
    const photoMsg = fresh.find(isPhotoMessage);
    const textMsg = fresh.find((m) => String(m.message || "").trim().length > 0);
    const captionText = String(textMsg?.message || photoMsg?.message || "").trim();
    if (photoMsg) {
      const downloaded = await client.downloadMedia(photoMsg, {});
      if (Buffer.isBuffer(downloaded) && downloaded.length > 0) {
        return {
          success: true,
          mode: "PHOTO",
          botUsername: profile.botUsername,
          photoBuffer: downloaded,
          captionText,
        };
      }
    }
    return {
      success: Boolean(captionText),
      mode: "TEXT_ONLY",
      botUsername: profile.botUsername,
      captionText,
      error: photoMsg ? "Không tải được ảnh QR từ bot KhoMMO" : "Bot KhoMMO chưa trả ảnh QR",
    };
  }

  // 2. CANBOSO (DKEY & SHOPHXN): `/wallet` -> click `wallet::topup` -> send `<amount>` -> photo + caption
  if (profile.flow === "CANBOSO") {
    const startId = await getLatestIncomingId(client, ent);
    await client.sendMessage(ent, { message: "/wallet" });
    const step1 = await pollBotReplies(
      client,
      ent,
      startId,
      (list) => list.some((m) => m.replyMarkup?.rows),
      7000
    );
    const walletMsg = [...step1].reverse().find((m) => m.replyMarkup?.rows);
    if (!walletMsg) {
      return {
        success: false,
        mode: "TEXT_ONLY",
        botUsername: profile.botUsername,
        captionText: "",
        error: `Bot @${profile.botUsername} không phản hồi lệnh /wallet.`,
      };
    }

    const beforeClick = await getLatestIncomingId(client, ent);
    await clickInlineButton(walletMsg, "wallet::topup");
    await pollBotReplies(client, ent, beforeClick, (list) => list.length > 0, 5000);

    const beforeAmt = await getLatestIncomingId(client, ent);
    await client.sendMessage(ent, { message: String(safeAmount) });
    const fresh = await pollBotReplies(
      client,
      ent,
      beforeAmt,
      (list) => list.some(isPhotoMessage),
      10000
    );
    const photoMsg = [...fresh].reverse().find(isPhotoMessage);
    const captionText = String(
      photoMsg?.message || fresh.map((m) => m.message).filter(Boolean).join("\n")
    ).trim();
    if (photoMsg) {
      const downloaded = await client.downloadMedia(photoMsg, {});
      if (Buffer.isBuffer(downloaded) && downloaded.length > 0) {
        return {
          success: true,
          mode: "PHOTO",
          botUsername: profile.botUsername,
          photoBuffer: downloaded,
          captionText,
        };
      }
    }
    return {
      success: false,
      mode: "TEXT_ONLY",
      botUsername: profile.botUsername,
      captionText,
      error: `Bot @${profile.botUsername} không trả về ảnh QR nạp tiền.`,
    };
  }

  // 3. CHODAUMOI: send `Ví` -> click `topup_menu` -> click `topup_amt|<amount>` (or send `<amount>`)
  if (profile.flow === "CHODAUMOI") {
    const startId = await getLatestIncomingId(client, ent);
    await client.sendMessage(ent, { message: "Ví" });
    const step1 = await pollBotReplies(
      client,
      ent,
      startId,
      (list) => list.some((m) => m.replyMarkup?.rows),
      7000
    );
    const walletMsg = [...step1].reverse().find((m) => m.replyMarkup?.rows);
    if (!walletMsg) {
      return {
        success: false,
        mode: "TEXT_ONLY",
        botUsername: profile.botUsername,
        captionText: "",
        error: `Bot @${profile.botUsername} không mở được mục Ví.`,
      };
    }

    await clickInlineButton(walletMsg, "topup_menu");
    await sleep(2200);
    const updatedWalletList = await client.getMessages(ent, { limit: 3 });
    const topupMenuMsg = updatedWalletList.find((m: any) => !m.out && m.replyMarkup?.rows) || walletMsg;

    const beforeAmt = await getLatestIncomingId(client, ent);
    const clickedPreset = await clickInlineButton(topupMenuMsg, `topup_amt|${safeAmount}`);
    if (!clickedPreset) {
      await client.sendMessage(ent, { message: String(safeAmount) });
    }

    const fresh = await pollBotReplies(
      client,
      ent,
      beforeAmt,
      (list) => list.some(isPhotoMessage),
      10000
    );
    const photoMsg = [...fresh].reverse().find(isPhotoMessage);
    const captionText = String(
      photoMsg?.message || fresh.map((m) => m.message).filter(Boolean).join("\n")
    ).trim();
    if (photoMsg) {
      const downloaded = await client.downloadMedia(photoMsg, {});
      if (Buffer.isBuffer(downloaded) && downloaded.length > 0) {
        return {
          success: true,
          mode: "PHOTO",
          botUsername: profile.botUsername,
          photoBuffer: downloaded,
          captionText,
        };
      }
    }
    return {
      success: false,
      mode: "TEXT_ONLY",
      botUsername: profile.botUsername,
      captionText,
      error: `Bot @${profile.botUsername} không trả về ảnh QR nạp tiền.`,
    };
  }

  // 4. XOAINON: `/start` -> `menu:deposit` -> `deposit:method:bank` -> `deposit:amount:<amt>` or `deposit:custom` + `<amt>`
  if (profile.flow === "XOAINON") {
    const startId = await getLatestIncomingId(client, ent);
    await client.sendMessage(ent, { message: "/start" });
    const step1 = await pollBotReplies(
      client,
      ent,
      startId,
      (list) => list.some((m) => m.replyMarkup?.rows),
      7000
    );
    const homeMsg = [...step1].reverse().find((m) => m.replyMarkup?.rows);
    if (!homeMsg) {
      return {
        success: false,
        mode: "TEXT_ONLY",
        botUsername: profile.botUsername,
        captionText: "",
        error: `Bot @${profile.botUsername} không phản hồi /start.`,
      };
    }

    await clickInlineButton(homeMsg, "menu:deposit");
    await sleep(2200);
    const afterDeposit = await client.getMessages(ent, { limit: 4 });
    const methodMsg =
      afterDeposit.find(
        (m: any) => !m.out && m.replyMarkup?.rows && JSON.stringify(m.replyMarkup).includes("deposit:method:bank")
      ) || afterDeposit.find((m: any) => !m.out && m.replyMarkup?.rows);

    if (!methodMsg) {
      return {
        success: false,
        mode: "TEXT_ONLY",
        botUsername: profile.botUsername,
        captionText: "",
        error: "Không tìm thấy nút Nạp Bank VND trên @shopxoainon_bot.",
      };
    }

    await clickInlineButton(methodMsg, "deposit:method:bank");
    await sleep(2200);
    const afterBank = await client.getMessages(ent, { limit: 4 });
    const amountMsg =
      afterBank.find(
        (m: any) => !m.out && m.replyMarkup?.rows && JSON.stringify(m.replyMarkup).includes("deposit:amount:")
      ) || methodMsg;

    const beforeAmt = await getLatestIncomingId(client, ent);
    const clickedPreset = await clickInlineButton(amountMsg, `deposit:amount:${safeAmount}`);
    if (!clickedPreset) {
      await clickInlineButton(amountMsg, "deposit:custom");
      await sleep(1800);
      await client.sendMessage(ent, { message: String(safeAmount) });
    }

    const fresh = await pollBotReplies(
      client,
      ent,
      beforeAmt,
      (list) => list.some(isPhotoMessage),
      10000
    );
    const photoMsg = [...fresh].reverse().find(isPhotoMessage);
    const captionText = String(
      photoMsg?.message || fresh.map((m) => m.message).filter(Boolean).join("\n")
    ).trim();
    if (photoMsg) {
      const downloaded = await client.downloadMedia(photoMsg, {});
      if (Buffer.isBuffer(downloaded) && downloaded.length > 0) {
        return {
          success: true,
          mode: "PHOTO",
          botUsername: profile.botUsername,
          photoBuffer: downloaded,
          captionText,
        };
      }
    }
    return {
      success: false,
      mode: "TEXT_ONLY",
      botUsername: profile.botUsername,
      captionText,
      error: `Bot @${profile.botUsername} không trả về ảnh QR nạp tiền.`,
    };
  }

  // 5. NGHIENTRICK (LOCKET_VN): `/start` -> `menu_wallet` -> `wallet_deposit` -> `<amount>` -> PayOS link
  if (profile.flow === "NGHIENTRICK") {
    const startId = await getLatestIncomingId(client, ent);
    await client.sendMessage(ent, { message: "/start" });
    const step1 = await pollBotReplies(
      client,
      ent,
      startId,
      (list) => list.some((m) => m.replyMarkup?.rows),
      7000
    );
    const homeMsg = [...step1].reverse().find((m) => m.replyMarkup?.rows);
    if (!homeMsg) {
      return {
        success: false,
        mode: "TEXT_ONLY",
        botUsername: profile.botUsername,
        captionText: "",
        error: `Bot @${profile.botUsername} không phản hồi /start.`,
      };
    }

    await clickInlineButton(homeMsg, "menu_wallet");
    await sleep(2200);
    const afterWallet = await client.getMessages(ent, { limit: 4 });
    const walletMsg =
      afterWallet.find(
        (m: any) => !m.out && m.replyMarkup?.rows && JSON.stringify(m.replyMarkup).includes("wallet_deposit")
      ) || homeMsg;

    await clickInlineButton(walletMsg, "wallet_deposit");
    await sleep(2000);

    const beforeAmt = await getLatestIncomingId(client, ent);
    await client.sendMessage(ent, { message: String(safeAmount) });
    const fresh = await pollBotReplies(
      client,
      ent,
      beforeAmt,
      (list) =>
        list.some((m) => Boolean(extractFirstButtonUrl(m, /payos|http/i))) ||
        list.some(isPhotoMessage),
      10000
    );

    const payosMsg = [...fresh].reverse().find((m) => Boolean(extractFirstButtonUrl(m, /payos|http/i)));
    const payosUrl = payosMsg ? extractFirstButtonUrl(payosMsg, /payos|http/i) : undefined;
    if (payosUrl) {
      return {
        success: true,
        mode: "PAYOS_LINK",
        botUsername: profile.botUsername,
        paymentUrl: payosUrl,
        captionText: String(payosMsg?.message || "").trim(),
      };
    }

    const photoMsg = [...fresh].reverse().find(isPhotoMessage);
    if (photoMsg) {
      const downloaded = await client.downloadMedia(photoMsg, {});
      if (Buffer.isBuffer(downloaded) && downloaded.length > 0) {
        return {
          success: true,
          mode: "PHOTO",
          botUsername: profile.botUsername,
          photoBuffer: downloaded,
          captionText: String(photoMsg?.message || "").trim(),
        };
      }
    }

    return {
      success: false,
      mode: "TEXT_ONLY",
      botUsername: profile.botUsername,
      captionText: fresh.map((m) => m.message).filter(Boolean).join("\n").trim(),
      error: `Bot @${profile.botUsername} chưa trả link PayOS / ảnh QR.`,
    };
  }

  return {
    success: false,
    mode: "TEXT_ONLY",
    botUsername: profile.botUsername,
    captionText: "",
    error: "Luồng nạp Telegram chưa được hỗ trợ.",
  };
}

/**
 * Fetches a live, single-use topup QR photo (or PayOS payment link) directly from
 * the supplier's official Telegram bot via our MTProto Userbot session.
 */
export async function fetchLiveTelegramTopupQR(params: {
  supplierCode: string;
  baseUrl?: string | null;
  amount: number;
}): Promise<LiveTelegramTopupResult | null> {
  const profile = resolveTelegramTopupProfile(params.supplierCode, params.baseUrl);
  if (!profile) return null;

  if (
    process.env.NODE_ENV === "test" ||
    process.env.VITEST ||
    process.env.CI ||
    process.env.JEST_WORKER_ID !== undefined
  ) {
    return null;
  }

  if (!isTelegramUserbotConfigured()) {
    return {
      success: false,
      mode: "TEXT_ONLY",
      botUsername: profile.botUsername,
      captionText: "",
      error: "Chưa cấu hình TELEGRAM_USER_SESSION để lấy ảnh QR trực tiếp từ Telegram NCC.",
    };
  }

  return withTopupLock(async () => {
    const apiId = Number(process.env.TELEGRAM_API_ID);
    const apiHash = String(process.env.TELEGRAM_API_HASH || "").trim();
    const sessionStr = String(
      process.env.TELEGRAM_USER_SESSION || process.env.TELEGRAM_SESSION_STRING || ""
    ).trim();

    const client = new TelegramClient(new StringSession(sessionStr), apiId, apiHash, {
      connectionRetries: 3,
    });
    client.setLogLevel("none" as any);

    try {
      await Promise.race([
        client.connect(),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Kết nối Telegram MTProto quá thời gian (12s)")), 12000)
        ),
      ]);

      return await Promise.race([
        runFlow(client, profile, params.amount),
        new Promise<LiveTelegramTopupResult>((_, reject) =>
          setTimeout(() => reject(new Error(`Bot @${profile.botUsername} phản hồi quá 30s`)), 30000)
        ),
      ]);
    } catch (err: any) {
      return {
        success: false,
        mode: "TEXT_ONLY",
        botUsername: profile.botUsername,
        captionText: "",
        error: err?.message || String(err),
      };
    } finally {
      try {
        await client.disconnect();
      } catch {}
    }
  });
}
