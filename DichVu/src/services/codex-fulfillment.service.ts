import prisma from "@/lib/prisma";
import { ItemStatus, UpstreamStatus } from "@/lib/prisma";
import { ModelApiService } from "@/services/modelapi/modelapi.service";
import { computeKeyFingerprint, maskApiKey } from "@/lib/key-security";
import { extractTopupBindingId } from "@/lib/codex.constants";
import { isCodexCreditTopupProduct } from "@/lib/product-types";
import { notifyFulfillmentFailure } from "@/services/telegram-assistant/notification-dispatcher";

function dispatchCodexFailureAlert(orderCode: string, productTitle: string, reason: string) {
  if (process.env.NODE_ENV === "test" || process.env.VITEST) return;
  notifyFulfillmentFailure(orderCode, productTitle, reason).catch((err) =>
    console.error("[TelegramAssistant] notify codex failure err:", err)
  );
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

    // Determine total creditUsd by multiplying unit credit by quantity for all items
    let totalCreditUsd = 0;
    for (const item of codexItems) {
      if (!item.product) continue;
      let unitCredit = 10;
      const match =
        item.product.title.match(/(\d+)\s*\$\s*Credit/i) ||
        item.product.slug.match(/(\d+)(?:-credit|usd)/i);
      if (match && match[1]) {
        unitCredit = Number(match[1]);
      }
      const qty = Math.max(1, item.quantity || 1);
      totalCreditUsd += unitCredit * qty;
    }

    const creditUsd = totalCreditUsd > 0 ? totalCreditUsd : 10;
    const quotaUnits = ModelApiService.usdToQuota(creditUsd);

    // Check if customer selected a saved key binding or provided an existing API key in customerNote
    const requestedBindingId = extractTopupBindingId(order.customerNote);
    const customerKeyMatch = (order.customerNote || "").match(/sk-[a-zA-Z0-9_\-]{10,}/);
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
      if (order.customerNote) {
        const usernameMatch =
          order.customerNote.match(/(?:CREATE_NEW_KEY|NEW_KEY_USER|KEY_USERNAME|USERNAME):\s*([^\r\n|]+)/i);
        if (usernameMatch && usernameMatch[1]?.trim()) {
          customKeyName = usernameMatch[1].trim();
        } else {
          const trimmedNote = order.customerNote.trim();
          if (trimmedNote && trimmedNote !== "CREATE_NEW_KEY" && !trimmedNote.startsWith("http")) {
            customKeyName = trimmedNote;
          }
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

      return {
        success: true,
        status: "COMPLETED",
        deliveredKey: deliveredRawKey,
      };
    }
  }

  // 2. State transition: PENDING or RECONCILE_REQUIRED -> PROCESSING
  const lockResult = await prisma.creditTopupOrder.updateMany({
    where: {
      orderId,
      status: { in: ["PENDING", "RECONCILE_REQUIRED"] },
    },
    data: {
      status: "PROCESSING",
    },
  });

  if (lockResult.count === 0 && topupOrder.status !== "PROCESSING") {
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
    const existing = await prisma.creditTopupOrder.findUnique({
      where: { orderId },
    });
    if (!existing) {
      return {
        success: false,
        status: "SKIPPED",
        error: "Not a codex credit order",
      };
    }
    return {
      success: existing.status === "COMPLETED",
      status: existing.status,
      error: `Cannot retry order in ${existing.status} status`,
    };
  }

  return fulfillCodexCreditOrder(orderId);
}
