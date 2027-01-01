"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { copyTextSafe } from "@/lib/clipboard";
import {
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Activity,
  TrendingUp,
  ExternalLink,
  Copy,
  Check,
  Clock,
  Layers,
  Zap,
  X,
} from "lucide-react";
import type { BuffProgressResult } from "@/services/buff-progress.service";

export interface BuffProgressCardProps {
  orderCode?: string;
  initialData?: BuffProgressResult;
}

/**
 * Returns strictly server delivered progress clamped to bounds.
 * No synthetic or fake simulated increments.
 */
export function calculateInterpolatedStep(
  _current: number,
  serverDelivered: number,
  total: number,
  _remains: number,
  status: string
): number {
  if (status === "COMPLETED") {
    return total;
  }
  if (status === "CANCELLED" || status === "FAILED") {
    return Math.min(total, Math.max(0, serverDelivered));
  }
  return Math.min(total, Math.max(0, serverDelivered));
}

/**
 * Smoothly rolls displayed numeric counters toward real backend values over ~650ms
 * without fabricating unverified progress.
 */
function useAnimatedNumber(target: number, durationMs = 650): number {
  const [display, setDisplay] = useState<number>(target);
  const currentRef = useRef<number>(target);

  useEffect(() => {
    const start = currentRef.current;
    if (start === target) return;

    if (typeof window === "undefined" || typeof requestAnimationFrame !== "function") {
      currentRef.current = target;
      setDisplay(target);
      return;
    }

    const startTime = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      const nextVal = Math.round(start + (target - start) * eased);
      currentRef.current = nextVal;
      setDisplay(nextVal);
      if (t < 1) {
        frameId = requestAnimationFrame(tick);
      } else {
        currentRef.current = target;
        setDisplay(target);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [target, durationMs]);

  return display;
}

export function getTimelineSteps(
  status: string,
  startCount?: number,
  _remains?: number,
  delivered?: number,
  hasBaselineConfirmed?: boolean
) {
  const isCompleted = status === "COMPLETED";
  const isCancelled = status === "CANCELLED" || status === "CANCELED";
  const isRunning =
    !isCancelled &&
    (status === "IN_PROGRESS" || (delivered !== undefined && delivered > 0));
  const hasNumericStart =
    (typeof startCount === "number" && startCount > 0) ||
    Boolean(hasBaselineConfirmed && typeof startCount === "number");
  const isStep2Done = isCompleted || hasNumericStart || isRunning;

  return [
    {
      id: 1,
      title: "Tiếp nhận đơn",
      desc: "Hệ thống xác thực liên kết mục tiêu",
      status: "done",
    },
    {
      id: 2,
      title: "Quét số lượng gốc",
      desc: isCancelled
        ? "Đơn bị máy chủ đối tác hủy hoặc từ chối"
        : hasNumericStart
        ? `Số gốc ban đầu: ${(startCount ?? 0).toLocaleString("vi-VN")}`
        : isCompleted
        ? "Đã xác nhận hoàn tất"
        : isRunning
        ? "Đã ghi nhận & vào luồng chạy"
        : "Đang kết nối & quét số lượng hiện tại",
      status: isStep2Done ? "done" : isCancelled ? "error" : "active",
    },
    {
      id: 3,
      title: "Đang đẩy tương tác",
      desc: isCancelled
        ? "Đã dừng phân bổ luồng"
        : delivered !== undefined && delivered > 0
        ? `Đã tăng thực tế: +${delivered.toLocaleString("vi-VN")}`
        : "Đang phân bổ luồng máy chủ",
      status: isCompleted ? "done" : isRunning ? "active" : "pending",
    },
    {
      id: 4,
      title: "Hoàn tất đơn hàng",
      desc: isCompleted
        ? "Đã giao đủ 100% số lượng"
        : isCancelled
        ? "Đã hủy đơn / hoàn lại tiền"
        : "Kiểm tra & chốt số lượng",
      status: isCompleted ? "done" : "pending",
    },
  ];
}

export default function BuffProgressCard({
  orderCode,
  initialData,
}: BuffProgressCardProps) {
  const [progress, setProgress] = useState<BuffProgressResult | null>(
    initialData || null
  );
  const [isLoading, setIsLoading] = useState<boolean>(!initialData);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date>(() => new Date());
  const [secondsAgo, setSecondsAgo] = useState<number>(0);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  const fetchProgress = useCallback(
    async (isManual = false) => {
      if (!orderCode) {
        setIsLoading(false);
        return;
      }
      if (isManual) setIsRefreshing(true);
      try {
        const res = await fetch(
          `/api/orders/${orderCode}/buff-progress?t=${Date.now()}`,
          {
            cache: "no-store",
            headers: {
              "Cache-Control": "no-cache",
              Pragma: "no-cache",
            },
          }
        );
        if (res.ok) {
          const data: BuffProgressResult = await res.json();
          setProgress(data);
          setLastSyncedAt(new Date());
          setSecondsAgo(0);
        }
      } catch (err) {
        console.error("Failed to fetch buff progress", err);
      } finally {
        setIsLoading(false);
        if (isManual) {
          setTimeout(() => setIsRefreshing(false), 350);
        }
      }
    },
    [orderCode]
  );

  // Initial fetch on mount when no initialData was passed
  useEffect(() => {
    if (!initialData) {
      fetchProgress(false);
    }
  }, [initialData, fetchProgress]);

  // Stable 4s live polling interval (never resets timer on every state update)
  const currentStatus = progress?.status;
  const isBuffOrder = progress?.isBuffOrder;
  useEffect(() => {
    if (
      isBuffOrder === false ||
      currentStatus === "COMPLETED" ||
      currentStatus === "CANCELLED"
    ) {
      return;
    }

    const pollInterval = setInterval(() => {
      fetchProgress(false);
    }, 4000);

    return () => clearInterval(pollInterval);
  }, [orderCode, isBuffOrder, currentStatus, fetchProgress]);

  // Seconds ago timer
  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsAgo(Math.floor((Date.now() - lastSyncedAt.getTime()) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [lastSyncedAt]);

  const handleCopyLink = (text?: string) => {
    if (!text) return;
    copyTextSafe(text);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // Hooks must always stay above early returns
  const total = progress?.totalQuantity || 1;
  const isCompleted = progress?.status === "COMPLETED";
  const isCancelled = progress?.status === "CANCELLED";
  const isRunning =
    !isCancelled &&
    (progress?.status === "IN_PROGRESS" || (progress?.deliveredCount || 0) > 0);

  const rawDelivered = isCompleted
    ? total
    : isCancelled
    ? 0
    : Math.min(total, progress?.deliveredCount || 0);
  const rawRemains = isCompleted
    ? 0
    : isCancelled
    ? total
    : progress?.remains !== undefined
    ? progress.remains
    : Math.max(0, total - rawDelivered);
  const rawPercent = isCompleted
    ? 100
    : isCancelled
    ? 0
    : Math.min(100, Math.max(0, Math.round((rawDelivered / total) * 100)));

  const hasBaseline = Boolean(
    progress?.hasStartCount ||
      (typeof progress?.startCount === "number" && progress.startCount > 0)
  );
  const baseStart = progress?.startCount ?? 0;
  const rawLiveChannelCount =
    progress?.currentCount !== undefined
      ? progress.currentCount
      : hasBaseline
      ? baseStart + rawDelivered
      : 0;

  const currentCount = useAnimatedNumber(rawDelivered);
  const remainsCount = useAnimatedNumber(rawRemains);
  const displayPercent = useAnimatedNumber(rawPercent);
  const animatedLiveChannelCount = useAnimatedNumber(rawLiveChannelCount);

  if (!orderCode || (!isLoading && (!progress || !progress.isBuffOrder))) {
    return null;
  }

  if (isLoading && !progress) {
    return (
      <div className="rounded-3xl border border-slate-200/90 dark:border-zinc-800/80 bg-white/95 dark:bg-[#0b0f19] p-6 sm:p-8 animate-pulse space-y-4">
        <div className="h-5 w-48 rounded-lg bg-slate-200 dark:bg-zinc-800" />
        <div className="h-3 w-full rounded-full bg-slate-200 dark:bg-zinc-800" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="h-16 rounded-2xl bg-slate-100 dark:bg-zinc-900" />
          <div className="h-16 rounded-2xl bg-slate-100 dark:bg-zinc-900" />
          <div className="h-16 rounded-2xl bg-slate-100 dark:bg-zinc-900" />
          <div className="h-16 rounded-2xl bg-slate-100 dark:bg-zinc-900" />
        </div>
      </div>
    );
  }

  const timelineSteps = getTimelineSteps(
    progress?.status || "INITIALIZING",
    progress?.startCount,
    progress?.remains,
    rawDelivered,
    progress?.hasStartCount
  );

  return (
    <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 dark:border-zinc-800/80 bg-white/95 dark:bg-[#0b0f19] p-6 sm:p-8 backdrop-blur-xl shadow-sm dark:shadow-none transition-all">
      {/* Ambient background glows */}
      <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-indigo-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -left-24 -bottom-24 h-64 w-64 rounded-full bg-emerald-500/10 blur-3xl" />

      {/* Header section with live indicator */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-zinc-800/80 pb-6">
        <div>
          <div className="flex flex-wrap items-center gap-2.5 mb-2">
            {isCompleted ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                HOÀN TẤT 100%
              </span>
            ) : isCancelled ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1 text-xs font-bold text-rose-600 dark:text-rose-400">
                <AlertCircle className="h-3.5 w-3.5" />
                ĐÃ HỦY ĐƠN (HOÀN TIỀN)
              </span>
            ) : isRunning ? (
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                TRỰC TIẾP (LIVE)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/40 bg-indigo-500/10 px-3 py-1 text-xs font-bold text-indigo-600 dark:text-indigo-300">
                <Clock className="h-3.5 w-3.5" />
                {progress?.statusLabel || "Đang khởi tạo luồng chạy"}
              </span>
            )}

            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              {progress?.metricSourceLabel ||
                progress?.providerName ||
                "Máy chủ cấp phát KhoDEE"}
            </span>
          </div>

          <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <span>Tiến Trình Chạy Dịch Vụ</span>
            <Zap className="h-5 w-5 text-amber-500 dark:text-amber-400" />
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400 mt-1 font-medium">
            {progress?.serviceName || "Gói dịch vụ tương tác mạng xã hội"}
          </p>
        </div>

        {/* Sync status & Manual refresh button */}
        <div className="flex items-center gap-3 self-start sm:self-auto">
          <div className="text-right text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">
            <div
              className={`font-medium flex items-center justify-end gap-1 ${
                isCancelled
                  ? "text-rose-500 dark:text-rose-400"
                  : "text-emerald-600 dark:text-emerald-400"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isCancelled
                    ? "bg-rose-500"
                    : "bg-emerald-500 animate-pulse"
                }`}
              />
              {isCancelled
                ? "Đã đồng bộ kết quả hủy"
                : isCompleted
                ? "Đã hoàn tất đồng bộ"
                : "Theo dõi live mỗi 4 giây"}
            </div>
            <div className="text-slate-500">
              {secondsAgo === 0 ? "Vừa xong" : `Cập nhật ${secondsAgo}s trước`}
            </div>
          </div>

          <button
            onClick={() => fetchProgress(true)}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-zinc-800/90 bg-slate-50 dark:bg-[#131926] hover:bg-slate-100 dark:hover:bg-[#1c2538] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-zinc-200 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
            title="Làm mới tiến trình ngay"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400 ${
                isRefreshing ? "animate-spin" : ""
              }`}
            />
            <span>{isRefreshing ? "Đang đồng bộ..." : "Làm mới"}</span>
          </button>
        </div>
      </div>

      {/* Cancelled Alert Banner if upstream cancelled */}
      {isCancelled && (
        <div className="relative z-10 my-5 rounded-2xl border border-rose-500/30 bg-rose-50 dark:bg-rose-950/40 p-4 text-xs text-rose-700 dark:text-rose-200">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold text-rose-800 dark:text-rose-300 text-sm">
                Máy chủ đối tác đã từ chối hoặc hủy đơn hàng
              </p>
              <p className="leading-relaxed">
                Nguyên nhân thường gặp: Tài khoản/bài viết đang bật{" "}
                <strong>Riêng tư (Private)</strong>, tên người dùng bị đổi hoặc
                server cụm bot đang bảo trì. Số tiền sẽ được hoàn trả đầy đủ
                hoặc hỗ trợ chuyển server khác.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Progress Bar & Percentage display */}
      <div className="relative z-10 py-6">
        <div className="flex items-end justify-between mb-2.5">
          <div className="space-y-0.5">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Tiến độ hoàn thành
            </span>
            <div className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 font-semibold tabular-nums">
              <span
                className={`font-bold ${
                  isCancelled
                    ? "text-rose-500 dark:text-rose-400"
                    : "text-emerald-600 dark:text-emerald-400"
                }`}
              >
                +{currentCount.toLocaleString("vi-VN")}
              </span>
              <span>/</span>
              <span>{total.toLocaleString("vi-VN")} lượt</span>
            </div>
          </div>

          <div className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-1 tabular-nums">
            <span
              className={
                isCancelled
                  ? "text-rose-500 dark:text-rose-400"
                  : "text-emerald-600 dark:text-emerald-400"
              }
            >
              {displayPercent}%
            </span>
          </div>
        </div>

        {/* Smooth Progress Track */}
        <div className="relative h-4 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800/80 p-0.5 border border-slate-300/70 dark:border-slate-700/60 shadow-inner">
          <div
            className={`relative h-full rounded-full transition-all duration-700 ease-out shadow-lg ${
              isCancelled
                ? "bg-rose-500/60 shadow-rose-500/20"
                : "bg-gradient-to-r from-emerald-500 via-teal-400 to-indigo-500 shadow-emerald-500/30"
            }`}
            style={{ width: `${displayPercent}%` }}
          >
            {!isCompleted && !isCancelled && (
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-pulse" />
            )}
          </div>
        </div>

        {/* Live Counter Bar - Visible as soon as baseline is scanned (even when baseStart === 0) */}
        {hasBaseline ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-500/20 bg-indigo-50/70 dark:bg-indigo-950/30 px-3.5 py-2 text-xs">
            <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
              <span className="h-2 w-2 rounded-full bg-indigo-500 animate-pulse" />
              <span>Số lượng hiện tại trên kênh:</span>
              <strong className="text-slate-950 dark:text-white font-mono font-bold text-sm tabular-nums">
                {animatedLiveChannelCount.toLocaleString("vi-VN")}
              </strong>
            </span>
            <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
              <span>Mục tiêu hoàn tất:</span>
              <strong className="text-emerald-600 dark:text-emerald-400 font-mono font-bold text-sm tabular-nums">
                {(
                  progress?.targetCount ?? baseStart + total
                ).toLocaleString("vi-VN")}
              </strong>
            </span>
          </div>
        ) : null}
      </div>

      {/* 4-Stat Metric Cards */}
      <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <div className="rounded-2xl border border-slate-200/90 dark:border-zinc-800/90 bg-slate-50/90 dark:bg-[#131926] p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1">
            <Activity className="h-3 w-3 text-sky-500 dark:text-sky-400" />
            <span>Số gốc quét được</span>
          </div>
          <div className="text-base sm:text-lg font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {hasBaseline ? (
              baseStart.toLocaleString("vi-VN")
            ) : isCompleted ? (
              <span className="text-emerald-600 dark:text-emerald-400 text-sm font-sans font-semibold">
                Đã đồng bộ
              </span>
            ) : isCancelled ? (
              <span className="text-rose-600 dark:text-rose-400 text-sm font-sans font-semibold">
                Đã hủy đơn
              </span>
            ) : isRunning ? (
              <span className="text-indigo-600 dark:text-indigo-400 text-sm font-sans font-semibold">
                Đã vào luồng
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-sans font-medium text-amber-600 dark:text-amber-300">
                <Clock className="h-3 w-3 text-amber-500 dark:text-amber-400" />
                Đang xếp hàng...
              </span>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 dark:border-zinc-800/90 bg-slate-50/90 dark:bg-[#131926] p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1">
            <TrendingUp className="h-3 w-3 text-emerald-500 dark:text-emerald-400" />
            <span>Đã tăng thực tế</span>
          </div>
          <div
            className={`text-base sm:text-lg font-mono font-bold tabular-nums ${
              isCancelled
                ? "text-slate-400 dark:text-slate-500"
                : "text-emerald-600 dark:text-emerald-400"
            }`}
          >
            +{currentCount.toLocaleString("vi-VN")}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 dark:border-zinc-800/90 bg-slate-50/90 dark:bg-[#131926] p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1">
            <Clock className="h-3 w-3 text-amber-500 dark:text-amber-400" />
            <span>Còn lại</span>
          </div>
          <div
            className={`text-base sm:text-lg font-mono font-bold tabular-nums ${
              isCancelled
                ? "text-slate-400 dark:text-slate-500"
                : "text-amber-600 dark:text-amber-300"
            }`}
          >
            {remainsCount.toLocaleString("vi-VN")}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 dark:border-zinc-800/90 bg-slate-50/90 dark:bg-[#131926] p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1">
            <Layers className="h-3 w-3 text-indigo-500 dark:text-indigo-400" />
            <span>Tổng yêu cầu</span>
          </div>
          <div className="text-base sm:text-lg font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {total.toLocaleString("vi-VN")}
          </div>
        </div>
      </div>

      {/* 4-Stage Stepper Timeline */}
      <div className="relative z-10 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-slate-50/80 dark:bg-slate-950/60 p-4 sm:p-5 mb-6">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-4 flex items-center gap-2 font-mono">
          <Zap className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
          <span>Tiến trình xử lý trên máy chủ</span>
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 sm:gap-2">
          {timelineSteps.map((step) => {
            const isStepDone = step.status === "done";
            const isStepActive = step.status === "active";
            const isStepError = step.status === "error";

            return (
              <div
                key={step.id}
                className="relative flex sm:flex-col items-start gap-3 sm:gap-2"
              >
                <div className="flex items-center gap-2">
                  <div
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-all ${
                      isStepDone
                        ? "bg-emerald-500 text-white dark:text-slate-950 shadow-md shadow-emerald-500/25"
                        : isStepError
                        ? "bg-rose-500 text-white shadow-md shadow-rose-500/25"
                        : isStepActive
                        ? "bg-indigo-600 text-white ring-4 ring-indigo-500/20 animate-pulse"
                        : "bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    {isStepDone ? (
                      <Check className="h-4 w-4" />
                    ) : isStepError ? (
                      <X className="h-4 w-4" />
                    ) : (
                      step.id
                    )}
                  </div>
                  <span
                    className={`text-xs font-bold ${
                      isStepDone
                        ? "text-slate-900 dark:text-white"
                        : isStepError
                        ? "text-rose-600 dark:text-rose-400"
                        : isStepActive
                        ? "text-indigo-600 dark:text-indigo-300"
                        : "text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    {step.title}
                  </span>
                </div>

                <div className="text-[11px] text-slate-600 dark:text-slate-400 pl-10 sm:pl-0">
                  {step.desc}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Target Link & Customer reassurance */}
      {progress?.targetLink && (
        <div className="relative z-10 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="overflow-hidden">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-0.5">
              Liên kết mục tiêu đang buff
            </span>
            <div className="text-xs text-indigo-600 dark:text-indigo-300 font-mono truncate max-w-lg">
              {progress.targetLink}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => handleCopyLink(progress.targetLink)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3 w-3 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400">Đã chép</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>Sao chép</span>
                </>
              )}
            </button>

            <a
              href={progress.targetLink}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/20 transition-colors"
            >
              <span>Xem liên kết</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      )}

      {/* Safety & Queue guarantee banner */}
      <div className="relative z-10 mt-4 text-center">
        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
          {isCancelled
            ? "Đơn hàng đã được máy chủ dừng xử lý an toàn. Vui lòng liên hệ hỗ trợ hoặc đặt lại đơn mới với tài khoản công khai."
            : "Hệ thống ghi nhận số gốc ngay khi lên đơn và đồng bộ trực tiếp mỗi 4 giây. Với các đơn chạy theo lô siêu tốc, chỉ số sẽ tự động cập nhật ngay khi nền tảng nhả thống kê."}
        </p>
      </div>
    </div>
  );
}
