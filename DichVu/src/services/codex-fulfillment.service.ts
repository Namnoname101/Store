import prisma, { ItemStatus, SyncSnapshotStatus, UpstreamStatus } from "@/lib/prisma";
import { ModelApiService } from "@/services/modelapi/modelapi.service";
import { computeKeyFingerprint, maskApiKey } from "@/lib/key-security";
import { extractTopupBindingId } from "@/lib/codex.constants";
import { isCodexCreditTopupProduct } from "@/lib/product-types";
import {
  notifyCodexMasterBalanceAlert,
  notifyFulfillmentFailure,
} from "@/services/telegram-assistant/notification-dispatcher";

const PERIODIC_LOW_BALANCE_COOLDOWN_MS = 6 * 60 * 60 * 1000;
let lastPeriodicLowBalanceAlertAt = 0;

function dispatchCodexFailureAlert(orderCode: string, productTitle: string, reason: string) {
  if (process.env.NODE_ENV === "test" || process.env.VITEST) return;
  const enrichedReason = /insufficient|balance|quota|không\s*đủ/i.test(reason)
    ? `${reason} — Tài khoản tổng modelapi.vn hết/thiếu số dư; hãy nạp thêm rồi bấm 🔄 Thử lại đơn này để cấp tự động.`
    : reason;
  notifyFulfillmentFailure(orderCode, productTitle, enrichedReason).catch((err) =>
    console.error("[TelegramAssistant] notify codex failure err:", err)
  );
}

/**
 * Syncs ModelApiSyncSnapshot from live ModelAPI balance and alerts admin on Telegram
 * after delivering Codex credits/keys to customers whenever master balance is low
 * or lower than issued/remaining customer quota.
 */
export async function syncSnapshotAndNotifyCodexLowBalance(opts?: {
  orderCode?: string;
  creditUsd?: number;
  maskedKey?: string;
  actionLabel?: string;
  isPeriodic?: boolean;
}): Promise<{
  checked: boolean;
  alerted: boolean;
  status: string;
  sourceBalanceUsd: number;
  liveRemainUsd: number | null;
}> {
  const [sourceBalance, activeRemain, activeBindings] = await Promise.all([
    ModelApiService.fetchSourceBalance(),
    ModelApiService.fetchActiveTokensRemainSummary().catch(() => ({
      success: false,
      activeCount: 0,
      totalRemainQuota: 0,
      totalRemainUsd: 0,
    })),
    prisma.customerApiKeyBinding.findMany({ where: { status: "ACTIVE" } }),
  ]);

  if (!sourceBalance?.success) {
    return {
      checked: false,
      alerted: false,
      status: "UNKNOWN",
      sourceBalanceUsd: 0,
      liveRemainUsd: null,
    };
  }

  const totalCustomerObligationQuota = activeBindings.reduce(
    (sum, b) => sum + ModelApiService.usdToQuota(b.totalCreditUsd),
    0
  );
  const sourceQuotaTotal = Number(sourceBalance.quota || 0);
  const sourceQuotaUsed = Number(sourceBalance.usedQuota || 0);
  const sourceBalanceUsd = Number(sourceBalance.balanceUsd || 0);

  let status: string = SyncSnapshotStatus.HEALTHY;
  if (totalCustomerObligationQuota > 0) {
    const ratio = sourceQuotaTotal / totalCustomerObligationQuota;
    if (ratio < 1.0) status = SyncSnapshotStatus.CRITICAL;
    else if (ratio < 1.2) status = SyncSnapshotStatus.WARNING_LOW_BALANCE;
  }

  await prisma.modelApiSyncSnapshot
    .create({
      data: {
        sourceQuotaTotal,
        sourceQuotaUsed,
        sourceBalanceUsd,
        totalCustomerObligationQuota,
        status,
      },
    })
    .catch((err) => console.warn("[CodexSnapshot] Failed to persist snapshot:", err?.message || err));

  const envLowFloor = Number(process.env.MODELAPI_LOW_BALANCE_USD);
  const lowFloorUsd = envLowFloor > 0 ? envLowFloor : 50;
  const envCriticalFloor = Number(process.env.MODELAPI_CRITICAL_BALANCE_USD);
  const criticalFloorUsd = envCriticalFloor > 0 ? envCriticalFloor : 25;
  const liveRemainUsd = activeRemain.success ? Number(activeRemain.totalRemainUsd || 0) : null;

  let shouldAlert = false;
  if (opts?.isPeriodic) {
    const cooldownElapsed = Date.now() - lastPeriodicLowBalanceAlertAt >= PERIODIC_LOW_BALANCE_COOLDOWN_MS;
    const isCriticalBalance =
      sourceBalanceUsd < criticalFloorUsd ||
      (liveRemainUsd !== null && sourceBalanceUsd < liveRemainUsd * 0.6 && sourceBalanceUsd < lowFloorUsd);
    shouldAlert = cooldownElapsed && isCriticalBalance;
  } else {
    const isShortVsOrder = typeof opts?.creditUsd === "number" && sourceBalanceUsd < opts.creditUsd;
    const isShortVsLiveRemain = liveRemainUsd !== null && sourceBalanceUsd < liveRemainUsd;
    const isBelowFloor = sourceBalanceUsd < lowFloorUsd;
    shouldAlert = isShortVsOrder || isShortVsLiveRemain || isBelowFloor;
  }

  if (!shouldAlert) {
    return { checked: true, alerted: false, status, sourceBalanceUsd, liveRemainUsd };
  }

  const deficitOrder = typeof opts?.creditUsd === "number" ? Math.max(0, opts.creditUsd - sourceBalanceUsd) : 0;
  const deficitLive = liveRemainUsd !== null ? Math.max(0, liveRemainUsd - sourceBalanceUsd) : 0;
  const deficitFloor = Math.max(0, lowFloorUsd - sourceBalanceUsd);
  const recommendedTopupUsd = Math.max(20, Math.ceil(Math.max(deficitOrder, deficitLive, deficitFloor)));

  const sent = await notifyCodexMasterBalanceAlert({
    orderCode: opts?.orderCode,
    creditUsd: opts?.creditUsd,
    maskedKey: opts?.maskedKey,
    actionLabel: opts?.actionLabel,
    sourceBalanceUsd,
    liveRemainUsd,
    lowFloorUsd,
    recommendedTopupUsd,
  });

  if (sent && opts?.isPeriodic) {
    lastPeriodicLowBalanceAlertAt = Date.now();
  }

  return { checked: true, alerted: Boolean(sent), status, sourceBalanceUsd, liveRemainUsd };
}

export interface CodexFulfillmentResult {
  success: boolean;
  status: string;
  discrepancyDelta?: number;
  deliveredKey?: string;
  error?: string;
}

/**
 * Checks if a product is a ModelAPI Codex Credit / Topup SKU.
 */
export function isCodexProduct(product?: {
  slug?: string | null;
  title?: string | null;
  type?: string | null;
  category?: { slug?: string | null } | null;
} | null): boolean {
  return isCodexCreditTopupProduct(product);
}

export function isCodexOrder(
  orderItems?: Array<{ product?: { slug?: string | null; title?: string | null; type?: string | null } | null }> | null
): boolean {
  if (!Array.isArray(orderItems)) return false;
  return orderItems.some((item) => isCodexProduct(item?.product));
}

/**
 * Fulfills a Codex Credit / API Key order automatically via ModelAPI.
 * - If customer has an existing API key: adds purchased quota directly to that key.
 * - If customer does not have a key: auto-creates a new key on ModelAPI with quota and delivers it.
 * - Idempotent, serialized via mutex & atomic DB state transitions.
 */
export async function fulfillCodexCreditOrder(
  orderId: string
): Promise<CodexFulfillmentResult> {
  // 1. Check if CreditTopupOrder exists
  let topupOrder = await prisma.creditTopupOrder.findUnique({
    where: { orderId },
    include: {
      binding: true,
      order: {
        include: {
          orderItems: {
            include: { product: true },
          },
        },
      },
    },
  });

  // If no CreditTopupOrder yet, check if this is an order for a Codex product from catalog
  if (!topupOrder) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        orderItems: {
          include: { product: true },
        },
      },
    });

    if (!order) {
      return {
        success: false,
        status: "SKIPPED",
        error: "Order not found",
      };
    }

    if (order.status !== "PAID") {
      return {
        success: false,
        status: "SKIPPED",
        error: `Order status is ${order.status}; only PAID orders can be fulfilled`,
      };
    }

    const codexItems = order.orderItems.filter((item) =>
      isCodexProduct(item.product)
    );

    if (codexItems.length === 0) {
      return {
        success: false,
        status: "SKIPPED",
        error: "Not a codex order",
      };
    }

    const primaryCodexItem = codexItems[0];
    const primaryTitle = primaryCodexItem.product?.title || "API Codex Credit";

    // Determine total creditUsd explicitly — NEVER silently default unknown SKUs to $10
    let totalCreditUsd = 0;
    for (const item of codexItems) {
      if (!item.product) continue;
      const match =
        item.product.title.match(/(?:\$\s*(\d+)|(\d+)\s*\$)\s*Credit/i) ||
        item.product.slug.match(/(\d+)(?:-credit|usd)/i);
      const matchedNum = match?.[1] || match?.[2];
      if (!match || !matchedNum) {
        const errorMsg = `Không thể xác định gói USD Credit từ sản phẩm "${item.product.title}".`;
        await prisma.order.update({
          where: { id: orderId },
          data: { upstreamStatus: UpstreamStatus.FAILED, upstreamError: errorMsg },
        });
        return { success: false, status: "FAILED", error: errorMsg };
      }
      const unitCredit = Number(matchedNum);
      if (!Number.isFinite(unitCredit) || unitCredit <= 0) {
        return { success: false, status: "FAILED", error: "Invalid creditUsd unit amount" };
      }
      const qty = Math.max(1, item.quantity || 1);
      totalCreditUsd += unitCredit * qty;
    }

    const creditUsd = totalCreditUsd;
    const quotaUnits = ModelApiService.usdToQuota(creditUsd);

    // Prioritize item-level customerNote so Account Upgrade credentials from another cart item
    // NEVER leak into ModelAPI key names!
    const codexSourceNote =
      (primaryCodexItem.customerNote && primaryCodexItem.customerNote.trim()) ||
      (order.orderItems.length === 1 && order.customerNote ? order.customerNote.trim() : "") ||
      "";
    const requestedBindingId = extractTopupBindingId(codexSourceNote);
    const customerKeyMatch = codexSourceNote.match(/sk-[a-zA-Z0-9_\-]{10,}/);
    let resolvedBindingId: string | null = null;

    if (requestedBindingId) {
      const ownedBinding = order.userId
        ? await prisma.customerApiKeyBinding.findFirst({
            where: { id: requestedBindingId, userId: order.userId },
          })
        : null;
      if (!ownedBinding) {
        const errorMsg = "API Key đã chọn không tồn tại hoặc không thuộc tài khoản của bạn.";
        await prisma.order.update({
          where: { id: orderId },
          data: { upstreamStatus: UpstreamStatus.FAILED, upstreamError: errorMsg },
        });
        dispatchCodexFailureAlert(order.orderCode, primaryTitle, errorMsg);
        return {
          success: false,
          status: "FAILED",
          error: errorMsg,
        };
      }
      resolvedBindingId = ownedBinding.id;
    } else if (customerKeyMatch) {
      const providedKey = customerKeyMatch[0].trim();
      const verifyRes = await ModelApiService.verifyCustomerKey(providedKey);
      if (verifyRes.valid && verifyRes.tokenId) {
        const fp = computeKeyFingerprint(providedKey);
        let binding = await prisma.customerApiKeyBinding.findUnique({
          where: { keyFingerprint: fp },
        });
        if (!binding) {
          binding = await prisma.customerApiKeyBinding.create({
            data: {
              upstreamTokenId: verifyRes.tokenId,
              keyFingerprint: fp,
              maskedKey: maskApiKey(providedKey),
              keyName: verifyRes.name || "API Key của bạn",
              userId: order.userId || null,
              guestEmail: order.customerEmail || null,
              status: "ACTIVE",
              lastSyncedAt: new Date(),
            },
          });
        }
        resolvedBindingId = binding.id;
      } else {
        const errorMsg = `API Key khách hàng không hợp lệ trên upstream: ${verifyRes.error || "Không tìm thấy hoặc đã bị vô hiệu hóa"}`;
        await prisma.order.update({
          where: { id: orderId },
          data: { upstreamStatus: UpstreamStatus.FAILED, upstreamError: errorMsg },
        });
        dispatchCodexFailureAlert(order.orderCode, primaryTitle, errorMsg);
        return {
          success: false,
          status: "FAILED",
          error: errorMsg,
        };
      }
    }

    // If still no binding, customer requested a brand new key -> create on ModelAPI
    let deliveredRawKey: string | null = null;
    let customKeyName = `KhoDEE_${order.orderCode}`;

    if (!resolvedBindingId) {
      if (codexSourceNote) {
        const usernameMatch =
          codexSourceNote.match(/(?:CREATE_NEW_KEY|NEW_KEY_USER|KEY_USERNAME|USERNAME):\s*([^\r\n|]+)/i);
        if (usernameMatch && usernameMatch[1]?.trim()) {
          customKeyName = usernameMatch[1].trim();
        } else if (
          codexSourceNote !== "CREATE_NEW_KEY" &&
          !codexSourceNote.startsWith("http") &&
          !codexSourceNote.includes("UPGRADE_ACCOUNT") &&
          !codexSourceNote.includes("|")
        ) {
          customKeyName = codexSourceNote;
        }
      }
      customKeyName = customKeyName.replace(/[\r\n\t]/g, "").trim().slice(0, 60);

      const createRes = await ModelApiService.createCustomerKey({
        creditUsd,
        guestEmail: order.customerEmail,
        userId: order.userId,
        name: customKeyName,
      });

      if (!createRes.success || !createRes.bindingId || !createRes.key) {
        const errorMsg = createRes.error || "Không thể tự động khởi tạo API Key Codex mới";
        await prisma.order.update({
          where: { id: orderId },
          data: { upstreamStatus: UpstreamStatus.FAILED, upstreamError: errorMsg },
        });
        dispatchCodexFailureAlert(order.orderCode, primaryTitle, errorMsg);
        return {
          success: false,
          status: "FAILED",
          error: errorMsg,
        };
      }

      resolvedBindingId = createRes.bindingId;
      deliveredRawKey = createRes.key;
    }

    // Create linked CreditTopupOrder
    topupOrder = await prisma.creditTopupOrder.create({
      data: {
        orderId,
        bindingId: resolvedBindingId,
        creditUsd,
        quotaUnits,
        status: deliveredRawKey ? "COMPLETED" : "PENDING",
        completedAt: deliveredRawKey ? new Date() : null,
      },
      include: {
        binding: true,
        order: {
          include: {
            orderItems: {
              include: { product: true },
            },
          },
        },
      },
    });

    // If new key was created, record delivery and complete order
    if (deliveredRawKey) {
      const secretContent = deliveredRawKey;

      await prisma.productItem.create({
        data: {
          productId: primaryCodexItem.productId,
          secretContent,
          status: ItemStatus.SOLD,
          orderId,
        },
      });

      await prisma.order.update({
        where: { id: orderId },
        data: {
          upstreamStatus: UpstreamStatus.COMPLETED,
          upstreamError: null,
        },
      });

      if (process.env.NODE_ENV !== "test" && !process.env.VITEST) {
        await syncSnapshotAndNotifyCodexLowBalance({
          orderCode: order.orderCode,
          creditUsd,
          maskedKey: maskApiKey(deliveredRawKey),
          actionLabel: "Tạo Key Codex mới",
        }).catch((err) => console.warn("[CodexBalanceCheck] Post-create check err:", err?.message || err));
      }

      return {
        success: true,
        status: "COMPLETED",
        deliveredKey: deliveredRawKey,
      };
    }
  }

  // 2. Verify order is PAID before crediting quota
  if (topupOrder.order.status !== "PAID") {
    return {
      success: false,
      status: "SKIPPED",
      error: `Order status is ${topupOrder.order.status}; only PAID orders can be fulfilled`,
    };
  }

  // 3. Atomic concurrency lock: NEVER let a second worker fall through when status is PROCESSING!
  const lockResult = await prisma.creditTopupOrder.updateMany({
    where: {
      orderId,
      status: { in: ["PENDING", "RECONCILE_REQUIRED"] },
    },
    data: {
      status: "PROCESSING",
    },
  });

  if (lockResult.count === 0) {
    return {
      success: topupOrder.status === "COMPLETED",
      status: topupOrder.status,
      error:
        topupOrder.status === "COMPLETED"
          ? undefined
          : `Order is already in ${topupOrder.status} status`,
    };
  }

  // 3. Topup quota to existing key via ModelApiService.applyQuotaTopup
  if (!topupOrder.binding) {
    const errorMsg = "Customer API key binding not found for order";
    await prisma.creditTopupOrder.update({
      where: { orderId },
      data: { status: "FAILED", errorMessage: errorMsg },
    });
    await prisma.order.update({
      where: { id: orderId },
      data: { upstreamStatus: UpstreamStatus.FAILED, upstreamError: errorMsg },
    });
    return {
      success: false,
      status: "FAILED",
      error: errorMsg,
    };
  }

  try {
    const topupResult = await ModelApiService.applyQuotaTopup({
      bindingId: topupOrder.bindingId,
      orderId: topupOrder.orderId,
      creditUsd: topupOrder.creditUsd,
      upstreamTokenId: topupOrder.binding.upstreamTokenId,
      performedBy: "SYSTEM",
    });

    if (topupResult.success) {
      await prisma.creditTopupOrder.update({
        where: { id: topupOrder.id },
        data: {
          status: "COMPLETED",
          completedAt: new Date(),
          errorMessage: null,
        },
      });

      await prisma.order.update({
        where: { id: orderId },
        data: {
          upstreamStatus: UpstreamStatus.COMPLETED,
          upstreamError: null,
        },
      });

      // Record delivered ProductItem for customer view
      const firstProductId = topupOrder.order?.orderItems?.[0]?.productId;
      if (firstProductId) {
        await prisma.productItem.create({
          data: {
            productId: firstProductId,
            secretContent: `✅ Đã nạp thành công $${topupOrder.creditUsd} vào API Key: ${topupOrder.binding.maskedKey} (+${topupOrder.quotaUnits.toLocaleString("vi-VN")} quota points). Bạn có thể tiếp tục sử dụng ngay!`,
            status: ItemStatus.SOLD,
            orderId: orderId,
          },
        });
      }

      if (process.env.NODE_ENV !== "test" && !process.env.VITEST) {
        await syncSnapshotAndNotifyCodexLowBalance({
          orderCode: topupOrder.order.orderCode,
          creditUsd: topupOrder.creditUsd,
          maskedKey: topupOrder.binding.maskedKey,
          actionLabel: "Nạp thêm Key Codex",
        }).catch((err) => console.warn("[CodexBalanceCheck] Post-topup check err:", err?.message || err));
      }

      return {
        success: true,
        status: "COMPLETED",
        discrepancyDelta: topupResult.discrepancyDelta,
      };
    } else {
      const finalStatus = "RECONCILE_REQUIRED";

      await prisma.creditTopupOrder.update({
        where: { id: topupOrder.id },
        data: {
          status: finalStatus,
          errorMessage: topupResult.error,
        },
      });

      await prisma.order.update({
        where: { id: orderId },
        data: {
          upstreamStatus: UpstreamStatus.FAILED,
          upstreamError: topupResult.error,
        },
      });
      dispatchCodexFailureAlert(
        topupOrder.order.orderCode,
        topupOrder.order.orderItems?.[0]?.product?.title || "API Codex Credit",
        topupResult.error || "Lỗi nạp hạn mức API Codex"
      );

      return {
        success: false,
        status: finalStatus,
        error: topupResult.error,
        discrepancyDelta: topupResult.discrepancyDelta,
      };
    }
  } catch (err: any) {
    const errorMsg = err?.message || "Unexpected error during topup fulfillment";
    await prisma.creditTopupOrder.update({
      where: { id: topupOrder.id },
      data: {
        status: "FAILED",
        errorMessage: errorMsg,
      },
    });

    await prisma.order.update({
      where: { id: orderId },
      data: {
        upstreamStatus: UpstreamStatus.FAILED,
        upstreamError: errorMsg,
      },
    });
    dispatchCodexFailureAlert(
      topupOrder.order.orderCode,
      topupOrder.order.orderItems?.[0]?.product?.title || "API Codex Credit",
      errorMsg
    );

    return {
      success: false,
      status: "FAILED",
      error: errorMsg,
    };
  }
}

/**
 * Retries a failed or reconcile-required Codex Credit order.
 */
export async function retryCodexCreditOrder(
  orderId: string,
  performedBy: string = "OWNER"
): Promise<CodexFulfillmentResult> {
  const existing = await prisma.creditTopupOrder.findUnique({
    where: { orderId },
    include: { binding: true, order: true },
  });

  if (!existing) {
    return {
      success: false,
      status: "SKIPPED",
      error: "Not a codex credit order",
    };
  }

  if (existing.order.status !== "PAID") {
    return {
      success: false,
      status: "SKIPPED",
      error: `Cannot retry unpaid order (${existing.order.status})`,
    };
  }

  // Guard against blind double-crediting: if a CreditLedger entry already exists for this topupOrderId,
  // mark COMPLETED instead of adding USD a second time!
  const existingLedger = await prisma.creditLedger.findFirst({
    where: { topupOrderId: existing.id },
  });
  if (existingLedger) {
    await prisma.creditTopupOrder.update({
      where: { id: existing.id },
      data: { status: "COMPLETED", completedAt: new Date(), errorMessage: null },
    });
    await prisma.order.update({
      where: { id: orderId },
      data: { upstreamStatus: UpstreamStatus.COMPLETED, upstreamError: null },
    });
    return {
      success: true,
      status: "COMPLETED",
      discrepancyDelta: existingLedger.discrepancyDelta,
    };
  }

  const resetResult = await prisma.creditTopupOrder.updateMany({
    where: {
      orderId,
      status: { in: ["FAILED", "RECONCILE_REQUIRED"] },
    },
    data: {
      status: "PENDING",
      retryCount: { increment: 1 },
    },
  });

  if (resetResult.count === 0) {
    return {
      success: existing.status === "COMPLETED",
      status: existing.status,
      error: `Cannot retry order in ${existing.status} status`,
    };
  }

  return fulfillCodexCreditOrder(orderId);
}
