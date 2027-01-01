import { prisma, FulfillmentType, ItemStatus, MarkupType, OrderStatus, UpstreamStatus } from "@/lib/prisma";
import { importKeysForProduct } from "@/services/bulk-import.service";
import { normalizeDeliveredItemStrings } from "@/services/suppliers/secret-parser";
import { syncAllActiveSuppliers } from "@/services/pricing.service";
import { retryUpstreamFulfillment } from "@/services/upstream-fulfillment.service";
import { getProductCommissionRate } from "@/services/affiliate.service";
import { sendAdminNotification } from "./notification-dispatcher";
import { sendSupplierTopupQR } from "./vietqr-helper";
import {
  pushMessagesToMessenger,
  pushMessengerOrderAutoDelivery,
} from "@/services/facebook-messenger/fb-auto-deliver.service";
import {
  configureFbMessengerProfile,
  sendFbTextMessage,
  subscribeFbWebhookFields,
  verifyFbPageAccessToken,
} from "@/services/facebook-messenger/fb-messenger-client";
import {
  addOwnerStyleSample,
  clearOwnerStyleSamples,
  FbPersonaStyle,
  getEffectiveFbConfig,
  getCustomerSession,
  getFbMessengerStats,
  pauseAiForCustomer,
  resumeAiForCustomer,
  saveStoredFbConfig,
} from "@/services/facebook-messenger/fb-messenger-state.service";
import {
  FB_PRIMARY_GEMINI_MODEL,
  getPersonaDisplayLabel,
} from "@/services/facebook-messenger/fb-sales-ai.service";
import {
  dismissSupplierSkus,
  getVietnamDateKey,
  getVietnamHour,
  markDailyDigestSent,
  readAutoPilotState,
} from "@/services/autopilot-state.service";
import {
  createProductDraft,
  deleteProductDraft,
  discoverNewSupplierProducts,
  getProductDraft,
  inspectSupplierItem,
  ProductDraftPayload,
  publishProductDraft,
  sanitizeWhiteLabelText,
  searchMultiSupplierCatalog,
  stripVietnameseAccents,
  updateProductDraft,
} from "./multi-supplier-catalog.service";
import {
  adjustUserBalanceAction,
  codexStatusAction,
  configureProductAdvancedAction,
  createCouponAction,
  deleteProductAction,
  listAffiliatesAction,
  listCouponsAction,
  listReconciliationsAction,
  listWithdrawalsAction,
  locketAutoControlAction,
  locketAutoStatusAction,
  manageCouponAction,
  manageSupplierAction,
  manualConfirmOrderAction,
  refundOrderToWalletAction,
  resolveReconciliationAction,
  resolveWithdrawalAction,
  retryCodexOrderAction,
  searchUsersAction,
} from "./assistant-admin-ops.service";

const STORE_BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://daitruongstore.fly.dev";

function escapeHtml(str: unknown): string {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatVnd(n: number): string {
  return `${Math.round(n).toLocaleString("vi-VN")}đ`;
}

export function formatDraftPreviewCard(draft: ProductDraftPayload): {
  text: string;
  keyboard: { inline_keyboard: Array<Array<{ text: string; callback_data: string }>> };
} {
  const a = draft.analysis;
  const discountPct =
    draft.originalPrice > draft.price
      ? Math.round(((draft.originalPrice - draft.price) / draft.originalPrice) * 100)
      : 0;

  const warningBlock =
    a.warnings.length > 0
      ? `\n\n⚠️ <b>Cảnh báo biên lãi / CTV:</b>\n${a.warnings.map((w) => `• ${escapeHtml(w)}`).join("\n")}`
      : `\n✅ <i>Biên lãi (${a.grossMarginPct}%) &amp; CTV (${a.ctvRatePct}% = ${a.ctvCommissionVnd.toLocaleString("vi-VN")}đ, Lãi ròng = ${a.shopNetProfitVnd.toLocaleString("vi-VN")}đ) đạt chuẩn an toàn.</i>`;

  const actionHeader = draft.existingProductId
    ? `♻️ <b>PREVIEW CẬP NHẬT SẢN PHẨM ĐÃ CÓ</b>`
    : `🆕 <b>PREVIEW THÊM SẢN PHẨM / KÊNH MỚI</b>`;

  const sourceLine =
    draft.mode === "SUPPLIER"
      ? `🏢 Nguồn: <b>${escapeHtml(draft.supplierName)}</b> (<code>${escapeHtml(draft.supplierCode)}</code> #<code>${escapeHtml(draft.supplierProductCode)}</code>)`
      : `📦 Nguồn: <b>Kho nội bộ tự tạo (Local Stock)</b>`;

  const stockLine =
    draft.mode === "SUPPLIER"
      ? draft.isSmm
        ? `Min <b>${draft.minQuantity.toLocaleString("vi-VN")}</b> · Max <b>${(draft.maxQuantity || 100000).toLocaleString("vi-VN")}</b>`
        : `Tồn nguồn: <b>${draft.inStock}</b>`
      : `Kho local: <i>nạp key sau khi tạo</i>`;

  const notesWarningBlock =
    Array.isArray(draft.specialWarnings) && draft.specialWarnings.length > 0
      ? `\n\n🛡️ <b>Lưu ý đặc biệt từ nguồn NCC:</b>\n${draft.specialWarnings.map((w) => `• ${escapeHtml(w)}`).join("\n")}`
      : "";

  const text =
    `${actionHeader} (Mã nháp: <code>${draft.draftId}</code>)\n\n` +
    `📌 <b>Tên hiển thị (White-label):</b>\n${escapeHtml(draft.title)}\n` +
    `🔗 Slug: <code>${escapeHtml(draft.slug)}</code>\n` +
    `📂 Danh mục: <b>${escapeHtml(draft.categoryName)}</b> (${escapeHtml(draft.productType)})\n` +
    `${sourceLine}\n` +
    (draft.rawSupplierName
      ? `🏷️ Tên gốc NCC: <i>${escapeHtml(draft.rawSupplierName.slice(0, 110))}</i>\n`
      : "") +
    `💰 Giá nhập: <b>${formatVnd(a.supplierCost)}</b> | Giá bán: <b>${formatVnd(draft.price)}</b>` +
    (discountPct > 0 ? ` <i>(gạch ${formatVnd(draft.originalPrice)}, -${discountPct}%)</i>` : "") +
    `\n📈 Lãi gộp: <b>+${formatVnd(a.markupValue)}</b> (${a.grossMarginPct}%) | ${stockLine}\n\n` +
    `📝 <b>Mô tả sẽ đăng:</b>\n<i>${escapeHtml(draft.description)}</i>` +
    notesWarningBlock +
    warningBlock;

  return {
    text,
    keyboard: {
      inline_keyboard: [
        [{ text: "✅ Xác nhận lên Web", callback_data: `draft_publish:${draft.draftId}` }],
        [
          { text: "💰 Đổi giá", callback_data: `draft_edit_price:${draft.draftId}` },
          { text: "✏️ Đổi tên", callback_data: `draft_edit_title:${draft.draftId}` },
        ],
        [
          { text: "❌ Hủy bỏ", callback_data: `draft_cancel:${draft.draftId}` },
          { text: "🔙 Về Menu", callback_data: "cmd:main_menu" },
        ],
      ],
    },
  };
}

async function findProductFlexible(slugOrTitleOrId: string) {
  const q = (slugOrTitleOrId || "").trim();
  if (!q) return null;

  const direct = await prisma.product.findFirst({
    where: {
      OR: [{ id: q }, { slug: q.toLowerCase() }],
    },
    include: { category: true, supplierMapping: { include: { supplier: true } } },
  });
  if (direct) return direct;

  const contains = await prisma.product.findFirst({
    where: {
      title: { contains: q },
    },
    include: { category: true, supplierMapping: { include: { supplier: true } } },
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
  });
  if (contains) return contains;

  // Accent-insensitive fallback across active + recent products
  const all = await prisma.product.findMany({
    include: { category: true, supplierMapping: { include: { supplier: true } } },
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
    take: 200,
  });
  const tokens = stripVietnameseAccents(q).toLowerCase().split(/\s+/).filter(Boolean);
  return (
    all.find((p) => {
      const hay = stripVietnameseAccents(`${p.title} ${p.slug}`).toLowerCase();
      return tokens.every((t) => hay.includes(t));
    }) || null
  );
}

export async function searchCatalogAction(params: {
  query?: string;
  supplier_query?: string;
  limit?: number;
  only_in_stock?: boolean;
}) {
  const res = await searchMultiSupplierCatalog({
    query: params.query,
    supplierQuery: params.supplier_query,
    limit: params.limit || 10,
    onlyInStock: params.only_in_stock,
  });

  if (res.items.length === 0) {
    const errText =
      res.supplierErrors.length > 0
        ? `\n⚠️ Lỗi nguồn: ${res.supplierErrors.map((e) => `${e.code} (${e.error})`).join("; ")}`
        : "";
    return {
      success: true,
      items: [],
      text:
        `🔍 Không tìm thấy sản phẩm/kênh phù hợp với "${escapeHtml(params.query || "")}"` +
        (params.supplier_query ? ` trên nguồn <b>${escapeHtml(params.supplier_query)}</b>` : "") +
        `.${errText}`,
      keyboard: {
        inline_keyboard: [[{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }]],
      },
    };
  }

  const lines = res.items.map((item, idx) => {
    const stockBadge = item.isSmm
      ? `Min ${item.minQuantity ?? 10} - Max ${(item.maxQuantity ?? 100000).toLocaleString("vi-VN")}`
      : item.inStock > 0
      ? `Tồn: ${item.inStock}`
      : "Hết hàng";
    const mappedTag = item.alreadyOnWeb
      ? ` • 🟢 Đã có trên web (${formatVnd(item.alreadyOnWeb.price)})`
      : "";
    return (
      `<b>${idx + 1}. [${escapeHtml(item.supplierCode)} #<code>${escapeHtml(item.supplierProductCode)}</code>]</b> ` +
      `Giá nhập: <b>${formatVnd(item.costVnd)}</b> (${stockBadge})${mappedTag}\n` +
      `   ${escapeHtml(item.rawName.slice(0, 95))}`
    );
  });

  const actionButtons = res.items.slice(0, 6).map((item) => [
    {
      text: `➕ Preview ${item.supplierCode} #${item.supplierProductCode} (${formatVnd(item.costVnd)})`,
      callback_data: `quick_add:${item.supplierCode}:${item.supplierProductCode}`,
    },
  ]);
  actionButtons.push([{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }]);

  const errNote =
    res.supplierErrors.length > 0
      ? `\n<i>⚠️ Nguồn tạm lỗi: ${res.supplierErrors.map((e) => escapeHtml(e.code)).join(", ")}</i>`
      : "";

  return {
    success: true,
    items: res.items,
    text:
      `🔍 <b>KẾT QUẢ TÌM KIẾM ĐA NGUỒN (${res.items.length}):</b>\n<i>(Sắp xếp theo còn hàng &amp; giá nhập thấp nhất)</i>\n\n` +
      lines.join("\n\n") +
      `${errNote}\n\n👉 <i>Bấm nút bên dưới để xem Preview &amp; Đăng lên Web!</i>`,
    keyboard: { inline_keyboard: actionButtons },
  };
}

export async function discoverNewProductsAction(params: {
  query?: string;
  supplier_query?: string;
  include_smm?: boolean;
  include_raw_mmo?: boolean;
  include_variants?: boolean;
  page?: number;
  page_size?: number;
  auto_publish?: boolean;
  batch_limit?: number;
}) {
  const res = await discoverNewSupplierProducts({
    query: params.query,
    supplierQuery: params.supplier_query,
    includeSmm: Boolean(params.include_smm),
    includeRawMmo: Boolean(params.include_raw_mmo),
    includeVariantsOfExisting: Boolean(params.include_variants),
    page: params.page || 1,
    pageSize: params.page_size || 6,
    autoPublish: Boolean(params.auto_publish),
    batchLimit: params.batch_limit || 6,
  });

  const supTag = (params.supplier_query || "ALL").trim().slice(0, 16) || "ALL";

  if (params.auto_publish) {
    if (res.publishedProducts.length === 0) {
      return {
        success: true,
        publishedCount: 0,
        text:
          `ℹ️ <b>KHÔNG CÒN SẢN PHẨM MỚI NÀO CHƯA CÓ TRÊN WEB</b>` +
          (params.supplier_query ? ` (nguồn <b>${escapeHtml(params.supplier_query)}</b>)` : "") +
          `.\nĐã quét qua: <code>${escapeHtml(res.scannedSuppliers.join(", ") || "Không có")}</code>.`,
        keyboard: {
          inline_keyboard: [[{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }]],
        },
      };
    }

    const remainingCount = Math.max(0, res.totalCandidates - res.publishedProducts.length);
    const pubLines = res.publishedProducts.map((p, idx) => {
      const profit = p.price - p.costVnd;
      return (
        `<b>${idx + 1}. ${escapeHtml(p.title)}</b>\n` +
        `   ↳ Nguồn: <code>${escapeHtml(p.supplierCode)}</code> #<code>${escapeHtml(p.supplierProductCode)}</code> | Kho: <b>${p.inStock}</b>\n` +
        `   ↳ Vốn: <b>${formatVnd(p.costVnd)}</b> ➜ Bán: <b>${formatVnd(p.price)}</b> (Lãi +${formatVnd(profit)})`
      );
    });

    const kb: Array<Array<{ text: string; callback_data: string }>> = [];
    if (remainingCount > 0) {
      kb.push([
        {
          text: `⚡ Tự thêm tiếp đợt sau (còn ${remainingCount} món)`,
          callback_data: `bulk_new:1:${supTag}`,
        },
      ]);
      kb.push([
        {
          text: `🔍 Xem danh sách ${remainingCount} món còn lại`,
          callback_data: `new_p:1:${supTag}`,
        },
      ]);
    }
    kb.push([{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }]);

    return {
      success: true,
      publishedCount: res.publishedProducts.length,
      publishedProducts: res.publishedProducts,
      remainingCount,
      text:
        `🎉 <b>ĐÃ QUÉT API &amp; TỰ ĐỘNG THÊM ${res.publishedProducts.length} SẢN PHẨM MỚI LÊN WEB!</b>\n` +
        `<i>(Đã tự chuẩn hóa tên White-Label, khóa giá Charm Pricing chuẩn CTV &amp; bật Auto-Sync tồn kho)</i>\n\n` +
        pubLines.join("\n\n") +
        (remainingCount > 0
          ? `\n\n📌 <i>Vẫn còn <b>${remainingCount}</b> mặt hàng mới khác từ các NCC. Bấm nút bên dưới để thêm tiếp hoặc xem chọn lẻ!</i>`
          : `\n\n✅ <i>Đã lên kệ toàn bộ hàng mới khả dụng từ các NCC!</i>`),
      keyboard: { inline_keyboard: kb },
    };
  }

  if (res.totalCandidates === 0) {
    return {
      success: true,
      totalCandidates: 0,
      text:
        `✅ <b>ĐÃ QUÉT ${res.scannedSuppliers.length} NGUỒN API (${escapeHtml(res.scannedSuppliers.join(", "))}):</b>\n\n` +
        `Hiện chưa phát hiện mặt hàng bán lẻ mới nào còn kho mà chưa có trên web.` +
        `\n<i>(Mẹo: Nếu muốn quét cả mail/proxy/clone nguyên liệu trên KhoMMO, hãy nhắn "quét hàng mới mail proxy").</i>`,
      keyboard: {
        inline_keyboard: [[{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }]],
      },
    };
  }

  const lines = res.pageItems.map((cand, idx) => {
    const rank = (res.page - 1) * (params.page_size || 6) + idx + 1;
    const profit = cand.suggestedRetailPrice - cand.entry.costVnd;
    return (
      `<b>${rank}. [${escapeHtml(cand.entry.supplierCode)} #<code>${escapeHtml(cand.entry.supplierProductCode)}</code>]</b>\n` +
      `   🆕 <b>${escapeHtml(cand.cleanTitle.slice(0, 75))}</b>\n` +
      `   ↳ Vốn: <b>${formatVnd(cand.entry.costVnd)}</b> ➜ Đề xuất: <b>${formatVnd(cand.suggestedRetailPrice)}</b> (+${formatVnd(profit)}) | Kho: <b>${cand.entry.inStock}</b>`
    );
  });

  const kbRows: Array<Array<{ text: string; callback_data: string }>> = [];
  kbRows.push([
    {
      text: `⚡ Tự thêm ngay cả ${res.pageItems.length} món trang này`,
      callback_data: `bulk_new:${res.page}:${supTag}`,
    },
  ]);

  for (let i = 0; i < res.pageItems.length; i++) {
    const cand = res.pageItems[i];
    const cbAdd = `quick_add:${cand.entry.supplierCode}:${cand.entry.supplierProductCode}`;
    const cbDismiss = `dismiss_new:${cand.entry.supplierCode}:${cand.entry.supplierProductCode}`;
    if (Buffer.byteLength(cbAdd, "utf8") <= 64) {
      const shortName = cand.cleanTitle.slice(0, 20);
      const row: Array<{ text: string; callback_data: string }> = [
        {
          text: `✅ Đăng: ${shortName} (${formatVnd(cand.suggestedRetailPrice)})`,
          callback_data: cbAdd,
        },
      ];
      if (Buffer.byteLength(cbDismiss, "utf8") <= 64) {
        row.push({
          text: `❌ Bỏ qua`,
          callback_data: cbDismiss,
        });
      }
      kbRows.push(row);
    }
  }

  if (res.totalPages > 1) {
    const navRow: Array<{ text: string; callback_data: string }> = [];
    if (res.page > 1) {
      navRow.push({ text: "⬅️ Trước", callback_data: `new_p:${res.page - 1}:${supTag}` });
    }
    navRow.push({ text: `📄 ${res.page}/${res.totalPages}`, callback_data: `new_p:${res.page}:${supTag}` });
    if (res.page < res.totalPages) {
      navRow.push({ text: "Sau ➡️", callback_data: `new_p:${res.page + 1}:${supTag}` });
    }
    kbRows.push(navRow);
  }
  kbRows.push([{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }]);

  return {
    success: true,
    totalCandidates: res.totalCandidates,
    page: res.page,
    totalPages: res.totalPages,
    candidates: res.pageItems,
    text:
      `🆕 <b>PHÁT HIỆN ${res.totalCandidates} SẢN PHẨM MỚI TỪ CÁC NGUỒN API</b> (Trang ${res.page}/${res.totalPages})\n` +
      `<i>Đã quét: ${escapeHtml(res.scannedSuppliers.join(", "))} · Tự lọc trùng &amp; chọn nguồn vốn rẻ nhất</i>\n\n` +
      lines.join("\n\n") +
      `\n\n👉 <i>Bấm <b>"✅ Đăng"</b> để duyệt đăng 1 chạm, <b>"❌ Bỏ qua"</b> để ẩn vĩnh viễn gợi ý đó, hoặc <b>"⚡ Tự thêm ngay..."</b>!</i>`,
    keyboard: { inline_keyboard: kbRows },
  };
}

export async function dismissNewProductAction(params: {
  supplier_code: string;
  supplier_product_code: string;
  page?: number;
  supplier_query?: string;
}) {
  const supCode = String(params.supplier_code || "").trim();
  const prodCode = String(params.supplier_product_code || "").trim();
  if (!supCode || !prodCode) {
    throw new Error("Thiếu mã nhà cung cấp hoặc mã sản phẩm cần bỏ qua.");
  }
  dismissSupplierSkus([{ supplierCode: supCode, supplierProductCode: prodCode }]);
  const refreshed = await discoverNewProductsAction({
    page: params.page || 1,
    supplier_query: params.supplier_query || undefined,
    auto_publish: false,
  });
  return {
    ...refreshed,
    text: `🗑️ <i>Đã bỏ qua <code>${escapeHtml(supCode)}#${escapeHtml(prodCode)}</code> (sẽ không gợi ý lại).</i>\n\n${refreshed.text}`,
  };
}

export async function runDailyNewProductDigestAction(params: {
  force?: boolean;
  minHourVn?: number;
} = {}): Promise<{
  sent: boolean;
  reason?: string;
  dateKey: string;
  totalCandidates: number;
  shownCount: number;
}> {
  const dateKey = getVietnamDateKey();
  const vnHour = getVietnamHour();
  const minHour = params.minHourVn ?? 8;
  const state = readAutoPilotState();

  if (!params.force) {
    if (vnHour < minHour) {
      return {
        sent: false,
        reason: `Chưa tới khung giờ gửi (${vnHour}h < ${minHour}h VN)`,
        dateKey,
        totalCandidates: 0,
        shownCount: 0,
      };
    }
    if (state.lastDigestDate === dateKey) {
      return {
        sent: false,
        reason: `Đã gửi bản tin ngày ${dateKey}`,
        dateKey,
        totalCandidates: 0,
        shownCount: 0,
      };
    }
  }

  const res = await discoverNewSupplierProducts({
    includeSmm: false,
    includeRawMmo: false,
    includeVariantsOfExisting: false,
    safeDigestOnly: true,
    page: 1,
    pageSize: 5,
    autoPublish: false,
  });

  // Mark today's digest checked even if 0 candidates so we don't re-scan every 15 mins all day
  markDailyDigestSent(dateKey);

  if (res.totalCandidates === 0 || res.pageItems.length === 0) {
    return {
      sent: false,
      reason: "Không có sản phẩm mới an toàn nào chưa đăng trên web",
      dateKey,
      totalCandidates: 0,
      shownCount: 0,
    };
  }

  const lines = res.pageItems.map((cand, idx) => {
    const profit = cand.suggestedRetailPrice - cand.entry.costVnd;
    return (
      `<b>${idx + 1}. [${escapeHtml(cand.entry.supplierCode)} #<code>${escapeHtml(cand.entry.supplierProductCode)}</code>]</b>\n` +
      `   🆕 <b>${escapeHtml(cand.cleanTitle.slice(0, 75))}</b>\n` +
      `   ↳ Vốn: <b>${formatVnd(cand.entry.costVnd)}</b> ➜ Gợi ý bán: <b>${formatVnd(cand.suggestedRetailPrice)}</b> (+${formatVnd(profit)}) | Kho: <b>${cand.entry.inStock}</b>`
    );
  });

  const kbRows: Array<Array<{ text: string; callback_data: string }>> = [];
  for (const cand of res.pageItems) {
    const cbAdd = `quick_add:${cand.entry.supplierCode}:${cand.entry.supplierProductCode}`;
    const cbDismiss = `dismiss_new:${cand.entry.supplierCode}:${cand.entry.supplierProductCode}`;
    if (Buffer.byteLength(cbAdd, "utf8") <= 64) {
      const row: Array<{ text: string; callback_data: string }> = [
        {
          text: `✅ Đăng: ${cand.cleanTitle.slice(0, 20)} (${formatVnd(cand.suggestedRetailPrice)})`,
          callback_data: cbAdd,
        },
      ];
      if (Buffer.byteLength(cbDismiss, "utf8") <= 64) {
        row.push({ text: "❌ Bỏ qua", callback_data: cbDismiss });
      }
      kbRows.push(row);
    }
  }
  kbRows.push([
    { text: `🔍 Xem toàn bộ (${res.totalCandidates} món)`, callback_data: "cmd:discover_new" },
    { text: "⚡ Sync toàn bộ NCC", callback_data: "cmd:sync" },
  ]);

  const msg =
    `🌅 <b>BẢN TIN HÀNG MỚI NCC HẰNG NGÀY (${escapeHtml(dateKey)})</b>\n` +
    `<i>Auto-Pilot đã quét ${escapeHtml(res.scannedSuppliers.join(", "))} · tự lọc bỏ hàng rác/KBH rủi ro/SMM 1đ.</i>\n\n` +
    lines.join("\n\n") +
    `\n\n👉 <i>Bấm <b>"✅ Đăng"</b> để xem nháp &amp; đăng 1 chạm lên web, hoặc <b>"❌ Bỏ qua"</b> để không gợi ý lại!</i>`;

  const sent = await sendAdminNotification(msg, { inline_keyboard: kbRows });

  return {
    sent,
    dateKey,
    totalCandidates: res.totalCandidates,
    shownCount: res.pageItems.length,
  };
}

export async function previewAddProductAction(params: {
  supplier_query?: string;
  supplier_product_code?: string;
  custom_price?: number;
  custom_original_price?: number;
  custom_title?: string;
  custom_slug?: string;
  custom_description?: string;
  min_quantity?: number;
  max_quantity?: number;
  category_slug?: string;
  product_type?: string;
  cost_vnd?: number;
  auto_publish?: boolean;
}) {
  const draft = await createProductDraft({
    supplierQuery: params.supplier_query,
    supplierProductCode: params.supplier_product_code,
    customPrice: params.custom_price,
    customOriginalPrice: params.custom_original_price,
    customTitle: params.custom_title,
    customSlug: params.custom_slug,
    customDescription: params.custom_description,
    minQuantity: params.min_quantity,
    maxQuantity: params.max_quantity,
    categorySlug: params.category_slug,
    productType: params.product_type,
    costVnd: params.cost_vnd,
  });

  if (params.auto_publish && draft.analysis.warnings.length === 0) {
    const published = await publishProductDraft(draft.draftId);
    const card = formatPublishedCard(published, draft);
    return { success: true, published: true, draft, ...card };
  }

  const card = formatDraftPreviewCard(draft);
  return {
    success: true,
    published: false,
    draft,
    text: card.text,
    keyboard: card.keyboard,
  };
}

function formatPublishedCard(
  published: { product: any; mapping: any | null; isUpdate: boolean },
  draft: ProductDraftPayload
) {
  const p = published.product;
  const link = `${STORE_BASE_URL}/products/${p.slug}`;
  return {
    text:
      `✅ <b>${published.isUpdate ? "ĐÃ CẬP NHẬT LÊN WEB" : "ĐÃ ĐĂNG SẢN PHẨM LÊN WEB"}!</b>\n\n` +
      `📦 <b>${escapeHtml(p.title)}</b>\n` +
      `💰 Giá bán: <b>${formatVnd(p.price)}</b> (Vốn: ${formatVnd(draft.analysis.supplierCost)} · Lãi ròng CTV: +${formatVnd(draft.analysis.shopNetProfitVnd)})\n` +
      (published.mapping
        ? `🔗 Nguồn: <code>${escapeHtml(draft.supplierCode)}</code> #<code>${escapeHtml(published.mapping.supplierProductCode)}</code>\n`
        : `📦 Nguồn: Kho Local (nạp key bằng lệnh thêm kho)\n`) +
      `🌐 Link: ${link}`,
    keyboard: {
      inline_keyboard: [[{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }]],
    },
  };
}

export async function editDraftAction(params: {
  draft_id: string;
  price?: number;
  original_price?: number;
  title?: string;
  description?: string;
  min_quantity?: number;
  max_quantity?: number;
}) {
  const draft = await updateProductDraft(params.draft_id, {
    price: params.price,
    originalPrice: params.original_price,
    title: params.title,
    description: params.description,
    minQuantity: params.min_quantity,
    maxQuantity: params.max_quantity,
  });
  const card = formatDraftPreviewCard(draft);
  return { success: true, draft, text: card.text, keyboard: card.keyboard };
}

export async function publishDraftAction(draftId: string) {
  const draft = await getProductDraft(draftId);
  if (!draft) {
    throw new Error(`Bản nháp #${draftId} không tồn tại hoặc đã hết hạn.`);
  }
  const published = await publishProductDraft(draftId);
  const card = formatPublishedCard(published, draft);
  return { success: true, product: published.product, mapping: published.mapping, ...card };
}

export async function cancelDraftAction(draftId: string) {
  await deleteProductDraft(draftId);
  return {
    success: true,
    text: `🗑️ Đã hủy bản nháp #<code>${escapeHtml(draftId)}</code>.`,
    keyboard: {
      inline_keyboard: [[{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }]],
    },
  };
}

export async function bindProductSupplierAction(params: {
  product_query: string;
  supplier_query: string;
  supplier_product_code: string;
  new_price?: number;
}) {
  const prod = await findProductFlexible(params.product_query);
  if (!prod) {
    throw new Error(`Không tìm thấy sản phẩm khớp "${params.product_query}" trên web.`);
  }

  const { supplier, entry } = await inspectSupplierItem({
    supplierQuery: params.supplier_query,
    supplierProductCode: params.supplier_product_code,
  });

  const targetPrice =
    params.new_price && params.new_price > 0 ? Math.round(params.new_price) : prod.price;
  const markupValue = targetPrice - entry.costVnd;

  let nextConf: Record<string, any> = {};
  if (prod.supplierMapping?.customConfig) {
    try {
      nextConf = JSON.parse(prod.supplierMapping.customConfig) || {};
    } catch {
      nextConf = {};
    }
  }
  nextConf.priceLock = true;
  nextConf.retailPrice = targetPrice;
  const customConfigJson = JSON.stringify(nextConf);
  const isHttpApi = supplier.type !== "TELEGRAM_BOT";

  await prisma.supplierProductMapping.upsert({
    where: { productId: prod.id },
    update: {
      supplierId: supplier.id,
      supplierProductCode: entry.supplierProductCode,
      supplierPrice: entry.costVnd,
      supplierStock: entry.inStock,
      markupType: MarkupType.FIXED_AMOUNT,
      markupValue,
      isAutoSync: isHttpApi,
      customConfig: customConfigJson,
      lastSyncAt: new Date(),
    },
    create: {
      productId: prod.id,
      supplierId: supplier.id,
      supplierProductCode: entry.supplierProductCode,
      supplierPrice: entry.costVnd,
      supplierStock: entry.inStock,
      markupType: MarkupType.FIXED_AMOUNT,
      markupValue,
      isAutoSync: isHttpApi,
      customConfig: customConfigJson,
      lastSyncAt: new Date(),
    },
  });

  await prisma.product.update({
    where: { id: prod.id },
    data: {
      fulfillmentType: FulfillmentType.API_DROPSHIP,
      ...(params.new_price && params.new_price > 0 ? { price: targetPrice } : {}),
      ...(entry.minQuantity ? { minQuantity: Math.max(prod.minQuantity, entry.minQuantity) } : {}),
      ...(entry.maxQuantity ? { maxQuantity: entry.maxQuantity } : {}),
    },
  });

  return {
    success: true,
    text:
      `🔗 <b>ĐÃ ĐẤU NỐI LẠI NGUỒN CHO SẢN PHẨM!</b>\n\n` +
      `📦 SP: <b>${escapeHtml(prod.title)}</b>\n` +
      `🏢 Nguồn mới: <b>${escapeHtml(supplier.code)}</b> #<code>${escapeHtml(entry.supplierProductCode)}</code>\n` +
      `💰 Giá nhập mới: <b>${formatVnd(entry.costVnd)}</b> | Giá bán: <b>${formatVnd(targetPrice)}</b> (Lãi +${formatVnd(markupValue)})`,
  };
}

export async function updateProductInfoAction(params: {
  product_query: string;
  title?: string;
  description?: string;
  price?: number;
  original_price?: number;
  reseller_price?: number;
  min_quantity?: number;
  max_quantity?: number;
  is_active?: boolean;
}) {
  const prod = await findProductFlexible(params.product_query);
  if (!prod) {
    throw new Error(`Không tìm thấy sản phẩm "${params.product_query}".`);
  }

  const data: Record<string, any> = {};
  if (params.title) data.title = sanitizeWhiteLabelText(params.title);
  if (params.description) data.description = sanitizeWhiteLabelText(params.description);
  if (params.price !== undefined && params.price > 0) data.price = Math.round(params.price);
  if (params.original_price !== undefined && params.original_price > 0) {
    data.originalPrice = Math.round(params.original_price);
  }
  if (params.min_quantity !== undefined && params.min_quantity > 0) {
    data.minQuantity = Math.round(params.min_quantity);
  }
  if (params.max_quantity !== undefined && params.max_quantity > 0) {
    data.maxQuantity = Math.round(params.max_quantity);
  }
  if (params.is_active !== undefined) {
    data.isActive = Boolean(params.is_active);
  }

  if (Object.keys(data).length === 0 && params.reseller_price === undefined) {
    throw new Error("Không có trường thông tin nào cần cập nhật.");
  }

  const updated = await prisma.product.update({
    where: { id: prod.id },
    data,
  });

  if (
    prod.supplierMapping &&
    (data.price !== undefined || params.reseller_price !== undefined || data.isActive !== undefined)
  ) {
    let conf: Record<string, any> = {};
    try {
      conf = prod.supplierMapping.customConfig ? JSON.parse(prod.supplierMapping.customConfig) : {};
    } catch {}
    if (data.price !== undefined) {
      conf.priceLock = true;
      conf.retailPrice = data.price;
    }
    if (params.reseller_price !== undefined && params.reseller_price > 0) {
      conf.resellerPrice = Math.round(params.reseller_price);
    }
    if (data.isActive !== undefined) {
      conf.autoPausedByStock = false;
      conf.autoPausedByPriceSpike = false;
      conf.outOfStockStreak = 0;
    }
    const cost = prod.supplierMapping.supplierPrice || 0;
    const isHttpApi =
      prod.supplierMapping.supplier &&
      prod.supplierMapping.supplier.type !== "TELEGRAM_BOT";
    await prisma.supplierProductMapping.update({
      where: { id: prod.supplierMapping.id },
      data: {
        customConfig: JSON.stringify(conf),
        ...(data.price !== undefined ? { isAutoSync: isHttpApi ? true : false } : {}),
        ...(data.price !== undefined && prod.supplierMapping.markupType === MarkupType.FIXED_AMOUNT
          ? { markupValue: data.price - cost }
          : {}),
      },
    });
  }

  return {
    success: true,
    product: updated,
    text:
      `✅ <b>ĐÃ CẬP NHẬT SẢN PHẨM</b>\n` +
      `📦 <b>${escapeHtml(updated.title)}</b>\n` +
      `💰 Giá bán: <b>${formatVnd(updated.price)}</b>` +
      (updated.originalPrice ? ` (Gốc: ${formatVnd(updated.originalPrice)})` : "") +
      `\n📊 Min/Max: ${updated.minQuantity} / ${updated.maxQuantity || "∞"} | ${updated.isActive ? "🟢 Đang bán" : "🔴 Đang ẩn"}`,
  };
}

export async function addStockKeysAction(params: { product_query: string; keys_text: string }) {
  const prod = await findProductFlexible(params.product_query);
  if (!prod) {
    throw new Error(`Không tìm thấy sản phẩm "${params.product_query}".`);
  }
  const result = await importKeysForProduct(prod.id, params.keys_text);
  const availCount = await prisma.productItem.count({
    where: { productId: prod.id, status: ItemStatus.AVAILABLE },
  });
  return {
    success: true,
    added: result.count,
    totalAvailable: availCount,
    text:
      `📥 <b>ĐÃ NẠP KHO THÀNH CÔNG!</b>\n` +
      `📦 SP: <b>${escapeHtml(prod.title)}</b>\n` +
      `➕ Vừa thêm: <b>${result.count}</b> key/tài khoản\n` +
      `🗄️ Tổng tồn kho local hiện tại: <b>${availCount}</b>`,
  };
}

export async function listOrdersAction(params: {
  filter?: "attention" | "error" | "pending_manual" | "paid" | "all";
  limit?: number;
}) {
  const filter = params.filter || "attention";
  const limit = Math.min(Math.max(1, params.limit || 8), 15);

  const where: any = {};
  if (filter === "error") {
    where.status = OrderStatus.PAID;
    where.upstreamStatus = UpstreamStatus.FAILED;
  } else if (filter === "pending_manual") {
    where.status = OrderStatus.PAID;
    where.upstreamStatus = UpstreamStatus.PENDING_MANUAL;
  } else if (filter === "attention") {
    where.status = OrderStatus.PAID;
    where.upstreamStatus = {
      in: [
        UpstreamStatus.FAILED,
        UpstreamStatus.PENDING_MANUAL,
        UpstreamStatus.AWAITING_SUPPLIER_PAYMENT,
        UpstreamStatus.PENDING_UPSTREAM,
      ],
    };
  } else if (filter === "paid") {
    where.status = OrderStatus.PAID;
  }

  const orders = await prisma.order.findMany({
    where,
    include: { orderItems: { include: { product: true } } },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  if (orders.length === 0) {
    return {
      success: true,
      orders: [],
      text: `📋 Không có đơn hàng nào ở bộ lọc <b>${escapeHtml(filter)}</b>.`,
      keyboard: {
        inline_keyboard: [[{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }]],
      },
    };
  }

  const lines = orders.map((o) => {
    const prodName = o.orderItems[0]?.product?.title || "Sản phẩm";
    const err = o.upstreamError ? ` — <i>${escapeHtml(o.upstreamError.slice(0, 60))}</i>` : "";
    return (
      `• <code>${o.orderCode}</code> | <b>${formatVnd(o.totalAmount)}</b> | ` +
      `<b>${escapeHtml(o.upstreamStatus)}</b>\n` +
      `  ${escapeHtml(prodName)}${err}`
    );
  });

  const buttons = orders.slice(0, 5).map((o) => [
    { text: `🔍 ${o.orderCode} (${o.upstreamStatus})`, callback_data: `view_order:${o.orderCode}` },
    { text: `🔄 Retry`, callback_data: `retry_order:${o.orderCode}` },
  ]);
  buttons.push([{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }]);

  return {
    success: true,
    orders,
    text: `📋 <b>DANH SÁCH ĐƠN (${escapeHtml(filter)} · ${orders.length}):</b>\n\n${lines.join("\n\n")}`,
    keyboard: { inline_keyboard: buttons },
  };
}

export async function manualFulfillOrderAction(params: {
  order_code: string;
  secrets: string;
  note?: string;
}) {
  const cleanCode = (params.order_code || "").trim().toUpperCase();
  const order = await prisma.order.findFirst({
    where: { OR: [{ orderCode: cleanCode }, { id: cleanCode }] },
    include: { orderItems: true },
  });
  if (!order) {
    throw new Error(`Không tìm thấy đơn hàng "${params.order_code}".`);
  }

  const secretList = (params.secrets || "")
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .flatMap(normalizeDeliveredItemStrings);
  if (secretList.length === 0) {
    throw new Error("Cần nhập ít nhất 1 nội dung bàn giao (key, tài khoản hoặc link).");
  }

  const productId = order.orderItems[0]?.productId;
  if (!productId) {
    throw new Error("Đơn hàng không có sản phẩm hợp lệ.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.productItem.createMany({
      data: secretList.map((secretContent) => ({
        productId,
        secretContent,
        status: ItemStatus.SOLD,
        orderId: order.id,
      })),
    });

    await tx.order.update({
      where: { id: order.id },
      data: {
        status: OrderStatus.PAID,
        paidAt: order.paidAt || new Date(),
        upstreamStatus: UpstreamStatus.COMPLETED,
        upstreamError: null,
        reconciliationNote: params.note
          ? `[Giao tay Telegram]: ${params.note}`
          : "[Giao tay từ Telegram Assistant]",
      },
    });
  });

  return {
    success: true,
    text: `✅ Đã giao tay <b>${secretList.length}</b> mục cho đơn <code>${order.orderCode}</code> và chuyển sang <b>COMPLETED</b>.`,
  };
}

export async function listProductsDetailedAction(params: { search?: string; only_active?: boolean }) {
  const q = (params.search || "").trim();
  const products = await prisma.product.findMany({
    where: params.only_active ? { isActive: true } : undefined,
    include: {
      category: true,
      supplierMapping: { include: { supplier: { select: { code: true } } } },
      items: { where: { status: ItemStatus.AVAILABLE }, select: { id: true } },
    },
    orderBy: [{ isActive: "desc" }, { updatedAt: "desc" }],
    take: 150,
  });

  const tokens = q ? stripVietnameseAccents(q).toLowerCase().split(/\s+/).filter(Boolean) : [];
  const filtered = tokens.length
    ? products.filter((p) => {
        const hay = stripVietnameseAccents(`${p.title} ${p.slug} ${p.supplierMapping?.supplierProductCode || ""}`).toLowerCase();
        return tokens.every((t) => hay.includes(t));
      })
    : products;

  const shown = filtered.slice(0, 15);
  if (shown.length === 0) {
    return {
      success: true,
      products: [],
      text: `📦 Không tìm thấy sản phẩm nào khớp "${escapeHtml(q)}".`,
    };
  }

  const lines = shown.map((p) => {
    const supTag = p.supplierMapping
      ? `${p.supplierMapping.supplier?.code || ""}#${p.supplierMapping.supplierProductCode} (Vốn ${formatVnd(p.supplierMapping.supplierPrice)})`
      : `Kho sẵn: ${p.items.length}`;
    const ctvRate = getProductCommissionRate(p.category?.name, 10, p.slug);
    return (
      `${p.isActive ? "🟢" : "🔴"} <b>${escapeHtml(p.title)}</b>\n` +
      `   Giá: <b>${formatVnd(p.price)}</b> | ${escapeHtml(supTag)} | CTV ${ctvRate}%`
    );
  });

  return {
    success: true,
    products: shown,
    text: `📦 <b>DANH SÁCH SẢN PHẨM (${filtered.length}):</b>\n\n${lines.join("\n\n")}`,
  };
}

export async function listSuppliersAction() {
  const sups = await prisma.supplier.findMany({
    where: { isActive: true },
    select: {
      id: true,
      code: true,
      name: true,
      type: true,
      baseUrl: true,
      currentBalance: true,
      isActive: true,
      _count: { select: { mappings: true } },
    },
    orderBy: { code: "asc" },
  });

  const lines = sups.map(
    (s) =>
      `• <code>${escapeHtml(s.code)}</code> (${escapeHtml(s.type)}) — <b>${escapeHtml(s.name)}</b> | Dư: <b>${formatVnd(s.currentBalance)}</b> | ${s._count.mappings} SP`
  );
  return {
    success: true,
    suppliers: sups,
    text: `🏢 <b>NHÀ CUNG CẤP ĐANG HOẠT ĐỘNG (${sups.length}):</b>\n\n${lines.join("\n")}`,
  };
}

const CANONICAL_TELE_TO_API_MAP: Array<{
  slug: string;
  supplierCode: string;
  supplierProductCode: string;
  defaultCost: number;
}> = [
  { slug: "gemini-ai-plus-400gb-6-thang-chinh-chu", supplierCode: "DKEY_API", supplierProductCode: "6afab09bcf8ca0be16b0a70a", defaultCost: 29000 },
  { slug: "chatgpt-plus-1-thang", supplierCode: "XOAINON_API", supplierProductCode: "local_37", defaultCost: 150000 },
  { slug: "chatgpt-plus-1-thang-bhf", supplierCode: "XOAINON_API", supplierProductCode: "local_1", defaultCost: 148000 },
  { slug: "muse-ai-2-ty-token", supplierCode: "XOAINON_API", supplierProductCode: "local_88", defaultCost: 2900 },
  { slug: "canva-pro-admin-100-slots-1-thang", supplierCode: "DKEY_API", supplierProductCode: "6aa91a5d910baa7b963c4f68", defaultCost: 49000 },
  { slug: "chatgpt-free-verify-phone", supplierCode: "KHOMMO_API", supplierProductCode: "2636", defaultCost: 5700 },
  { slug: "netflix-premium-4k-1-thang", supplierCode: "CHODAUMOI_API", supplierProductCode: "ds_axn0un", defaultCost: 75000 },
  { slug: "slot-chatgpt-business-1-thang", supplierCode: "DKEY_API", supplierProductCode: "6aa4079751155c938b655d88", defaultCost: 119000 },
  { slug: "youtube-premium-3-thang", supplierCode: "DKEY_API", supplierProductCode: "6ad0f16102296012a312bc0e", defaultCost: 100000 },
  { slug: "youtube-premium-6-thang", supplierCode: "DKEY_API", supplierProductCode: "6ac8e568fac0129822284756", defaultCost: 220000 },
  { slug: "wink-vip-90-ngay-bhf", supplierCode: "DKEY_API", supplierProductCode: "6a8e9a355bc0bcbeecc9aadb", defaultCost: 220000 },
];

async function autoHealBrokenTeleMappings(): Promise<string[]> {
  const broken = await prisma.product.findMany({
    where: {
      isActive: true,
      fulfillmentType: FulfillmentType.API_DROPSHIP,
      OR: [
        { supplierMapping: { is: null } },
        { supplierMapping: { supplier: { isActive: false } } },
        { supplierMapping: { supplier: { type: "TELEGRAM_BOT" } } },
      ],
    },
    include: { supplierMapping: { include: { supplier: true } } },
  });

  if (broken.length === 0) return [];

  const healedSlugs: string[] = [];
  for (const prod of broken) {
    const rule = CANONICAL_TELE_TO_API_MAP.find((r) => r.slug === prod.slug);
    if (!rule) continue;
    const apiSup = await prisma.supplier.findFirst({
      where: { code: rule.supplierCode, isActive: true },
    });
    if (!apiSup) continue;

    let parsedCfg: Record<string, any> = {};
    if (prod.supplierMapping?.customConfig) {
      try {
        parsedCfg = JSON.parse(prod.supplierMapping.customConfig) || {};
      } catch {
        parsedCfg = {};
      }
    }
    const nextCfg = {
      ...parsedCfg,
      priceLock: true,
      retailPrice: prod.price,
      alternativeSuppliers: Array.isArray(parsedCfg.alternativeSuppliers)
        ? parsedCfg.alternativeSuppliers.filter(
            (a: any) => !String(a?.supplierCode || "").endsWith("_TELE")
          )
        : [],
    };

    await prisma.supplierProductMapping.upsert({
      where: { productId: prod.id },
      update: {
        supplierId: apiSup.id,
        supplierProductCode: rule.supplierProductCode,
        supplierPrice: rule.defaultCost,
        markupType: MarkupType.FIXED_AMOUNT,
        markupValue: Math.max(0, prod.price - rule.defaultCost),
        isAutoSync: true,
        customConfig: JSON.stringify(nextCfg),
      },
      create: {
        productId: prod.id,
        supplierId: apiSup.id,
        supplierProductCode: rule.supplierProductCode,
        supplierPrice: rule.defaultCost,
        supplierStock: 0,
        markupType: MarkupType.FIXED_AMOUNT,
        markupValue: Math.max(0, prod.price - rule.defaultCost),
        isAutoSync: true,
        customConfig: JSON.stringify(nextCfg),
      },
    });
    healedSlugs.push(`${prod.slug} → ${rule.supplierCode}`);
  }

  return healedSlugs;
}

export async function executeAssistantHubAction(action: string, payload: Record<string, any> = {}) {
  switch (action) {
    case "search_supplier_catalog":
      return searchCatalogAction(payload as any);
    case "discover_new_products":
      return discoverNewProductsAction(payload as any);
    case "dismiss_new_product":
      return dismissNewProductAction(payload as any);
    case "run_daily_digest":
      return runDailyNewProductDigestAction(payload as any);
    case "send_supplier_topup_qr": {
      const supCode = String(payload.supplier_code || payload.supplier_id || "").trim();
      const amount = Number(payload.amount) || 50000;
      const chatId =
        String(payload.chat_id || "").trim() ||
        process.env.TELEGRAM_ADMIN_CHAT_ID ||
        process.env.TELEGRAM_CHAT_ID ||
        "";
      const orderCode = payload.order_code ? String(payload.order_code).trim() : undefined;
      const supplier = await prisma.supplier.findFirst({
        where: { OR: [{ code: supCode }, { id: supCode }] },
      });
      if (!supplier) {
        return {
          success: false,
          text: `❌ Không tìm thấy nhà cung cấp "${escapeHtml(supCode)}".`,
        };
      }
      if (!chatId) {
        return {
          success: false,
          text: "❌ Chưa cấu hình TELEGRAM_ADMIN_CHAT_ID.",
        };
      }
      const ok = await sendSupplierTopupQR({
        chatId,
        supplier,
        amount,
        orderCode,
        isUrgentOrder: Boolean(orderCode),
      });
      return {
        success: true,
        delivered: ok,
        supplierCode: supplier.code,
        amount,
        text: ok
          ? `✅ Đã gửi mã nạp ${formatVnd(amount)} cho ${supplier.name}.`
          : `⚠️ Đã gửi hướng dẫn mở bot/cổng nạp cho ${supplier.name}.`,
      };
    }
    case "fb_status": {
      const cfg = getEffectiveFbConfig();
      const stats = getFbMessengerStats();
      const webhookUrl = `${STORE_BASE_URL}/api/webhooks/facebook`;
      const bridgeUrl = `${STORE_BASE_URL}/api/webhooks/facebook/bridge?key=${encodeURIComponent(cfg.verifyToken)}`;
      let pageLine = "🔴 <b>Chưa gắn Page Access Token</b>";
      let isConnected = false;

      if (cfg.pageAccessToken) {
        const check = await verifyFbPageAccessToken(cfg.pageAccessToken);
        if (check.ok) {
          isConnected = true;
          saveStoredFbConfig({ pageId: check.pageId, pageName: check.pageName });
          pageLine = `🟢 <b>Đã kết nối Fanpage:</b> ${escapeHtml(check.pageName)} (ID: <code>${escapeHtml(check.pageId)}</code>)`;
        } else {
          pageLine = `🟡 <b>Token lỗi / hết hạn:</b> <i>${escapeHtml(check.error)}</i>`;
        }
      }

      const maskedToken = cfg.pageAccessToken
        ? `${cfg.pageAccessToken.slice(0, 8)}...${cfg.pageAccessToken.slice(-6)}`
        : "Chưa có";

      const kbRows: Array<Array<{ text: string; callback_data: string }>> = [];
      if (isConnected) {
        kbRows.push([
          { text: "🎭 Đổi tính cách AI (Có hồn)", callback_data: "fb_persona_menu" },
        ]);
        kbRows.push([{ text: "⚙️ Bật nút Bắt đầu & Gợi ý Messenger", callback_data: "fb_setup_profile" }]);
      }
      kbRows.push([
        { text: "🔄 Kiểm tra kết nối FB", callback_data: "cmd:fb_status" },
        { text: "🔙 Về Menu", callback_data: "cmd:main_menu" },
      ]);

      return {
        success: true,
        connected: isConnected,
        webhookUrl,
        verifyToken: cfg.verifyToken,
        text:
          `📘 <b>BOT AI FACEBOOK MESSENGER (CSKH &amp; BÁN HÀNG 24/7)</b>\n\n` +
          `${pageLine}\n` +
          `• Bộ não AI: <code>${escapeHtml(FB_PRIMARY_GEMINI_MODEL)}</code> (nhớ 14 lượt chat, ngắt bong bóng tự nhiên)\n` +
          `• Tính cách hiện tại: <b>${escapeHtml(getPersonaDisplayLabel(cfg.personaStyle))}</b>` +
          (cfg.customPersonaPrompt
            ? `\n• Chỉ dẫn riêng: <i>${escapeHtml(cfg.customPersonaPrompt.slice(0, 120))}</i>`
            : "") +
          `\n• Page Token: <code>${escapeHtml(maskedToken)}</code>\n` +
          `• App Secret (HMAC): <b>${cfg.appSecret ? "🟢 Đã bật xác thực chữ ký" : "🟡 Chưa gắn (tùy chọn)"}</b>\n` +
          `• Webhook URL (Meta App): <code>${escapeHtml(webhookUrl)}</code>\n` +
          `• Bridge URL (Smax.ai / Botcake không cần GPKD): <code>${escapeHtml(bridgeUrl)}</code>\n` +
          `• Verify Token: <code>${escapeHtml(cfg.verifyToken)}</code>\n` +
          `• Khách đã nhắn: <b>${stats.totalSessions}</b> (đang chờ chủ shop: <b>${stats.activeHandoverCount}</b>)\n\n` +
          `<b>🔧 Cài đặt nhanh ngay từ Telegram:</b>\n` +
          `• Dạy thêm mẫu giọng chủ shop: <code>/hoc_giong câu khách | cách bạn rep</code>\n` +
          `• Xem / xóa mẫu giọng đã dạy: <code>/xem_giong</code> · <code>/xoa_giong</code>\n` +
          `• Dạy thêm chỉ dẫn riêng: <code>/set_fb_persona &lt;mô tả tính cách&gt;</code>\n` +
          `• Dán Token Fanpage: <code>/set_fb_token EAA...</code>\n` +
          `• Trả lời khách FB: <code>/fb_reply &lt;PSID&gt; &lt;nội dung&gt;</code>`,
        keyboard: { inline_keyboard: kbRows },
      };
    }
    case "fb_persona_menu": {
      const cfg = getEffectiveFbConfig();
      const mark = (s: FbPersonaStyle) => (cfg.personaStyle === s ? "✅ " : "");
      const sampleCount = (cfg.ownerStyleSamples || []).length;
      return {
        success: true,
        text:
          `🎭 <b>CHỌN TÍNH CÁCH &amp; GIỌNG NHẮN BOT FACEBOOK</b>\n\n` +
          `• Đang dùng: <b>${escapeHtml(getPersonaDisplayLabel(cfg.personaStyle))}</b>\n` +
          `• Mẫu giọng dạy thêm: <b>${sampleCount}</b> (kèm 8 mẫu gốc chủ shop)\n` +
          `• Model AI: <code>${escapeHtml(FB_PRIMARY_GEMINI_MODEL)}</code>\n` +
          (cfg.customPersonaPrompt
            ? `• Prompt riêng đang bật:\n<blockquote>${escapeHtml(cfg.customPersonaPrompt)}</blockquote>\n`
            : `• Prompt riêng: <i>Chưa đặt</i>\n`) +
          `\n💡 <i>Để dạy bot thêm câu trả lời theo đúng điệu nhắn của bạn, nhắn: <code>/hoc_giong câu khách | cách bạn rep</code> (dùng <code>||</code> chỗ muốn tách dòng Enter).</i>`,
        keyboard: {
          inline_keyboard: [
            [{ text: `${mark("playful")}🎯 Giọng Chủ Shop (Clone - Mặc định)`, callback_data: "fb_set_persona:playful" }],
            [{ text: `${mark("soulful")}✨ Gần gũi & Có hồn`, callback_data: "fb_set_persona:soulful" }],
            [{ text: `${mark("professional")}💼 Chuyên nghiệp & Tinh tế`, callback_data: "fb_set_persona:professional" }],
            ...(cfg.customPersonaPrompt
              ? [[{ text: "🧹 Xóa chỉ dẫn riêng", callback_data: "fb_clear_persona_custom" }]]
              : []),
            [{ text: "🔙 Quay lại Bot FB", callback_data: "cmd:fb_status" }],
          ],
        },
      };
    }
    case "fb_add_style_sample": {
      const customer = String(payload.customer || "").trim();
      const reply = String(payload.reply || "").trim();
      if (!customer || !reply) {
        return {
          success: false,
          text: "❌ Cú pháp: <code>/hoc_giong câu khách hỏi | cách bạn rep</code>\nVD: <code>/hoc_giong còn canva k | dạ canva còn 2 gói nha sếp || 99k edu 1 năm vs 149k pro 12 tháng</code>",
        };
      }
      const updated = addOwnerStyleSample(customer, reply);
      const count = (updated.ownerStyleSamples || []).length;
      return {
        success: true,
        text:
          `🎯 <b>ĐÃ HỌC THÊM MẪU GIỌNG CHỦ SHOP (#${count})!</b>\n\n` +
          `• Khách: <i>"${escapeHtml(customer)}"</i>\n` +
          `• Giọng bạn: <blockquote>${escapeHtml(reply)}</blockquote>\n` +
          `Bot sẽ học điệu nhắn này (không copy rập khuôn) và áp dụng ngay cho tin nhắn tiếp theo!`,
      };
    }
    case "fb_list_style_samples": {
      const cfg = getEffectiveFbConfig();
      const samples = cfg.ownerStyleSamples || [];
      if (samples.length === 0) {
        return {
          success: true,
          text:
            `🎯 <b>MẪU GIỌNG CHỦ SHOP</b>\n\n` +
            `Hiện đang dùng bộ <b>8 mẫu giọng gốc của bạn</b> (chưa có mẫu dạy thêm qua Telegram).\n` +
            `Dạy thêm bất cứ lúc nào: <code>/hoc_giong câu khách | cách bạn rep</code>`,
        };
      }
      const rows = samples
        .map(
          (s, i) =>
            `${i + 1}. Khách: <i>"${escapeHtml(s.customer)}"</i>\n   ↳ Bạn: <code>${escapeHtml(s.reply)}</code>`
        )
        .join("\n");
      return {
        success: true,
        text:
          `🎯 <b>MẪU GIỌNG DẠY THÊM (${samples.length} mẫu + 8 mẫu gốc)</b>\n\n` +
          `${rows}\n\n` +
          `• Thêm mới: <code>/hoc_giong câu khách | cách bạn rep</code>\n` +
          `• Xóa hết mẫu thêm: <code>/xoa_giong</code>`,
      };
    }
    case "fb_clear_style_samples": {
      clearOwnerStyleSamples();
      return {
        success: true,
        text: `🧹 Đã xóa các mẫu giọng dạy thêm trên Telegram (vẫn giữ nguyên bộ 8 mẫu giọng gốc của bạn)!`,
      };
    }
    case "fb_configure": {
      const token = payload.page_access_token !== undefined ? String(payload.page_access_token).trim() : undefined;
      const secret = payload.app_secret !== undefined ? String(payload.app_secret).trim() : undefined;
      const verify = payload.verify_token !== undefined ? String(payload.verify_token).trim() : undefined;
      const personaStyleRaw =
        payload.persona_style !== undefined ? String(payload.persona_style).trim() : undefined;
      const customPersonaRaw =
        payload.custom_persona_prompt !== undefined
          ? String(payload.custom_persona_prompt).trim()
          : undefined;

      if (personaStyleRaw !== undefined || customPersonaRaw !== undefined) {
        const updated = saveStoredFbConfig({
          ...(personaStyleRaw
            ? { personaStyle: personaStyleRaw as FbPersonaStyle }
            : {}),
          ...(customPersonaRaw !== undefined
            ? { customPersonaPrompt: customPersonaRaw }
            : {}),
        });
        return {
          success: true,
          text:
            `🎭 <b>ĐÃ CẬP NHẬT TÍNH CÁCH BOT FACEBOOK!</b>\n\n` +
            `• Phong cách: <b>${escapeHtml(getPersonaDisplayLabel(updated.personaStyle))}</b>\n` +
            (updated.customPersonaPrompt
              ? `• Chỉ dẫn riêng: <blockquote>${escapeHtml(updated.customPersonaPrompt)}</blockquote>\n`
              : `• Chỉ dẫn riêng: <i>Không có (dùng chuẩn theo phong cách đã chọn)</i>\n`) +
            `✨ <i>Áp dụng ngay lập tức cho tin nhắn tiếp theo trên Fanpage!</i>`,
          keyboard: {
            inline_keyboard: [
              [{ text: "🎭 Đổi lại tính cách", callback_data: "fb_persona_menu" }],
              [{ text: "📘 Trạng thái Bot FB", callback_data: "cmd:fb_status" }],
            ],
          },
        };
      }

      if (token) {
        const check = await verifyFbPageAccessToken(token);
        if (!check.ok) {
          return {
            success: false,
            text: `❌ <b>Page Access Token không hợp lệ:</b> ${escapeHtml(check.error)}\nVui lòng copy lại đúng Page Access Token từ Meta Developers.`,
          };
        }
        saveStoredFbConfig({
          pageAccessToken: token,
          pageId: check.pageId,
          pageName: check.pageName,
        });
        await configureFbMessengerProfile().catch(() => {});
        const subRes = await subscribeFbWebhookFields(`${STORE_BASE_URL}/api/webhooks/facebook`).catch(() => ({
          ok: false,
          appSubscribed: false,
          pageSubscribed: false,
        }));
        return {
          success: true,
          text:
            `✅ <b>ĐÃ KẾT NỐI FANPAGE THÀNH CÔNG!</b>\n\n` +
            `• Fanpage: <b>${escapeHtml(check.pageName)}</b> (ID: <code>${escapeHtml(check.pageId)}</code>)\n` +
            `• Messenger Profile: <b>Đã bật nút Bắt đầu &amp; 4 gợi ý sản phẩm</b>\n` +
            `• Đăng ký Webhook (<code>messages</code>): <b>${subRes.ok ? "Đã tự động kích hoạt ✅" : "Cần dán thêm App Secret để tự đăng ký"}</b>\n` +
            `• Webhook URL để dán trên Meta: <code>${escapeHtml(STORE_BASE_URL)}/api/webhooks/facebook</code>\n` +
            `• Verify Token: <code>${escapeHtml(getEffectiveFbConfig().verifyToken)}</code>`,
          keyboard: {
            inline_keyboard: [
              [{ text: "📘 Xem trạng thái Bot FB", callback_data: "cmd:fb_status" }],
              [{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }],
            ],
          },
        };
      }

      if (secret !== undefined || verify !== undefined) {
        const updated = saveStoredFbConfig({
          ...(secret !== undefined ? { appSecret: secret } : {}),
          ...(verify !== undefined ? { verifyToken: verify } : {}),
        });
        const subRes = await subscribeFbWebhookFields(`${STORE_BASE_URL}/api/webhooks/facebook`).catch(() => ({
          ok: false,
          appSubscribed: false,
          pageSubscribed: false,
        }));
        return {
          success: true,
          text:
            `✅ <b>ĐÃ CẬP NHẬT CẤU HÌNH FACEBOOK BOT!</b>\n` +
            `• Verify Token: <code>${escapeHtml(updated.verifyToken)}</code>\n` +
            `• App Secret: <b>${updated.appSecret ? "Đã bật HMAC-SHA256" : "Chưa bật"}</b>\n` +
            `• Webhook Fields (<code>messages</code>): <b>${subRes.appSubscribed ? "Đã tự động đăng ký trên Meta ✅" : subRes.pageSubscribed ? "Đã gắn Page ✅" : "Chờ Page Token"}</b>`,
          keyboard: {
            inline_keyboard: [[{ text: "📘 Xem trạng thái Bot FB", callback_data: "cmd:fb_status" }]],
          },
        };
      }

      return { success: false, text: "❌ Không có thông số Facebook nào để cập nhật." };
    }
    case "fb_setup_profile": {
      const res = await configureFbMessengerProfile();
      const subRes = await subscribeFbWebhookFields(`${STORE_BASE_URL}/api/webhooks/facebook`).catch(() => ({
        ok: false,
        appSubscribed: false,
        pageSubscribed: false,
      }));
      return {
        success: res.ok,
        text: res.ok
          ? `✅ <b>Đã cập nhật nút Bắt đầu, lời chào &amp; 4 gợi ý sản phẩm lên Fanpage Messenger!</b>\n• Webhook Fields: <b>${subRes.ok ? "Đã đồng bộ ✅" : "Cần kiểm tra App Secret"}</b>`
          : `❌ Lỗi cấu hình Messenger Profile: ${escapeHtml(res.error)}`,
        keyboard: {
          inline_keyboard: [[{ text: "📘 Trạng thái Bot FB", callback_data: "cmd:fb_status" }]],
        },
      };
    }
    case "fb_reply_customer": {
      const psid = String(payload.psid || "").trim();
      const messageText = String(payload.message || "").trim();
      if (!psid || !messageText) {
        return { success: false, text: "❌ Thiếu PSID hoặc nội dung trả lời khách Facebook." };
      }
      const pagePid = getCustomerSession(psid).pagePid;
      const sendRes = await pushMessagesToMessenger({ psid, pagePid, messages: [messageText] });
      if (!sendRes.ok) {
        return {
          success: false,
          text: `❌ <b>Gửi tin nhắn sang Facebook thất bại:</b> ${escapeHtml(sendRes.error)}`,
        };
      }
      pauseAiForCustomer(psid, 30);
      return {
        success: true,
        text:
          `✅ <b>Đã gửi tin nhắn tới khách Facebook (<code>${escapeHtml(psid)}</code>)</b>\n` +
          `<blockquote>${escapeHtml(messageText.slice(0, 400))}</blockquote>\n` +
          `⏸️ <i>AI tạm dừng 30 phút cho khách này để bạn trực tiếp trò chuyện.</i>`,
        keyboard: {
          inline_keyboard: [
            [
              { text: "💬 Nhắn tiếp cho khách này", callback_data: `fb_reply_prompt:${psid}` },
              { text: "🤖 Bật lại AI", callback_data: `fb_resume_ai:${psid}` },
            ],
          ],
        },
      };
    }
    case "fb_resume_ai": {
      const psid = String(payload.psid || "").trim();
      if (!psid) return { success: false, text: "❌ Thiếu PSID khách hàng." };
      resumeAiForCustomer(psid);
      return {
        success: true,
        text: `🤖 <b>Đã bật lại AI tự động trả lời</b> cho khách Facebook <code>${escapeHtml(psid)}</code>!`,
        keyboard: {
          inline_keyboard: [[{ text: "📘 Trạng thái Bot FB", callback_data: "cmd:fb_status" }]],
        },
      };
    }
    case "preview_add_product":
      return previewAddProductAction(payload as any);
    case "edit_draft":
      return editDraftAction(payload as any);
    case "publish_draft":
      return publishDraftAction(payload.draft_id);
    case "cancel_draft":
      return cancelDraftAction(payload.draft_id);
    case "bind_product_supplier":
      return bindProductSupplierAction(payload as any);
    case "update_product":
      return updateProductInfoAction(payload as any);
    case "delete_product":
      return deleteProductAction(payload as any);
    case "configure_product_advanced":
      return configureProductAdvancedAction(payload as any);
    case "add_stock_keys":
      return addStockKeysAction(payload as any);
    case "list_products":
      return listProductsDetailedAction(payload as any);
    case "list_orders":
      return listOrdersAction(payload as any);
    case "retry_order": {
      const cleanCode = String(payload.order_code || "").trim().toUpperCase();
      const targetOrder = await prisma.order.findFirst({
        where: { OR: [{ orderCode: cleanCode }, { id: String(payload.order_code || "").trim() }] },
        select: { id: true, orderCode: true },
      });
      if (!targetOrder) {
        return {
          success: false,
          text: `❌ Không tìm thấy đơn hàng <code>${escapeHtml(payload.order_code)}</code>.`,
        };
      }
      const res = await retryUpstreamFulfillment(targetOrder.id);
      if (res.success) {
        await pushMessengerOrderAutoDelivery(targetOrder.orderCode).catch(() => {});
      }
      return {
        success: res.success,
        text: res.success
          ? `✅ Cấp phát lại đơn <code>${escapeHtml(targetOrder.orderCode)}</code> thành công!`
          : `⚠️ Retry đơn <code>${escapeHtml(targetOrder.orderCode)}</code> thất bại: ${escapeHtml(res.error || "Lỗi")}`,
      };
    }
    case "manual_fulfill_order": {
      const mRes = await manualFulfillOrderAction(payload as any);
      if (mRes?.success && (payload as any)?.order_code) {
        await pushMessengerOrderAutoDelivery(String((payload as any).order_code)).catch(() => {});
      }
      return mRes;
    }
    case "manual_confirm_order":
      return manualConfirmOrderAction(payload as any);
    case "refund_order_to_wallet":
      return refundOrderToWalletAction(payload as any);
    case "list_reconciliations":
      return listReconciliationsAction(payload as any);
    case "resolve_reconciliation":
      return resolveReconciliationAction(payload as any);
    case "list_withdrawals":
      return listWithdrawalsAction(payload as any);
    case "resolve_withdrawal":
      return resolveWithdrawalAction(payload as any);
    case "list_affiliates":
      return listAffiliatesAction(payload as any);
    case "search_users":
      return searchUsersAction(payload as any);
    case "adjust_user_balance":
      return adjustUserBalanceAction(payload as any);
    case "list_coupons":
      return listCouponsAction(payload as any);
    case "create_coupon":
      return createCouponAction(payload as any);
    case "manage_coupon":
      return manageCouponAction(payload as any);
    case "manage_supplier":
      return manageSupplierAction(payload as any);
    case "list_suppliers":
      return listSuppliersAction();
    case "codex_status":
      return codexStatusAction(payload as any);
    case "retry_codex_order":
      return retryCodexOrderAction(payload as any);
    case "locket_auto_status":
      return locketAutoStatusAction();
    case " locket_auto_control":
    case "locket_auto_control":
      return locketAutoControlAction(payload as any);
    case "sync_suppliers": {
      const startMs = Date.now();
      const healed = await autoHealBrokenTeleMappings();
      const sync = await syncAllActiveSuppliers();
      const elapsedSec = ((Date.now() - startMs) / 1000).toFixed(1);

      const attentionOrders = await prisma.order.findMany({
        where: {
          status: OrderStatus.PAID,
          upstreamStatus: {
            in: [
              UpstreamStatus.FAILED,
              UpstreamStatus.PENDING_MANUAL,
              UpstreamStatus.AWAITING_SUPPLIER_PAYMENT,
            ],
          },
        },
        include: { orderItems: { include: { product: { select: { title: true } } } } },
        orderBy: { updatedAt: "desc" },
        take: 4,
      });

      const kbRows: Array<Array<{ text: string; callback_data: string }>> = [];
      let pendingBlock = "";
      if (attentionOrders.length > 0) {
        pendingBlock =
          `\n\n📌 <b>Đơn đang chờ / lỗi cấp phát (${attentionOrders.length}):</b>\n` +
          attentionOrders
            .map(
              (o) =>
                `• <code>${escapeHtml(o.orderCode)}</code> (${escapeHtml(o.upstreamStatus)}) — ${escapeHtml(
                  (o.orderItems[0]?.product?.title || "Sản phẩm").slice(0, 36)
                )}`
            )
            .join("\n");
        for (const o of attentionOrders) {
          kbRows.push([
            { text: `🔄 Đẩy API ${o.orderCode}`, callback_data: `retry_order:${o.orderCode}` },
            { text: `🔍 Xem ${o.orderCode}`, callback_data: `view_order:${o.orderCode}` },
          ]);
        }
      }
      kbRows.push([{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }]);

      return {
        success: true,
        result: sync,
        healed,
        text:
          `✅ <b>ĐỒNG BỘ TỰ ĐỘNG QUA API HOÀN TẤT (${elapsedSec}s):</b>\n` +
          (healed.length > 0
            ? `• Tự sửa sang HTTP API: <b>${healed.length} SP</b> (${escapeHtml(healed.join(", "))})\n`
            : "") +
          `• Đã đồng bộ kho & giá vốn: <b>${sync.syncedCount}/${sync.totalMappings}</b> mapping\n` +
          `• Tạm hết hàng tại nguồn: <b>${sync.pausedCount}</b>\n` +
          (sync.errors.length > 0 ? `• Nguồn chậm/lỗi tạm: ${sync.errors.length}` : "• 0 lỗi kết nối") +
          pendingBlock,
        keyboard: { inline_keyboard: kbRows },
      };
    }
    default:
      throw new Error(`Unsupported assistant action: ${action}`);
  }
}
