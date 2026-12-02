import { prisma, FulfillmentType } from "@/lib/prisma";
import { getSupplierAdapter } from "@/services/suppliers/adapter.registry";
import {
  fetchLiveSocialMetric,
  type LiveSocialMetricResult,
} from "@/services/social-metrics.service";

export type BuffStage =
  | "RECEIVED"
  | "INITIALIZING"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "PARTIAL"
  | "CANCELLED"
  | "FAILED";

export interface BuffProgressResult {
  orderCode: string;
  isBuffOrder: boolean;
  status?: BuffStage;
  statusLabel?: string;
  targetLink?: string;
  totalQuantity?: number;
  startCount?: number;
  hasStartCount?: boolean;
  remains?: number;
  deliveredCount?: number;
  progressPercent?: number;
  currentCount?: number;
  targetCount?: number;
  metricSource?: string;
  metricSourceLabel?: string;
  serviceName?: string;
  providerName?: string;
  serverOrderId?: string;
  createdAt?: string;
  lastUpdated?: string;
  error?: string;
}

export const STAGE_LABELS: Record<BuffStage, string> = {
  RECEIVED: "Đang tiếp nhận đơn",
  INITIALIZING: "Đang kết nối & quét số gốc",
  IN_PROGRESS: "Đang tăng tương tác",
  COMPLETED: "Đã hoàn thành 100%",
  PARTIAL: "Hoàn tất một phần (Đã hoàn lại phần chưa chạy)",
  CANCELLED: "Đã hủy đơn",
  FAILED: "Lỗi kết nối máy chủ",
};

/**
 * Accurately calculate stage, delivered count, remains, and progress percent
 * combining upstream supplier status with optional direct live social metrics.
 */
export function computeBuffMetrics(params: {
  totalQuantity: number;
  rawStatus?: string;
  serverStartCount?: number;
  serverRemains?: number;
  baselineStartCount?: number;
  liveCurrentCount?: number;
}): {
  stage: BuffStage;
  startCount: number;
  hasStartCount: boolean;
  remains: number;
  deliveredCount: number;
  progressPercent: number;
  currentCount?: number;
  targetCount?: number;
} {
  const {
    totalQuantity,
    rawStatus = "",
    serverStartCount,
    serverRemains,
    baselineStartCount,
    liveCurrentCount,
  } = params;
  const normStatus = rawStatus.toUpperCase().trim();
  const safeTotal = Math.max(1, totalQuantity);

  const validServerStart =
    serverStartCount !== undefined &&
    !isNaN(serverStartCount) &&
    serverStartCount > 0
      ? serverStartCount
      : undefined;
  const validBaseline =
    baselineStartCount !== undefined &&
    !isNaN(baselineStartCount) &&
    baselineStartCount >= 0
      ? baselineStartCount
      : undefined;

  const startCount = validServerStart ?? validBaseline ?? 0;
  const hasStartCount =
    validServerStart !== undefined ||
    validBaseline !== undefined ||
    normStatus === "COMPLETED" ||
    normStatus === "SUCCESS";

  const hasLiveCount =
    liveCurrentCount !== undefined &&
    !isNaN(liveCurrentCount) &&
    liveCurrentCount >= 0;

  const liveDelivered =
    hasLiveCount && validBaseline !== undefined
      ? Math.max(0, Math.min(safeTotal, liveCurrentCount! - validBaseline))
      : hasLiveCount && validServerStart !== undefined
      ? Math.max(0, Math.min(safeTotal, liveCurrentCount! - validServerStart))
      : 0;

  // 1. Order is COMPLETED
  if (normStatus === "COMPLETED" || normStatus === "SUCCESS") {
    const computedCurrent = hasStartCount ? startCount + safeTotal : undefined;
    return {
      stage: "COMPLETED",
      startCount,
      hasStartCount: true,
      remains: 0,
      deliveredCount: safeTotal,
      progressPercent: 100,
      currentCount: computedCurrent,
      targetCount: computedCurrent,
    };
  }

  // 2. Order is CANCELLED
  if (normStatus === "CANCELLED" || normStatus === "CANCELED") {
    return {
      stage: "CANCELLED",
      startCount,
      hasStartCount: validServerStart !== undefined || validBaseline !== undefined,
      remains: safeTotal,
      deliveredCount: 0,
      progressPercent: 0,
      currentCount: startCount > 0 ? startCount : undefined,
      targetCount: startCount > 0 ? startCount + safeTotal : undefined,
    };
  }

  // 3. Order is PARTIAL
  if (normStatus === "PARTIAL") {
    const remains =
      serverRemains !== undefined && !isNaN(serverRemains)
        ? Math.min(safeTotal, Math.max(0, serverRemains))
        : 0;
    const deliveredCount = Math.max(0, Math.min(safeTotal, safeTotal - remains));
    const progressPercent = Math.min(
      100,
      Math.max(0, Math.round((deliveredCount / safeTotal) * 100))
    );
    return {
      stage: "PARTIAL",
      startCount,
      hasStartCount: true,
      remains,
      deliveredCount,
      progressPercent,
      currentCount: hasStartCount ? startCount + deliveredCount : undefined,
      targetCount: hasStartCount ? startCount + safeTotal : undefined,
    };
  }

  // Compute server-reported delivered count
  const hacktimDelivered =
    serverRemains !== undefined && !isNaN(serverRemains) && serverRemains > 0
      ? Math.max(0, Math.min(safeTotal, safeTotal - Math.min(safeTotal, serverRemains)))
      : normStatus === "IN_PROGRESS" &&
        validServerStart !== undefined &&
        serverRemains === 0
      ? safeTotal
      : 0;

  const combinedDelivered = Math.min(
    safeTotal,
    Math.max(hacktimDelivered, liveDelivered)
  );

  // 4. Order is PENDING or INITIALIZING
  // Note: SMM panels return remains: 0 and start_count: 0 while queued/Pending.
  // However, if direct live probing already sees metrics rising above baseline, promote straight to IN_PROGRESS!
  if (
    normStatus === "PENDING" ||
    normStatus === "INITIALIZING" ||
    normStatus === "WAITING"
  ) {
    if (liveDelivered > 0) {
      const progressPercent = Math.min(
        99,
        Math.max(1, Math.round((combinedDelivered / safeTotal) * 100))
      );
      return {
        stage: "IN_PROGRESS",
        startCount,
        hasStartCount: true,
        remains: Math.max(0, safeTotal - combinedDelivered),
        deliveredCount: combinedDelivered,
        progressPercent,
        currentCount: Math.max(startCount + combinedDelivered, liveCurrentCount ?? 0),
        targetCount: startCount + safeTotal,
      };
    }

    if (validBaseline !== undefined) {
      return {
        stage: "INITIALIZING",
        startCount: validBaseline,
        hasStartCount: true,
        remains: safeTotal,
        deliveredCount: 0,
        progressPercent: 0,
        currentCount: liveCurrentCount ?? validBaseline,
        targetCount: validBaseline + safeTotal,
      };
    }

    return {
      stage: "INITIALIZING",
      startCount: 0,
      hasStartCount: false,
      remains: safeTotal,
      deliveredCount: 0,
      progressPercent: 0,
      currentCount: undefined,
      targetCount: undefined,
    };
  }

  // 5. Order is IN_PROGRESS / PROCESSING
  if (combinedDelivered > 0) {
    const remains = Math.max(0, safeTotal - combinedDelivered);
    const progressPercent = Math.min(
      99,
      Math.max(1, Math.round((combinedDelivered / safeTotal) * 100))
    );
    return {
      stage: "IN_PROGRESS",
      startCount,
      hasStartCount,
      remains,
      deliveredCount: combinedDelivered,
      progressPercent,
      currentCount: hasStartCount
        ? Math.max(startCount + combinedDelivered, liveCurrentCount ?? 0)
        : undefined,
      targetCount: hasStartCount ? startCount + safeTotal : undefined,
    };
  }

  if (validServerStart === undefined && validBaseline === undefined) {
    // Still awaiting baseline count from platform or supplier
    return {
      stage: normStatus === "IN_PROGRESS" ? "IN_PROGRESS" : "INITIALIZING",
      startCount: 0,
      hasStartCount: normStatus === "IN_PROGRESS",
      remains: safeTotal,
      deliveredCount: 0,
      progressPercent: 0,
      currentCount: undefined,
      targetCount: undefined,
    };
  }

  return {
    stage: "IN_PROGRESS",
    startCount,
    hasStartCount: true,
    remains: safeTotal,
    deliveredCount: 0,
    progressPercent: 0,
    currentCount: liveCurrentCount ?? startCount,
    targetCount: startCount + safeTotal,
  };
}

export async function getBuffProgress(orderCode: string): Promise<BuffProgressResult> {
  const order = await prisma.order.findUnique({
    where: { orderCode },
    include: {
      orderItems: {
        include: {
          product: {
            include: {
              supplierMapping: {
                include: {
                  supplier: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!order) {
    return {
      orderCode,
      isBuffOrder: false,
      error: "Không tìm thấy đơn hàng",
    };
  }

  // Find dropship buff item
  const buffItem = order.orderItems.find((item) => {
    const supp = item.product?.supplierMapping?.supplier;
    return (
      item.product?.fulfillmentType === FulfillmentType.API_DROPSHIP &&
      supp &&
      supp.isActive !== false
    );
  });

  if (!buffItem || !buffItem.product?.supplierMapping?.supplier) {
    return {
      orderCode,
      isBuffOrder: false,
    };
  }

  const supplier = buffItem.product.supplierMapping.supplier;
  const adapter = getSupplierAdapter(supplier.type);

  if (typeof adapter.checkOrderStatus !== "function") {
    return {
      orderCode,
      isBuffOrder: false,
    };
  }

  const totalQuantity = buffItem.quantity;
  const serviceName = buffItem.product.title;
  const productSlug = buffItem.product.slug;
  const providerName = "Máy chủ cấp phát KhoDEE";
  const targetLink = order.customerNote || undefined;
  const serverOrderId = order.upstreamOrderId || undefined;
  const createdAt = order.createdAt.toISOString();
  const lastUpdated = new Date().toISOString();

  const storedBaseline =
    typeof (order as any).buffStartCount === "number"
      ? ((order as any).buffStartCount as number)
      : undefined;
  const storedSource =
    typeof (order as any).buffBaselineSource === "string"
      ? ((order as any).buffBaselineSource as string)
      : undefined;

  const shouldProbeLive =
    order.status === "PAID" && Boolean(targetLink && /^https?:\/\//i.test(targetLink));

  const liveProbePromise: Promise<LiveSocialMetricResult | null> = shouldProbeLive
    ? fetchLiveSocialMetric({
        targetLink,
        productTitle: serviceName,
        productSlug,
        maxWaitMs: 450,
        onResolved:
          storedBaseline === undefined &&
          typeof (prisma.order as any).updateMany === "function"
            ? async (metric) => {
                await prisma.order
                  .updateMany({
                    where: { id: order.id, buffStartCount: null },
                    data: {
                      buffStartCount: metric.count,
                      buffBaselineSource: metric.source,
                    },
                  })
                  .catch(() => {});
              }
            : undefined,
      }).catch(() => null)
    : Promise.resolve(null);

  // If server order has not been placed yet, still scan live social baseline immediately
  if (!serverOrderId) {
    const liveRes = await liveProbePromise;
    const baseCount = storedBaseline ?? liveRes?.count;

    if (
      storedBaseline === undefined &&
      liveRes &&
      typeof (prisma.order as any).update === "function"
    ) {
      await prisma.order
        .update({
          where: { id: order.id },
          data: {
            buffStartCount: liveRes.count,
            buffBaselineSource: liveRes.source,
          },
        })
        .catch(() => {});
    }

    return {
      orderCode,
      isBuffOrder: true,
      status: "INITIALIZING",
      statusLabel: STAGE_LABELS.INITIALIZING,
      targetLink,
      totalQuantity,
      startCount: baseCount ?? 0,
      hasStartCount: baseCount !== undefined,
      remains: totalQuantity,
      deliveredCount: 0,
      progressPercent: 0,
      currentCount: liveRes?.count ?? baseCount,
      targetCount: baseCount !== undefined ? baseCount + totalQuantity : undefined,
      metricSource: liveRes?.source || storedSource,
      metricSourceLabel: liveRes?.sourceLabel,
      serviceName,
      providerName,
      createdAt,
      lastUpdated,
    };
  }

  try {
    const [statusRes, liveRes] = await Promise.all([
      adapter.checkOrderStatus(
        {
          baseUrl: supplier.baseUrl,
          apiKey: supplier.apiKey,
          apiSecret: supplier.apiSecret,
        },
        serverOrderId
      ),
      liveProbePromise,
    ]);

    const resolvedBaseline =
      storedBaseline ??
      (statusRes.success &&
      statusRes.startCount !== undefined &&
      statusRes.startCount > 0
        ? statusRes.startCount
        : liveRes?.count);

    // Save initial baseline once so every subsequent poll measures true net growth
    if (
      storedBaseline === undefined &&
      resolvedBaseline !== undefined &&
      typeof (prisma.order as any).update === "function"
    ) {
      await prisma.order
        .update({
          where: { id: order.id },
          data: {
            buffStartCount: resolvedBaseline,
            buffBaselineSource: liveRes?.source || supplier.code || supplier.type,
          },
        })
        .catch(() => {});
    }

    if (!statusRes.success) {
      const fallbackMetrics = computeBuffMetrics({
        totalQuantity,
        rawStatus: "Pending",
        baselineStartCount: resolvedBaseline,
        liveCurrentCount: liveRes?.count,
      });

      return {
        orderCode,
        isBuffOrder: true,
        status: fallbackMetrics.stage,
        statusLabel: STAGE_LABELS[fallbackMetrics.stage],
        targetLink,
        totalQuantity,
        startCount: fallbackMetrics.startCount,
        hasStartCount: fallbackMetrics.hasStartCount,
        remains: fallbackMetrics.remains,
        deliveredCount: fallbackMetrics.deliveredCount,
        progressPercent: fallbackMetrics.progressPercent,
        currentCount: fallbackMetrics.currentCount,
        targetCount: fallbackMetrics.targetCount,
        metricSource: liveRes?.source || storedSource,
        metricSourceLabel: liveRes?.sourceLabel,
        serviceName,
        providerName,
        serverOrderId,
        createdAt,
        lastUpdated,
      };
    }

    const metrics = computeBuffMetrics({
      totalQuantity,
      rawStatus: statusRes.status || statusRes.rawStatus || "",
      serverStartCount: statusRes.startCount,
      serverRemains: statusRes.remains,
      baselineStartCount: resolvedBaseline,
      liveCurrentCount: liveRes?.count,
    });

    return {
      orderCode,
      isBuffOrder: true,
      status: metrics.stage,
      statusLabel: STAGE_LABELS[metrics.stage] || STAGE_LABELS.IN_PROGRESS,
      targetLink,
      totalQuantity,
      startCount: metrics.startCount,
      hasStartCount: metrics.hasStartCount,
      remains: metrics.remains,
      deliveredCount: metrics.deliveredCount,
      progressPercent: metrics.progressPercent,
      currentCount: metrics.currentCount,
      targetCount: metrics.targetCount,
      metricSource: liveRes?.source || storedSource,
      metricSourceLabel: liveRes?.sourceLabel,
      serviceName,
      providerName,
      serverOrderId,
      createdAt,
      lastUpdated,
    };
  } catch (error) {
    return {
      orderCode,
      isBuffOrder: true,
      status: "IN_PROGRESS",
      statusLabel: STAGE_LABELS.IN_PROGRESS,
      targetLink,
      totalQuantity,
      startCount: storedBaseline ?? 0,
      hasStartCount: storedBaseline !== undefined,
      remains: totalQuantity,
      deliveredCount: 0,
      progressPercent: 0,
      serviceName,
      providerName,
      serverOrderId,
      createdAt,
      lastUpdated,
    };
  }
}
