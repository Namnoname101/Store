"use client";

import React, { useState, useEffect, useMemo } from "react";
import { copyTextSafe } from "@/lib/clipboard";
import Link from "next/link";
import {
  Download,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  MessageCircle,
  PhoneCall,
  Send,
  HelpCircle,
  Layers,
  Loader2,
  Clock,
  AlertCircle,
  Terminal,
  Laptop,
  Code2,
  ArrowRight,
  Sparkles,
  Activity,
  Eye,
  EyeOff,
  Mail,
} from "lucide-react";
import type { Product } from "@prisma/client";
import { isCodexCreditTopupProduct } from "@/lib/product-types";
import { playSuccessChime } from "@/lib/sound";
import ClaudeApiGuideHub from "@/components/ClaudeApiGuideHub";
import CodexApiGuideHub from "@/components/CodexApiGuideHub";
import GeminiProUpgradeCelebrationHub from "@/components/GeminiProUpgradeCelebrationHub";
import YoutubePremiumCelebrationHub from "@/components/YoutubePremiumCelebrationHub";
import { saveRecentOrder } from "@/lib/order-storage";
import BuffProgressCard from "@/components/BuffProgressCard";
import type { BuffProgressResult } from "@/services/buff-progress.service";
import BrandLogo from "@/components/BrandLogo";
import {
  InstructionGuide,
  resolveProductInstruction,
} from "@/lib/product-guides";
import { isAccountUpgradeProduct } from "@/lib/account-upgrade";
import {
  extractInviteEmailFromNote,
  isSlotEmailInviteProduct,
} from "@/lib/slot-invite";

import {
  parseSecretItem,
  type SecretDeliveryMode,
} from "@/lib/secret-delivery-parser";

export { parseSecretItem };
export type { InstructionGuide };

function getDeliveryModeBadgeLabel(mode: SecretDeliveryMode): string | null {
  switch (mode) {
    case "ACCOUNT_PASSWORD_WEB_OTP":
      return "TK + Mật khẩu + Web OTP";
    case "ACCOUNT_WEB_OTP":
      return "Đăng nhập qua Web OTP";
    case "ACCOUNT_2FA":
      return "Tài khoản + 2FA";
    case "ACCOUNT_FULL_MAIL":
      return "Tài khoản + Full Mail OTP";
    case "ACCOUNT_PIN_PROFILE":
      return "Tài khoản + Hồ sơ / PIN";
    case "ACCOUNT_TOKEN_COOKIE":
      return "Tài khoản + Token/Cookie";
    case "ACCOUNT_PASSWORD":
      return "Tài khoản + Mật khẩu";
    case "CLAIM_LINK":
      return "Link kích hoạt";
    case "API_OR_LICENSE_KEY":
      return "Key / API Token";
    default:
      return null;
  }
}

export function getProductInstructions(
  type: string,
  title?: string,
  rawSecret?: string,
  slug?: string
): InstructionGuide {
  return resolveProductInstruction({ slug, title, type, rawSecret });
}

export function maskSecret(content: string, type?: string): string {
  if (!content) return "";
  if (content.startsWith("sk-")) {
    const prefix = content.slice(0, 7);
    const suffix = content.slice(-4);
    return `${prefix}••••••••••••••••••••${suffix}`;
  }
  if (type === "ACCOUNT" || content.includes("|")) {
    return "••••••••••••••••";
  }
  if (content.length > 10) {
    return `${content.slice(0, 4)}-•••••-•••••-${content.slice(-4)}`;
  }
  return "••••••••••••";
}

export interface SecretDisplayProps {
  orderCode?: string;
  upstreamStatus?: string;
  refundInfo?: string | null;
  accessToken?: string | null;
  initialBuffProgress?: BuffProgressResult;
  deliveredItems: Array<{
    id: string;
    productId: string;
    secretContent?: string;
    status: string;
  }>;
  orderItems: Array<{
    id: string;
    productId: string;
    price: number;
    quantity: number;
    customerNote?: string | null;
    product: Partial<Product>;
  }>;
  paidAt?: string | Date | null;
  createdAt?: string | Date | null;
  customerEmail?: string | null;
  customerNote?: string | null;
}

export default function SecretDisplay({
  orderCode,
  upstreamStatus,
  refundInfo,
  accessToken,
  initialBuffProgress,
  deliveredItems,
  orderItems,
  paidAt,
  createdAt,
  customerEmail,
  customerNote,
}: SecretDisplayProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState<boolean>(false);
  const [activeEnvTab, setActiveEnvTab] = useState<"cursor" | "vscode" | "cli">("cursor");

  const [orderPaidAt, setOrderPaidAt] = useState<string | Date | null>(paidAt || null);
  const [orderCreatedAt, setOrderCreatedAt] = useState<string | Date | null>(createdAt || null);
  const [canRefund, setCanRefund] = useState<boolean>(false);
  const [countdownRemaining, setCountdownRemaining] = useState<number>(0);

  const [currentUpstreamStatus, setCurrentUpstreamStatus] = useState<
    string | undefined
  >(upstreamStatus);
  const [currentRefundInfo, setCurrentRefundInfo] = useState<any>(() => {
    if (refundInfo) {
      try {
        return typeof refundInfo === "string"
          ? JSON.parse(refundInfo)
          : refundInfo;
      } catch {
        return { raw: refundInfo };
      }
    }
    return null;
  });

  // Filter out any leaked system error notices so customers never see raw balance or bot errors
  const validDeliveredItems = useMemo(() => {
    return (deliveredItems || []).filter((item) => {
      const c = item.secretContent || "";
      const isError =
        c.includes("❌") ||
        /(?:số dư|ví)[^.]*không đủ/i.test(c) ||
        /(?:thất bại|lỗi kết nối|nạp thêm tiền)/i.test(c);
      return !isError && c.trim().length > 0;
    });
  }, [deliveredItems]);

  const isYoutubeOrder = Boolean(
    orderItems?.some((item) => {
      const slug = (item.product?.slug || "").toLowerCase();
      const title = (item.product?.title || "").toLowerCase();
      return slug.includes("youtube") || title.includes("youtube");
    })
  );

  const isSlotInviteOrder = !isYoutubeOrder && Boolean(
    orderItems?.some((item) =>
      isSlotEmailInviteProduct({
        slug: item.product?.slug,
        title: item.product?.title,
      })
    )
  );

  const isGeminiSlotOrder =
    isSlotInviteOrder &&
    Boolean(
      orderItems?.some(
        (item) =>
          (item.product?.slug || "").toLowerCase().includes("gemini") ||
          (item.product?.title || "").toLowerCase().includes("gemini")
      )
    );

  const slotInviteEmail = isSlotInviteOrder
    ? extractInviteEmailFromNote(
        customerNote || orderItems?.find((i) => i.customerNote)?.customerNote,
        customerEmail
      )
    : null;

  const isGeminiUpgradeOrder = !isYoutubeOrder && !isSlotInviteOrder && Boolean(
    orderItems?.some((item) =>
      isAccountUpgradeProduct({
        slug: item.product?.slug,
        title: item.product?.title,
      })
    )
  );

  const isWaitingManual =
    currentUpstreamStatus === "PENDING_MANUAL" ||
    currentUpstreamStatus === "AWAITING_SUPPLIER_PAYMENT";

  // Fulfillment window countdown (60 minutes for Family/mail upgrade or manual queue, 30 minutes otherwise)
  useEffect(() => {
    const waitWindowMs =
      isGeminiUpgradeOrder || isGeminiSlotOrder || isWaitingManual
        ? 60 * 60 * 1000
        : 30 * 60 * 1000;
    const updateCountdown = () => {
      const refTime = orderPaidAt || orderCreatedAt;
      if (!refTime) return;
      const startTime = new Date(refTime).getTime();
      const elapsed = Date.now() - startTime;
      const remainingSec = Math.max(0, Math.ceil((waitWindowMs - elapsed) / 1000));
      setCountdownRemaining(remainingSec);
      setCanRefund(!isWaitingManual && remainingSec <= 0);
    };

    if (validDeliveredItems && validDeliveredItems.length > 0) return;
    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [orderPaidAt, orderCreatedAt, isGeminiUpgradeOrder, isGeminiSlotOrder, isWaitingManual]);

  const isBuffService =
    !isYoutubeOrder &&
    !isGeminiUpgradeOrder &&
    !isSlotInviteOrder &&
    Boolean(
      orderItems?.some(
        (item) =>
          (item.product?.fulfillmentType && item.product.fulfillmentType !== "LOCAL_STOCK") ||
          (item.product as any)?.category?.slug?.includes("buff") ||
          (item.product as any)?.category?.slug?.includes("dich-vu") ||
          item.product?.type === "COURSE_LINK"
      )
    );

  // Refund Form State
  const [refundBank, setRefundBank] = useState<string>("");
  const [refundAccountNo, setRefundAccountNo] = useState<string>("");
  const [refundAccountName, setRefundAccountName] = useState<string>("");
  const [refundNote, setRefundNote] = useState<string>("");
  const [isSubmittingRefund, setIsSubmittingRefund] = useState<boolean>(false);
  const [refundError, setRefundError] = useState<string | null>(null);
  const [refundSuccessMsg, setRefundSuccessMsg] = useState<string | null>(null);

  const chimePlayedRef = React.useRef(false);
  const reloadedRef = React.useRef(false);

  // Play chime once and save recent order (preserving accessToken) on success page arrival
  useEffect(() => {
    if (orderCode) {
      if (!chimePlayedRef.current) {
        chimePlayedRef.current = true;
        playSuccessChime();
      }
      const itemsSummary =
        orderItems?.map((i) => i.product?.title || "Sản phẩm").join(", ") ||
        "Sản phẩm số";
      const totalAmount =
        orderItems?.reduce((sum, i) => sum + (i.price || 0) * (i.quantity || 1), 0) || 0;
      saveRecentOrder({
        orderCode,
        totalAmount,
        createdAt: orderCreatedAt ? new Date(orderCreatedAt).toISOString() : new Date().toISOString(),
        itemsSummary,
        status: "PAID",
        ...(accessToken ? { accessToken } : {}),
      } as any);
    }
  }, [orderCode, orderItems, accessToken, orderCreatedAt]);

  // Auto-polling when PENDING_UPSTREAM, PENDING_MANUAL, AWAITING_SUPPLIER_PAYMENT, or awaiting delivered items
  useEffect(() => {
    const TERMINAL_UPSTREAM = new Set(["COMPLETED", "REFUNDED", "CANCELLED", "FAILED", "NOT_APPLICABLE"]);
    const hasItems = Boolean(validDeliveredItems && validDeliveredItems.length > 0);
    const isWaiting =
      !TERMINAL_UPSTREAM.has(String(currentUpstreamStatus || "")) &&
      (currentUpstreamStatus === "PENDING_UPSTREAM" ||
        currentUpstreamStatus === "PENDING_MANUAL" ||
        currentUpstreamStatus === "AWAITING_SUPPLIER_PAYMENT" ||
        !hasItems);

    if (isWaiting && orderCode) {
      const controller = new AbortController();
      let inFlight = false;
      const interval = setInterval(async () => {
        if (inFlight) return;
        inFlight = true;
        try {
          const tokenQuery = accessToken ? `?token=${encodeURIComponent(accessToken)}` : "";
          const res = await fetch(`/api/orders/${orderCode}/status${tokenQuery}`, {
            signal: controller.signal,
          });
          if (res.ok) {
            const data = await res.json();
            if (data.upstreamStatus && data.upstreamStatus !== currentUpstreamStatus) {
              setCurrentUpstreamStatus(data.upstreamStatus);
            }
            if (data.refundInfo && !currentRefundInfo) {
              setCurrentRefundInfo(data.refundInfo);
            }
            if (data.paidAt && !orderPaidAt) {
              setOrderPaidAt(data.paidAt);
            }
            if (data.createdAt && !orderCreatedAt) {
              setOrderCreatedAt(data.createdAt);
            }
            if (
              !reloadedRef.current &&
              (data.upstreamStatus === "COMPLETED" ||
                (data.deliveredItems && data.deliveredItems.length > 0))
            ) {
              reloadedRef.current = true;
              clearInterval(interval);
              playSuccessChime();
              window.location.reload();
            }
          }
        } catch {
          // Silently retry on next tick unless aborted
        } finally {
          inFlight = false;
        }
      }, 3000);
      return () => {
        controller.abort();
        clearInterval(interval);
      };
    }
  }, [currentUpstreamStatus, currentRefundInfo, orderCode, validDeliveredItems, accessToken]);

  const handleSubmitRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderCode) return;
    setRefundError(null);

    if (
      !refundBank.trim() ||
      !refundAccountNo.trim() ||
      !refundAccountName.trim()
    ) {
      setRefundError(
        "Vui lòng điền đầy đủ tên ngân hàng, số tài khoản và họ tên chủ tài khoản."
      );
      return;
    }

    setIsSubmittingRefund(true);
    try {
      const res = await fetch(`/api/orders/${orderCode}/refund-request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bankName: refundBank.trim(),
          accountNumber: refundAccountNo.trim(),
          accountName: refundAccountName.trim(),
          note: refundNote.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setRefundError(
          data.error || "Không thể gửi yêu cầu hoàn tiền. Vui lòng thử lại."
        );
      } else {
        setRefundSuccessMsg(
          data.message ||
            "Yêu cầu hoàn tiền của bạn đã được ghi nhận. Nhân viên CSKH sẽ chuyển khoản lại theo thông tin đã cung cấp."
        );
        setCurrentRefundInfo({
          bankName: refundBank.trim(),
          accountNumber: refundAccountNo.trim(),
          accountName: refundAccountName.trim().toUpperCase(),
          note: refundNote.trim(),
          requestedAt: new Date().toISOString(),
        });
      }
    } catch {
      setRefundError("Lỗi kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.");
    } finally {
      setIsSubmittingRefund(false);
    }
  };

  const [revealedSecrets, setRevealedSecrets] = useState<Record<string, boolean>>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const toggleReveal = (id: string) => {
    setRevealedSecrets((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  // Map product info by productId
  const productMap = new Map(
    orderItems.map((item) => [item.productId, item.product])
  );

  const handleCopy = async (id: string, text: string, label: string = "thông tin") => {
    try {
      await copyTextSafe(text);
      setCopiedId(id);
      setToastMessage(`Đã sao chép ${label} vào bộ nhớ tạm!`);
      setTimeout(() => setCopiedId(null), 2000);
      setTimeout(() => setToastMessage(null), 2500);
    } catch {
      setCopiedId(id);
      setToastMessage(`Đã sao chép ${label}!`);
      setTimeout(() => setCopiedId(null), 2000);
      setTimeout(() => setToastMessage(null), 2500);
    }
  };

  const handleDownloadTxt = () => {
    let content = "=======================================================\n";
    content += "KHODEE V2 - BIÊN BẢN BÀN GIAO SẢN PHẨM SỐ & DỊCH VỤ AI\n";
    content += `Mã đơn hàng: #${orderCode || "ONLINE"}\n`;
    content += `Thời gian xuất: ${new Date().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}\n`;
    content += "Trạng thái: ĐÃ THANH TOÁN & BÀN GIAO CHÍNH THỨC\n";
    content += "=======================================================\n\n";

    validDeliveredItems.forEach((item, idx) => {
      const product = productMap.get(item.productId);
      const parsed = parseSecretItem(item.secretContent || "", product?.type);
      content += `[MỤC ${idx + 1}]: ${product?.title || "Sản phẩm kỹ thuật số"}\n`;
      if (parsed.isAccount && parsed.username && (parsed.password || parsed.webOtpUrl || parsed.twoFactor || parsed.fullMailToken || parsed.cookieOrToken)) {
        content += `  - Tài khoản / Email: ${parsed.username}\n`;
        if (parsed.password) {
          content += `  - Mật khẩu: ${parsed.password}\n`;
        }
        if (parsed.webOtpUrl) {
          content += `  - Webmail / Link lấy mã OTP: ${parsed.webOtpUrl}\n`;
        }
        if (parsed.mailPassword) {
          content += `  - Mật khẩu Email gốc (Outlook/Hotmail): ${parsed.mailPassword}\n`;
        }
        if (parsed.twoFactor) {
          content += `  - Mã bảo mật 2FA Secret Key: ${parsed.twoFactor}\n`;
          content += `  - Lấy mã OTP 6 số đăng nhập tại: https://2fa.live\n`;
        }
        if (parsed.profile) {
          content += `  - Hồ sơ / Profile: ${parsed.profile}\n`;
        }
        if (parsed.pin) {
          content += `  - Mã PIN: ${parsed.pin}\n`;
        }
        if (parsed.cookieOrToken) {
          content += `  - Token / Cookie: ${parsed.cookieOrToken}\n`;
        }
        if (parsed.recoveryEmail) {
          content += `  - Email khôi phục / Kèm theo: ${parsed.recoveryEmail}\n`;
        }
        if (parsed.fullMailToken) {
          content += `  - Chuỗi Full Mail đọc OTP (dán tại https://dongvanfb.net/read_mail_box): ${parsed.fullMailToken}\n`;
        }
        const quickParts = [
          parsed.username,
          parsed.password,
          parsed.twoFactor,
          parsed.webOtpUrl ? `Web OTP: ${parsed.webOtpUrl}` : undefined,
        ].filter(Boolean);
        content += `  - Cú pháp đăng nhập nhanh: ${quickParts.join("|")}\n`;
      } else {
        content += `  - Mã bàn giao / Key: ${item.secretContent || ""}\n`;
        if (item.secretContent?.startsWith("sk-")) {
          content += `  - Endpoint Base URL: https://daitruongstore.fly.dev/v1\n`;
          content += `  - Tra cứu Quota & Logs: https://daitruongstore.fly.dev/developer/usage\n`;
        }
      }
      content += "\n";
    });

    if (instructions?.steps?.length) {
      content += "=======================================================\n";
      content += "HƯỚNG DẪN KÍCH HOẠT / SỬ DỤNG:\n";
      instructions.steps.forEach((step, idx) => {
        const text = typeof step === "object" && step !== null ? step.text : String(step);
        content += `${idx + 1}. ${text}\n`;
      });
      content += "=======================================================\n";
    }

    content += "\nCHÍNH SÁCH BẢO HÀNH & HỖ TRỢ:\n";
    content += "- Áp dụng chính sách bảo hành theo đúng mô tả của gói sản phẩm đã mua.\n";
    content += "- Hỗ trợ kỹ thuật 24/7 qua Telegram: https://t.me/daitruongstore\n";
    content += "- Website chính thức: https://daitruongstore.fly.dev\n";

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `KhoDEE_${orderCode || "delivery"}_ban-giao.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopyAll = async () => {
    const allSecrets = validDeliveredItems
      .map((item) => {
        if (!item.secretContent) return "";
        const parsed = parseSecretItem(item.secretContent);
        if (parsed.isAccount && parsed.username) {
          const parts = [
            parsed.username,
            parsed.password,
            parsed.twoFactor,
            parsed.webOtpUrl ? `Web OTP: ${parsed.webOtpUrl}` : undefined,
          ].filter(Boolean);
          if (parts.length > 0) return parts.join("|");
        }
        return parsed.raw;
      })
      .filter(Boolean)
      .join("\n");

    try {
      await copyTextSafe(allSecrets);
      setCopiedAll(true);
      setToastMessage("Đã sao chép tất cả mã bàn giao!");
      setTimeout(() => setCopiedAll(false), 2000);
      setTimeout(() => setToastMessage(null), 2500);
    } catch {
      setCopiedAll(true);
      setToastMessage("Đã sao chép tất cả mã bàn giao!");
      setTimeout(() => setCopiedAll(false), 2000);
      setTimeout(() => setToastMessage(null), 2500);
    }
  };

  // CASE 1: PENDING_UPSTREAM (Progress alert with spinning loader)
  // CASE 0: REFUNDED (Order refunded cleanly to wallet or bank)
  if (currentUpstreamStatus === "REFUNDED") {
    const primarySlug = orderItems?.[0]?.product?.slug;
    const retryHref = primarySlug ? `/products/${primarySlug}` : "/#catalog";
    return (
      <div className="rounded-2xl border border-cyan-500/30 bg-card text-card-foreground p-6 sm:p-8 shadow-sm space-y-5">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-600 dark:text-cyan-400">
            <AlertCircle className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <span className="inline-flex items-center rounded-md bg-cyan-500/10 border border-cyan-500/20 px-2.5 py-0.5 text-xs font-semibold text-cyan-700 dark:text-cyan-300 font-mono">
              ĐÃ HOÀN TIỀN ĐƠN HÀNG #{orderCode}
            </span>
            <h3 className="text-lg font-bold text-foreground">
              Đơn hàng đã được hoàn tiền đầy đủ
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Số tiền đơn hàng đã được hoàn lại vào <strong>Ví KhoDEE</strong> của tài khoản bạn (hoặc tài khoản thụ hưởng). Nếu đơn bị hủy do thiếu mã 2FA, bạn có thể kiểm tra số dư ví và đặt lại đơn ngay kèm đầy đủ Gmail, Mật khẩu và Mã 2FA thực tế.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            href={retryHref}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            <span>Đặt lại đơn mới</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/profile"
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-border bg-secondary px-4 py-2.5 text-xs font-semibold text-foreground hover:bg-secondary/80 transition-colors"
          >
            <span>Kiểm tra số dư Ví &amp; Lịch sử</span>
          </Link>
        </div>
      </div>
    );
  }

  if (currentUpstreamStatus === "PENDING_UPSTREAM") {
    if (isBuffService) {
      return (
        <div className="space-y-6">
          <BuffProgressCard orderCode={orderCode} initialData={initialBuffProgress} />
        </div>
      );
    }

    return (
      <div className="space-y-6">
        <div className="relative overflow-hidden rounded-2xl border border-border bg-card text-card-foreground p-8 sm:p-10 shadow-sm text-center">
          <div className="relative z-10 flex flex-col items-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 border border-primary/20 text-primary shadow-sm">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>

            <div className="inline-flex items-center gap-2 rounded-full bg-secondary border border-border px-3.5 py-1 text-xs font-mono font-medium text-foreground mb-3 shadow-xs">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
              <span>Máy chủ đang cấp phát tự động...</span>
            </div>

            <h3 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight mb-2">
              Đang Khởi Tạo & Cấp Key Bản Quyền
            </h3>

            <p className="text-sm text-muted-foreground max-w-lg mx-auto leading-relaxed mb-6">
              Hệ thống đang kết nối trực tiếp với cổng dịch vụ để xuất mã key cho đơn hàng{" "}
              <span className="font-mono font-semibold text-foreground">#{orderCode}</span>.
            </p>

            <div className="w-full max-w-md mx-auto mb-4">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary border border-border">
                <div className="h-full w-full bg-gradient-to-r from-primary/40 via-emerald-500 to-primary/40 animate-pulse" />
              </div>
            </div>

            <p className="text-xs text-muted-foreground font-mono">
              Thời gian xử lý: 3 - 10 giây. Trang sẽ tự động làm mới khi hoàn tất.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // When no delivered items yet (Pending, Processing, Failed upstream, or Manual fulfillment)
  if (!validDeliveredItems || validDeliveredItems.length === 0) {
    const isClaudeOrder = orderItems?.some((item) => {
      const slug = (item.product?.slug || "").toLowerCase();
      const title = (item.product?.title || "").toLowerCase();
      return slug.includes("claude") || slug.startsWith("cla-") || title.includes("claude");
    });

    const isCodexOrder = orderItems?.some((item) => {
      const slug = (item.product?.slug || "").toLowerCase();
      const title = (item.product?.title || "").toLowerCase();
      return slug.includes("codex") || slug.startsWith("cdx") || title.includes("codex");
    });

    const minutes = Math.floor(countdownRemaining / 60);
    const seconds = countdownRemaining % 60;
    const formattedTimer = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

    return (
      <div className="space-y-6">
        <BuffProgressCard orderCode={orderCode} initialData={initialBuffProgress} />

        {/* State A: Refund already requested */}
        {currentRefundInfo || refundSuccessMsg ? (
          <div className="rounded-2xl border border-emerald-500/30 bg-card text-card-foreground p-6 sm:p-8 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                <Check className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-sm sm:text-base font-bold text-foreground">
                  Đã ghi nhận yêu cầu hoàn tiền
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Đội ngũ CSKH sẽ đối soát và chuyển khoản hoàn lại trong vòng 5-15 phút.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-secondary/50 p-4 space-y-2 text-xs font-mono">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <span className="text-muted-foreground">Ngân hàng:</span>
                <span className="font-semibold text-foreground">
                  {currentRefundInfo?.bankName || refundBank}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-border pb-2">
                <span className="text-muted-foreground">Số tài khoản:</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  {currentRefundInfo?.accountNumber || refundAccountNo}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Chủ tài khoản:</span>
                <span className="font-semibold text-foreground uppercase">
                  {currentRefundInfo?.accountName || refundAccountName}
                </span>
              </div>
            </div>
          </div>
        ) : !isWaitingManual && canRefund ? (
          /* State B: Over 30 minutes without keys (failed auto fulfillment) -> Unlock 100% self-service refund form */
          <div className="space-y-6">
            <div className="rounded-2xl border border-amber-500/30 bg-card text-card-foreground p-6 sm:p-8 shadow-sm">
              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400">
                  <AlertCircle className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <div className="inline-flex items-center gap-1.5 rounded-md bg-amber-500/10 border border-amber-500/20 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-400 mb-2 font-mono">
                    <span>HỆ THỐNG CẤP PHÁT</span>
                  </div>
                  <h3 className="text-lg font-bold text-foreground mb-1.5">
                    Cấp phát vượt quá thời gian dự kiến (30 phút)
                  </h3>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    Thành thật xin lỗi quý khách vì sự chậm trễ này do máy chủ cấp phát dịch vụ tạm thời gián đoạn. Đơn hàng của bạn được bảo đảm an toàn 100%. Quý khách có thể gửi thông tin tài khoản bên dưới để nhận hoàn tiền 100% tự động hoặc chờ hỗ trợ.
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card text-card-foreground p-6 sm:p-8 shadow-sm">
              <div className="mb-6">
                <h4 className="text-base font-bold text-foreground mb-1">
                  Yêu cầu hoàn tiền 100% tự động
                </h4>
                <p className="text-xs text-muted-foreground">
                  Nhập số tài khoản ngân hàng để hệ thống hoàn lại tiền cho bạn:
                </p>
              </div>

              {refundError && (
                <div className="mb-5 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-xs text-destructive dark:text-rose-300">
                  <AlertCircle className="h-4 w-4 shrink-0 text-destructive mt-0.5" />
                  <span>{refundError}</span>
                </div>
              )}

              <form onSubmit={handleSubmitRefund} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-foreground mb-1.5">
                    Tên ngân hàng thụ hưởng <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={refundBank}
                    onChange={(e) => setRefundBank(e.target.value)}
                    placeholder="Ví dụ: MBBank, Vietcombank, Techcombank..."
                    className="min-h-[44px] w-full rounded-xl border border-input bg-secondary px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-all"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-foreground mb-1.5">
                      Số tài khoản ngân hàng <span className="text-destructive">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={refundAccountNo}
                      onChange={(e) => setRefundAccountNo(e.target.value)}
                      placeholder="Nhập số tài khoản..."
                      className="min-h-[44px] w-full font-mono rounded-xl border border-input bg-secondary px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-foreground mb-1.5">
                      Họ và tên chủ tài khoản <span className="text-destructive">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={refundAccountName}
                      onChange={(e) => setRefundAccountName(e.target.value)}
                      placeholder="Ví dụ: NGUYEN VAN A"
                      className="min-h-[44px] w-full uppercase rounded-xl border border-input bg-secondary px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-foreground mb-1.5">
                    Ghi chú thêm (tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={refundNote}
                    onChange={(e) => setRefundNote(e.target.value)}
                    placeholder="Ghi chú thêm nếu có..."
                    className="min-h-[44px] w-full rounded-xl border border-input bg-secondary px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-all"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSubmittingRefund}
                    className="min-h-[44px] flex w-full items-center justify-center gap-2 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 py-3 px-6 text-xs font-bold transition-all shadow-sm disabled:opacity-50 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {isSubmittingRefund ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin text-primary-foreground" />
                        <span>Đang gửi thông tin...</span>
                      </>
                    ) : (
                      <span>Gửi yêu cầu hoàn tiền ngay</span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        ) : (
          /* State C: Within 30 minutes -> Reassurance card with active 30-min countdown timer */
          !isBuffService && (
            <div className="relative overflow-hidden rounded-3xl border border-amber-500/30 bg-gradient-to-b from-amber-500/10 via-card to-card p-6 sm:p-8 text-center shadow-lg backdrop-blur-md">
              {/* Top decorative accent */}
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-1 bg-amber-500/60 blur-xs rounded-full" />

              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 ring-8 ring-amber-500/5">
                <Clock className="h-8 w-8 animate-pulse text-amber-600 dark:text-amber-300" />
              </div>

              <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/15 px-3.5 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300 mb-3 shadow-xs">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                </span>
                <span>
                  {isGeminiUpgradeOrder || isSlotInviteOrder
                    ? isSlotInviteOrder && !isGeminiSlotOrder
                      ? "ĐÃ THANH TOÁN THÀNH CÔNG • ĐANG GỬI LỜI MỜI SLOT"
                      : "ĐÃ THANH TOÁN THÀNH CÔNG • ĐANG ĐỢI THÊM VÀO FAMILY"
                    : "ĐÃ THANH TOÁN THÀNH CÔNG • ĐANG CẤP PHÁT MÃ"}
                </span>
              </div>

              <h3 className="text-xl sm:text-2xl font-extrabold text-foreground mb-2 tracking-tight">
                {isGeminiUpgradeOrder || isGeminiSlotOrder
                  ? "Đang đợi hệ thống thêm vào nhóm Google Family 5TB... ⏳"
                  : isSlotInviteOrder
                  ? "Đang gửi lời mời Slot tới Email của bạn... ⏳"
                  : "Đang chuẩn bị mã riêng cho bạn... 🚀"}
              </h3>

              <p className="text-sm sm:text-base text-muted-foreground max-w-lg mx-auto leading-relaxed">
                {isGeminiUpgradeOrder ? (
                  customerEmail
                    ? `Đơn hàng đã thanh toán thành công và đang trong hàng đợi nâng cấp Google One 5TB & Gemini Pro 12 Tháng cho mail ${customerEmail}. Lời mời tham gia Google Family sẽ được gửi về hộp thư Gmail trong khoảng 15 – 60 phút. Ngay khi hoàn tất, màn hình này sẽ tự động cập nhật!`
                    : "Đơn hàng đã được chuyển tới Quản trị viên. Shop đang tiến hành nạp gói Google One 5TB và Gemini Pro 12 Tháng vào tài khoản của bạn. Ngay khi hoàn tất, màn hình này sẽ tự động chuyển sang giao diện chúc mừng hoành tráng!"
                ) : isSlotInviteOrder ? (
                  isGeminiSlotOrder ? (
                    slotInviteEmail ? (
                      <>
                        Đơn hàng đã thanh toán thành công và đang đợi hệ thống mời Gmail{" "}
                        <strong className="text-foreground font-mono">{slotInviteEmail}</strong>{" "}
                        vào nhóm Google Family 5TB & Gemini Pro 12 Tháng. Vui lòng kiểm tra hộp thư Gmail trong khoảng 15 – 60 phút để bấm <strong>Chấp nhận lời mời</strong>!
                      </>
                    ) : (
                      "Đơn hàng đã thanh toán thành công và đang đợi hệ thống gửi lời mời tham gia nhóm Google Family 5TB về Gmail bạn đã nhập. Ngay khi hoàn tất, màn hình này sẽ tự động cập nhật!"
                    )
                  ) : slotInviteEmail ? (
                    <>
                      Đơn hàng đã thanh toán thành công và đang gửi lời mời kích hoạt Slot tới Email{" "}
                      <strong className="text-foreground font-mono">{slotInviteEmail}</strong>. Vui lòng kiểm tra hộp thư đến / Spam để chấp nhận lời mời!
                    </>
                  ) : (
                    "Đơn hàng đã thanh toán thành công và đang gửi lời mời kích hoạt Slot tới Email của bạn."
                  )
                ) : (
                  "Bạn vui lòng đợi trong giây lát nha! Shop đang điều phối nguồn cấp hoặc cập nhật key riêng cho đơn hàng này, cập nhật xong hệ thống sẽ tự động hiển thị mã ngay tại màn hình này mà không cần bấm tải lại trang!"
                )}
              </p>

              {/* Countdown Box */}
              <div className="my-6 mx-auto max-w-sm rounded-2xl border border-amber-500/30 bg-amber-500/10 dark:bg-amber-500/15 p-4 text-center shadow-xs">
                <div className="flex items-center justify-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300 uppercase tracking-wider mb-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>
                    {isGeminiUpgradeOrder || isGeminiSlotOrder || isWaitingManual
                      ? "Thời gian xử lý dự kiến (15 – 60 phút)"
                      : "Thời gian cấp phát dự kiến (Tối đa 30p)"}
                  </span>
                </div>
                <div className="text-3xl sm:text-4xl font-black font-mono text-amber-600 dark:text-amber-400 tracking-wider">
                  {isWaitingManual && countdownRemaining <= 0 ? "Đang xử lý..." : formattedTimer}
                </div>
                <p className="text-[11px] text-muted-foreground mt-2 leading-relaxed">
                  {isWaitingManual
                    ? "Hệ thống đang xử lý đơn hàng theo đúng thứ tự. Trang tự động làm mới ngay khi hoàn tất (không cần tải lại)."
                    : (
                      <>
                        Nếu sau 30 phút hệ thống chưa cấp được mã, mục <strong>hoàn tiền 100% tự động</strong> sẽ xuất hiện ngay tại đây.
                      </>
                    )}
                </p>
              </div>

              {/* Status pills */}
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs">
                <div className="flex items-center gap-2 rounded-xl bg-secondary/80 border border-border px-3.5 py-2 text-foreground">
                  <span className="text-muted-foreground">Mã đơn hàng:</span>
                  <strong className="text-amber-600 dark:text-amber-400 font-mono text-sm">#{orderCode}</strong>
                </div>

                <div className="flex items-center gap-2 rounded-xl bg-secondary/80 border border-border px-3.5 py-2 text-emerald-600 dark:text-emerald-400">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                  <span>Tự động kiểm tra trực tiếp (Auto-live 3s)</span>
                </div>

                <div className="flex items-center gap-2 rounded-xl bg-secondary/80 border border-border px-3.5 py-2 text-foreground">
                  <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>Hỗ trợ kỹ thuật 24/7</span>
                </div>
              </div>

              {/* Telegram help link */}
              <div className="mt-6 pt-5 border-t border-border flex flex-wrap items-center justify-center gap-4 text-xs text-muted-foreground">
                <span>Cần nhận hỗ trợ gấp?</span>
                <a
                  href={`https://t.me/daitruongstore?text=${encodeURIComponent(`Chào shop, mình cần hỗ trợ đơn hàng #${orderCode}`)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary hover:underline font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Nhắn tin qua Telegram Shop (Hỗ trợ 24/7)</span>
                </a>
              </div>
            </div>
          )
        )}

        {/* Preview guide while customer waits */}
        {isClaudeOrder && (
          <div className="mt-8 space-y-4 text-left">
            <div className="flex items-center gap-2 text-sm font-bold text-foreground">
              <Sparkles className="h-4 w-4 text-indigo-400" />
              <span>Trong lúc đợi, bạn có thể xem trước hướng dẫn kết nối API Claude (Hỗ trợ 5 nền tảng):</span>
            </div>
            <ClaudeApiGuideHub compactMode={false} showKeyInput={false} />
          </div>
        )}

        {isCodexOrder && (
          <div className="mt-8 space-y-4 text-left">
            <div className="flex items-center gap-2 text-sm font-bold text-foreground">
              <Sparkles className="h-4 w-4 text-blue-400" />
              <span>Trong lúc đợi, bạn có thể xem trước hướng dẫn cấu hình API Codex:</span>
            </div>
            <CodexApiGuideHub showKeyInput={false} />
          </div>
        )}
      </div>
    );
  }

  // Determine dominant product type for instruction box
  const primaryProduct = productMap.get(validDeliveredItems[0].productId);
  const primaryType = primaryProduct?.type || "LICENSE_KEY";
  const primaryTitle = primaryProduct?.title || "";
  const primarySlug = (primaryProduct as any)?.slug || "";
  const firstSecret = validDeliveredItems[0]?.secretContent || "";
  const parsedFirstSecret = parseSecretItem(firstSecret, primaryType);
  const instructions = getProductInstructions(primaryType, primaryTitle, firstSecret, primarySlug);

  const isCodexProduct = isCodexCreditTopupProduct({
    slug: primarySlug,
    title: primaryTitle,
    type: primaryType,
  });

  const isApiKeyProduct =
    !isCodexProduct &&
    !parsedFirstSecret.isAccount &&
    (primarySlug.includes("claude") ||
      primarySlug.includes("deepseek") ||
      (primarySlug.includes("api") && !primarySlug.includes("codex")) ||
      primarySlug.includes("cursor") ||
      (primaryTitle.toLowerCase().includes("api") && !primaryTitle.toLowerCase().includes("codex")));

  if (isYoutubeOrder && validDeliveredItems.length > 0) {
    return (
      <div className="space-y-6">
        <BuffProgressCard orderCode={orderCode} initialData={initialBuffProgress} />
        <YoutubePremiumCelebrationHub
          orderCode={orderCode}
          customerEmail={customerEmail}
          customerNote={customerNote}
          deliveredItems={validDeliveredItems}
        />
      </div>
    );
  }

  if (isGeminiUpgradeOrder && validDeliveredItems.length > 0) {
    return (
      <div className="space-y-6">
        <BuffProgressCard orderCode={orderCode} initialData={initialBuffProgress} />
        <GeminiProUpgradeCelebrationHub
          orderCode={orderCode}
          customerEmail={customerEmail}
          customerNote={customerNote}
          deliveredItems={validDeliveredItems}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <BuffProgressCard orderCode={orderCode} initialData={initialBuffProgress} />

      {/* Top action bar: Quick download & copy actions */}
      {validDeliveredItems.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-border bg-card text-card-foreground px-4 py-3 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-semibold text-foreground">
              Dữ liệu bàn giao ({validDeliveredItems.length} mục)
            </span>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <button
              type="button"
              onClick={handleDownloadTxt}
              className="min-h-[44px] flex items-center gap-1.5 rounded-xl border border-border bg-secondary hover:bg-secondary/80 px-3.5 py-2 text-xs font-semibold text-secondary-foreground transition-all shadow-xs focus-visible:ring-2 focus-visible:ring-ring"
              title="Tải tệp .txt lưu trữ về máy"
            >
              <Download className="h-4 w-4 text-primary" />
              <span>Tải file .TXT</span>
            </button>

            <button
              type="button"
              onClick={handleCopyAll}
              className={`min-h-[44px] flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-all shadow-xs focus-visible:ring-2 focus-visible:ring-ring ${
                copiedAll
                  ? "bg-emerald-600 text-white"
                  : "bg-primary text-primary-foreground hover:bg-primary/90"
              }`}
            >
              {copiedAll ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>Đã sao chép tất cả!</span>
                </>
              ) : (
                <>
                  <Layers className="h-4 w-4" />
                  <span>Sao chép tất cả</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Delivered items list - Tech Studio Aesthetic */}
      <div className="space-y-3.5">
        {validDeliveredItems.map((item, index) => {
          const product = productMap.get(item.productId);
          const orderItemMatch = orderItems?.find((oi) => oi.productId === item.productId);
          const isSlotItem = isSlotEmailInviteProduct({
            slug: product?.slug,
            title: product?.title,
          });
          const slotInviteEmail = isSlotItem
            ? extractInviteEmailFromNote(
                orderItemMatch?.customerNote || customerNote,
                customerEmail
              )
            : undefined;
          const secretContent = item.secretContent || "";
          const parsed = parseSecretItem(secretContent, product?.type);
          const isLegacySlotNotice = isSlotItem && secretContent.startsWith("TÀI KHOẢN #");
          const isCopied = copiedId === item.id;
          const isUsernameCopied = copiedId === `${item.id}-user`;
          const isPasswordCopied = copiedId === `${item.id}-pass`;
          const is2faCopied = copiedId === `${item.id}-2fa`;
          const isWebOtpCopied = copiedId === `${item.id}-webotp`;
          const isTokenCopied = copiedId === `${item.id}-token`;
          const deliveryBadge = !isLegacySlotNotice ? getDeliveryModeBadgeLabel(parsed.deliveryMode) : null;
          const extractedUrlMatch = !parsed.isAccount ? parsed.claimUrl || (secretContent.match(/https?:\/\/[^\s"'<>|`]+/i)?.[0] ?? null) : null;
          const extractedUrl = extractedUrlMatch || null;

          return (
            <div
              key={item.id || index}
              className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-xs text-card-foreground transition-all duration-200"
            >
              {/* Item header */}
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2.5 border-b border-border">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-secondary border border-border text-[11px] font-mono font-bold text-muted-foreground">
                    {index + 1}
                  </span>
                  <span className="text-xs sm:text-sm font-semibold text-foreground">
                    {product?.title || "Sản phẩm kỹ thuật số"}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {deliveryBadge && (
                    <span className="inline-flex items-center rounded-full border border-sky-500/25 bg-sky-500/10 px-2.5 py-0.5 text-[10px] font-medium text-sky-600 dark:text-sky-300">
                      {deliveryBadge}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Đã bàn giao
                  </span>
                </div>
              </div>

              {isSlotItem && slotInviteEmail && (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/25 bg-primary/5 px-3.5 py-2.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <Mail className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span>Email nhận nâng cấp Slot:</span>
                  </span>
                  <span className="font-mono font-bold text-foreground select-all">
                    {slotInviteEmail}
                  </span>
                </div>
              )}

              {/* Secret display content based on auto-detected format */}
              {parsed.isAccount && !isLegacySlotNotice && parsed.username && (parsed.password || parsed.webOtpUrl || parsed.twoFactor || parsed.fullMailToken || parsed.cookieOrToken) ? (
                <div className="space-y-2.5">
                  <div className={`grid grid-cols-1 ${parsed.password ? "sm:grid-cols-2" : ""} gap-2.5`}>
                    {/* Username Box */}
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-secondary/50 px-3.5 py-2.5">
                      <div className="min-w-0">
                        <span className="block text-[10px] uppercase font-mono font-semibold text-muted-foreground">
                          Tài khoản / Email
                        </span>
                        <span className="block font-mono text-xs sm:text-sm font-semibold text-foreground truncate select-all">
                          {parsed.username}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(`${item.id}-user`, parsed.username!, "tài khoản")}
                        className={`min-h-[44px] min-w-[44px] flex items-center justify-center gap-1 rounded-xl px-3 text-xs font-semibold transition-all focus-visible:ring-2 focus-visible:ring-ring ${
                          isUsernameCopied
                            ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                            : "bg-secondary text-foreground hover:bg-secondary/80 border border-border"
                        }`}
                        title="Sao chép tài khoản"
                        aria-label="Sao chép tài khoản"
                      >
                        {isUsernameCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                            <span>Đã chép</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Chép</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Password Box with Masked Secret Toggle */}
                    {parsed.password && (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-secondary/50 px-3.5 py-2.5">
                        <div className="min-w-0">
                          <span className="block text-[10px] uppercase font-mono font-semibold text-muted-foreground">
                            Mật khẩu
                          </span>
                          <span className="block font-mono text-xs sm:text-sm font-semibold text-foreground truncate select-all">
                            {revealedSecrets[`${item.id}-pass`]
                              ? parsed.password
                              : "••••••••••••••••"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => toggleReveal(`${item.id}-pass`)}
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors focus-visible:ring-2 focus-visible:ring-ring border border-border"
                            aria-label={revealedSecrets[`${item.id}-pass`] ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                            title={revealedSecrets[`${item.id}-pass`] ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                          >
                            {revealedSecrets[`${item.id}-pass`] ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopy(`${item.id}-pass`, parsed.password!, "mật khẩu")}
                            className={`min-h-[44px] min-w-[44px] flex items-center justify-center gap-1 rounded-xl px-3 text-xs font-semibold transition-all focus-visible:ring-2 focus-visible:ring-ring ${
                              isPasswordCopied
                                ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                                : "bg-secondary text-foreground hover:bg-secondary/80 border border-border"
                            }`}
                            title="Sao chép mật khẩu"
                            aria-label="Sao chép mật khẩu"
                          >
                            {isPasswordCopied ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-500" />
                                <span>Đã chép</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                <span>Chép</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Web OTP / Webmail Link Box (First-class clickable inbox for Muse AI / Zoom / Netflix / Hotmail links) */}
                  {parsed.webOtpUrl && (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 rounded-xl border border-sky-500/30 bg-sky-500/5 dark:bg-sky-500/10 p-3 sm:px-3.5 sm:py-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="block text-[10px] uppercase font-mono font-bold text-sky-600 dark:text-sky-400">
                            Webmail / Link lấy mã OTP
                          </span>
                          <span className="inline-flex items-center rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300">
                            {parsed.password ? "Lấy mã OTP khi cần" : "Dùng để đăng nhập OTP"}
                          </span>
                        </div>
                        <a
                          href={parsed.webOtpUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="block font-mono text-xs sm:text-sm font-bold text-sky-700 dark:text-sky-300 hover:underline truncate select-all"
                        >
                          {parsed.webOtpUrl}
                        </a>
                        <p className="text-[11px] text-muted-foreground mt-1">
                          👉 Bấm <strong>Mở Web OTP</strong> để xem hộp thư nhận mã xác minh đăng nhập (nếu hệ thống gửi code về email).
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        <a
                          href={parsed.webOtpUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 px-3.5 py-2 text-xs font-bold text-white transition-colors shadow-xs focus-visible:ring-2 focus-visible:ring-ring"
                          title="Mở trang Web OTP trong tab mới"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span>Mở Web OTP</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopy(`${item.id}-webotp`, parsed.webOtpUrl!, "link Web OTP")}
                          className={`min-h-[44px] min-w-[44px] flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all focus-visible:ring-2 focus-visible:ring-ring ${
                            isWebOtpCopied
                              ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                              : "bg-secondary text-foreground hover:bg-secondary/80 border border-border"
                          }`}
                          title="Sao chép link Web OTP"
                          aria-label="Sao chép link Web OTP"
                        >
                          {isWebOtpCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                              <span>Đã chép</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Chép link</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Profile & PIN Boxes */}
                  {(parsed.profile || parsed.pin) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {parsed.profile && (
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-secondary/50 px-3.5 py-2.5">
                          <div className="min-w-0">
                            <span className="block text-[10px] uppercase font-mono font-semibold text-muted-foreground">
                              Hồ sơ (Profile / Slot)
                            </span>
                            <span className="block font-mono text-xs sm:text-sm font-semibold text-foreground truncate select-all">
                              {parsed.profile}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopy(`${item.id}-profile`, parsed.profile!, "hồ sơ")}
                            className={`min-h-[44px] min-w-[44px] flex items-center justify-center gap-1 rounded-xl px-3 text-xs font-semibold transition-all ${
                              copiedId === `${item.id}-profile`
                                ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                                : "bg-secondary text-foreground hover:bg-secondary/80 border border-border"
                            }`}
                          >
                            {copiedId === `${item.id}-profile` ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                            <span>{copiedId === `${item.id}-profile` ? "Đã chép" : "Chép"}</span>
                          </button>
                        </div>
                      )}
                      {parsed.pin && (
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-secondary/50 px-3.5 py-2.5">
                          <div className="min-w-0">
                            <span className="block text-[10px] uppercase font-mono font-semibold text-muted-foreground">
                              Mã PIN
                            </span>
                            <span className="block font-mono text-xs sm:text-sm font-semibold text-foreground truncate select-all">
                              {parsed.pin}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopy(`${item.id}-pin`, parsed.pin!, "mã PIN")}
                            className={`min-h-[44px] min-w-[44px] flex items-center justify-center gap-1 rounded-xl px-3 text-xs font-semibold transition-all ${
                              copiedId === `${item.id}-pin`
                                ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                                : "bg-secondary text-foreground hover:bg-secondary/80 border border-border"
                            }`}
                          >
                            {copiedId === `${item.id}-pin` ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                            <span>{copiedId === `${item.id}-pin` ? "Đã chép" : "Chép"}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Cookie / Token / Session Box */}
                  {parsed.cookieOrToken && (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-secondary/50 px-3.5 py-2.5">
                      <div className="min-w-0">
                        <span className="block text-[10px] uppercase font-mono font-semibold text-muted-foreground">
                          Cookie / Token đăng nhập
                        </span>
                        <span className="block font-mono text-xs sm:text-sm font-semibold text-foreground truncate select-all">
                          {revealedSecrets[`${item.id}-token`]
                            ? parsed.cookieOrToken
                            : "••••••••••••••••••••"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleReveal(`${item.id}-token`)}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors border border-border"
                          aria-label={revealedSecrets[`${item.id}-token`] ? "Ẩn token" : "Hiện token"}
                        >
                          {revealedSecrets[`${item.id}-token`] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(`${item.id}-token`, parsed.cookieOrToken!, "token/cookie")}
                          className={`min-h-[44px] min-w-[44px] flex items-center justify-center gap-1 rounded-xl px-3 text-xs font-semibold transition-all ${
                            isTokenCopied
                              ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                              : "bg-secondary text-foreground hover:bg-secondary/80 border border-border"
                          }`}
                        >
                          {isTokenCopied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                          <span>{isTokenCopied ? "Đã chép" : "Chép"}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 2FA Secret Key Box (e.g. for ChatGPT Plus / 2FA Accounts) */}
                  {parsed.twoFactor && (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 dark:bg-amber-500/10 p-3 sm:px-3.5 sm:py-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="block text-[10px] uppercase font-mono font-bold text-amber-600 dark:text-amber-400">
                            Mã xác thực 2FA (Secret Key)
                          </span>
                          <span className="inline-flex items-center rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                            Cần để lấy OTP 6 số
                          </span>
                        </div>
                        <span className="block font-mono text-xs sm:text-sm font-bold text-foreground tracking-wider select-all break-all">
                          {parsed.twoFactor}
                        </span>
                        <p className="text-[11px] text-muted-foreground mt-1">
                          👉 Mở{" "}
                          <a
                            href="https://2fa.live"
                            target="_blank"
                            rel="noreferrer"
                            className="text-primary hover:underline font-bold inline-flex items-center gap-0.5"
                          >
                            2fa.live <ExternalLink className="h-2.5 w-2.5 inline" />
                          </a>{" "}
                          và dán mã 2FA này vào ô &quot;2FA Secret&quot; để nhận mã OTP 6 số đăng nhập.
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        <a
                          href="https://2fa.live"
                          target="_blank"
                          rel="noreferrer"
                          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-border bg-secondary hover:bg-secondary/80 px-3 py-2 text-xs font-semibold text-foreground transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                          title="Mở trang web 2fa.live trong tab mới"
                        >
                          <ExternalLink className="h-3.5 w-3.5 text-amber-500" />
                          <span>Mở 2fa.live</span>
                        </a>

                        <button
                          type="button"
                          onClick={() => handleCopy(`${item.id}-2fa`, parsed.twoFactor!, "mã 2FA")}
                          className={`min-h-[44px] min-w-[44px] flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all focus-visible:ring-2 focus-visible:ring-ring ${
                            is2faCopied
                              ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                              : "bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 border border-amber-500/30"
                          }`}
                          title="Sao chép mã 2FA Secret"
                          aria-label="Sao chép mã 2FA Secret"
                        >
                          {is2faCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                              <span>Đã chép</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Chép mã 2FA</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Mailbox Password Box (for Full Mail accounts like Canva / Office / Zoom) */}
                  {parsed.mailPassword && (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-secondary/50 px-3.5 py-2.5">
                      <div className="min-w-0">
                        <span className="block text-[10px] uppercase font-mono font-semibold text-muted-foreground">
                          Mật khẩu Email gốc (Outlook / Hotmail - Nhận mã OTP)
                        </span>
                        <span className="block font-mono text-xs sm:text-sm font-semibold text-foreground truncate select-all">
                          {revealedSecrets[`${item.id}-mailpass`]
                            ? parsed.mailPassword
                            : "••••••••••••••••"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleReveal(`${item.id}-mailpass`)}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors focus-visible:ring-2 focus-visible:ring-ring border border-border"
                          aria-label={revealedSecrets[`${item.id}-mailpass`] ? "Ẩn mật khẩu mail" : "Hiện mật khẩu mail"}
                          title={revealedSecrets[`${item.id}-mailpass`] ? "Ẩn mật khẩu mail" : "Hiện mật khẩu mail"}
                        >
                          {revealedSecrets[`${item.id}-mailpass`] ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(`${item.id}-mailpass`, parsed.mailPassword!, "mật khẩu email gốc")}
                          className={`min-h-[44px] min-w-[44px] flex items-center justify-center gap-1 rounded-xl px-3 text-xs font-semibold transition-all focus-visible:ring-2 focus-visible:ring-ring ${
                            copiedId === `${item.id}-mailpass`
                              ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                              : "bg-secondary text-foreground hover:bg-secondary/80 border border-border"
                          }`}
                          title="Sao chép mật khẩu email gốc"
                          aria-label="Sao chép mật khẩu email gốc"
                        >
                          {copiedId === `${item.id}-mailpass` ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                              <span>Đã chép</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Chép</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Full Mail OAuth OTP Reader Box */}
                  {parsed.fullMailToken && (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 rounded-xl border border-primary/25 bg-primary/5 px-3.5 py-2.5">
                      <div className="min-w-0 flex-1">
                        <span className="block text-[10px] uppercase font-mono font-semibold text-primary">
                          Chuỗi đọc OTP Mail tự động (khi Outlook hỏi xác minh)
                        </span>
                        <span className="block font-mono text-xs text-foreground truncate select-all">
                          {parsed.fullMailToken}
                        </span>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          👉 Bấm &quot;Chép chuỗi OTP&quot; rồi dán vào{" "}
                          <a
                            href="https://dongvanfb.net/read_mail_box"
                            target="_blank"
                            rel="noreferrer"
                            className="text-primary hover:underline font-semibold inline-flex items-center gap-0.5"
                          >
                            dongvanfb.net/read_mail_box <ExternalLink className="h-2.5 w-2.5 inline" />
                          </a>{" "}
                          để đọc mã xác nhận ngay không cần đăng nhập mail.
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                        <a
                          href="https://dongvanfb.net/read_mail_box"
                          target="_blank"
                          rel="noreferrer"
                          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-border bg-secondary hover:bg-secondary/80 px-3 py-2 text-xs font-semibold text-foreground transition-colors"
                        >
                          <ExternalLink className="h-3.5 w-3.5 text-primary" />
                          <span>Đọc hộp thư</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopy(`${item.id}-fullmail`, parsed.fullMailToken!, "chuỗi đọc OTP mail")}
                          className={`min-h-[44px] min-w-[44px] flex items-center justify-center gap-1 rounded-xl px-3 text-xs font-semibold transition-all ${
                            copiedId === `${item.id}-fullmail`
                              ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                              : "bg-primary/15 text-primary hover:bg-primary/25 border border-primary/30"
                          }`}
                        >
                          {copiedId === `${item.id}-fullmail` ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                              <span>Đã chép</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Chép chuỗi OTP</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Recovery Email or Additional Information */}
                  {parsed.recoveryEmail && (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-secondary/50 px-3.5 py-2.5">
                      <div className="min-w-0">
                        <span className="block text-[10px] uppercase font-mono font-semibold text-muted-foreground">
                          Email khôi phục / Thông tin kèm theo
                        </span>
                        <span className="block font-mono text-xs sm:text-sm font-semibold text-foreground truncate select-all">
                          {parsed.recoveryEmail}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(`${item.id}-rec`, parsed.recoveryEmail!, "thông tin kèm theo")}
                        className={`min-h-[44px] min-w-[44px] flex items-center justify-center gap-1 rounded-xl px-3 text-xs font-semibold transition-all ${
                          copiedId === `${item.id}-rec`
                            ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                            : "bg-secondary text-foreground hover:bg-secondary/80 border border-border"
                        }`}
                        title="Sao chép thông tin kèm theo"
                      >
                        {copiedId === `${item.id}-rec` ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                            <span>Đã chép</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Chép</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {/* Combined Copy */}
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(
                          item.id,
                          [
                            parsed.username,
                            parsed.password,
                            parsed.twoFactor,
                            parsed.webOtpUrl ? `Web OTP: ${parsed.webOtpUrl}` : undefined,
                          ]
                            .filter(Boolean)
                            .join("|"),
                          "trọn bộ tài khoản"
                        )
                      }
                      className={`min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition-colors rounded-xl focus-visible:ring-2 focus-visible:ring-ring ${
                        isCopied ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>
                            Đã sao chép trọn bộ ({[
                              "Email",
                              parsed.password ? "Pass" : null,
                              parsed.twoFactor ? "2FA" : null,
                              parsed.webOtpUrl ? "Web OTP" : null,
                            ]
                              .filter(Boolean)
                              .join(" | ")})!
                          </span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>
                            Sao chép trọn bộ ({[
                              "user",
                              parsed.password ? "pass" : null,
                              parsed.twoFactor ? "2fa" : null,
                              parsed.webOtpUrl ? "webotp" : null,
                            ]
                              .filter(Boolean)
                              .join("|")})
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ) : product?.type === "COURSE_LINK" || Boolean(extractedUrl) ? (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 rounded-2xl border border-border bg-secondary/50 p-3.5">
                  <div className="min-w-0 flex-1">
                    <span className="block text-[10px] uppercase font-mono font-semibold text-muted-foreground mb-0.5">
                      Link Kích Hoạt / Add Slot Chính Chủ (Không Cần Mật Khẩu)
                    </span>
                    <a
                      href={extractedUrl || secretContent}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-xs text-primary hover:underline truncate block select-all"
                    >
                      {extractedUrl || secretContent}
                    </a>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={extractedUrl || secretContent}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] flex items-center gap-1.5 rounded-xl border border-border bg-secondary px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-secondary/80 transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Mở link</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopy(item.id, extractedUrl || secretContent, "đường dẫn kích hoạt")}
                      className={`min-h-[44px] min-w-[44px] flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all focus-visible:ring-2 focus-visible:ring-ring ${
                        isCopied
                          ? "bg-emerald-600 text-white"
                          : "bg-primary text-primary-foreground hover:bg-primary/90"
                      }`}
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Đã chép</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Sao chép</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ) : isSlotItem ? (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <span className="block text-[10px] uppercase font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                      TRẠNG THÁI KÍCH HOẠT SLOT CHÍNH CHỦ
                    </span>
                    <p className="text-xs sm:text-sm font-medium text-foreground break-words select-all leading-relaxed">
                      {parsed.raw}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(item.id, secretContent, "nội dung bàn giao")}
                    className={`min-h-[44px] min-w-[44px] flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-all shrink-0 focus-visible:ring-2 focus-visible:ring-ring ${
                      isCopied
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs"
                    }`}
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span>Đã chép</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        <span>Sao chép</span>
                      </>
                    )}
                  </button>
                </div>
              ) : (
                /* Standard License Key box - Tech Studio Style with Masked Secret Toggle */
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 rounded-2xl border border-border bg-secondary/40 p-4">
                  <div className="min-w-0 flex-1">
                    <span className="block text-[10px] uppercase font-mono font-semibold text-muted-foreground mb-1">
                      MÃ KEY BẢN QUYỀN / API TOKEN
                    </span>
                    <span className="font-mono text-xs sm:text-sm font-semibold text-primary tracking-wider break-all select-all">
                      {revealedSecrets[item.id]
                        ? parsed.raw
                        : maskSecret(parsed.raw, product?.type)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleReveal(item.id)}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-border bg-secondary text-foreground hover:bg-secondary/80 transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                      aria-label={revealedSecrets[item.id] ? "Ẩn mã bí mật" : "Hiện mã bí mật"}
                      title={revealedSecrets[item.id] ? "Ẩn mã bí mật" : "Hiện mã bí mật"}
                    >
                      {revealedSecrets[item.id] ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>

                    {secretContent.startsWith("sk-") && (
                      <>
                        <Link
                          href={
                            secretContent.startsWith("sk-ant")
                              ? `/check-usage?key=${encodeURIComponent(secretContent)}`
                              : `/developer/usage?key=${encodeURIComponent(secretContent)}`
                          }
                          className="min-h-[44px] flex items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/10 hover:bg-primary/20 px-3.5 py-2 text-xs font-semibold text-primary transition-all shadow-xs focus-visible:ring-2 focus-visible:ring-ring"
                          title="Kiểm tra hạn mức quota và log request thời gian thực của Key này"
                        >
                          <Terminal className="h-4 w-4" />
                          <span>Xem Quota & Logs</span>
                        </Link>
                        {!secretContent.startsWith("sk-ant") && isCodexProduct && (
                          <Link
                            href="/codex"
                            className="min-h-[44px] flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 transition-all shadow-xs focus-visible:ring-2 focus-visible:ring-ring"
                            title="Nạp thêm Credit $10–$500 vào Key này đồng giá từ 19.000đ"
                          >
                            <Layers className="h-4 w-4" />
                            <span>Nạp thêm Credit</span>
                          </Link>
                        )}
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => handleCopy(item.id, secretContent, "mã key")}
                      className={`min-h-[44px] min-w-[44px] flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-all shrink-0 focus-visible:ring-2 focus-visible:ring-ring ${
                        isCopied
                          ? "bg-emerald-600 text-white shadow-xs"
                          : "bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs"
                      }`}
                      aria-label="Sao chép Key"
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-4 w-4" />
                          <span>Đã sao chép!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4" />
                          <span>Sao chép Key</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Instructions Guide Box */}
      {isCodexProduct ? (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>{instructions.title || "Hướng dẫn cấu hình Codex AI"}</span>
            </h4>
            <Link
              href="/huong-dan/codex"
              target="_blank"
              className="text-xs text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 font-semibold inline-flex items-center gap-1 transition-colors"
            >
              <span>Mở trang hướng dẫn Codex đầy đủ</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
          <CodexApiGuideHub apiKey={firstSecret} showKeyInput={false} />
        </div>
      ) : isApiKeyProduct ? (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <span>{instructions.title}</span>
            </h4>
            <Link
              href="/huong-dan/api-claude"
              target="_blank"
              className="text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 font-semibold inline-flex items-center gap-1 transition-colors"
            >
              <span>Mở trang hướng dẫn toàn màn hình</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
          <ClaudeApiGuideHub apiKey={firstSecret} showKeyInput={false} />
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card text-card-foreground p-5 sm:p-6 shadow-sm">
          <h4 className="text-sm font-bold text-foreground mb-4 flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-muted-foreground" />
            <span>{instructions.title}</span>
          </h4>

          <div className="space-y-4">
            {instructions.steps.map((stepItem, idx) => {
              const isObj = typeof stepItem === "object" && stepItem !== null;
              const text = isObj ? stepItem.text : String(stepItem);
              const image = isObj ? stepItem.image : undefined;
              const caption = isObj ? stepItem.caption : undefined;

              return (
                <div key={idx} className="space-y-2">
                  <div className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-secondary border border-border text-foreground font-mono font-bold text-[10px] mt-0.5">
                      {idx + 1}
                    </span>
                    <div className="text-xs sm:text-sm text-muted-foreground leading-relaxed pt-0.5">
                      {text}
                    </div>
                  </div>

                  {image && (
                    <div className="ml-7 sm:ml-8 mt-2">
                      <a
                        href={image}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group block overflow-hidden rounded-xl border border-border bg-muted/40 transition-all hover:border-primary/50 max-w-xl"
                        title="Bấm để xem ảnh kích thước lớn"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={image}
                          alt={caption || `Minh họa bước ${idx + 1}`}
                          className="max-h-72 sm:max-h-80 w-auto rounded-t-lg object-contain transition-transform duration-200 group-hover:scale-[1.01]"
                          loading="lazy"
                        />
                        {caption && (
                          <div className="px-3 py-2 text-[11px] text-muted-foreground bg-secondary/80 border-t border-border flex items-center justify-between">
                            <span>📸 {caption}</span>
                            <span className="text-[10px] text-primary font-medium group-hover:underline">
                              Xem ảnh lớn ↗
                            </span>
                          </div>
                        )}
                      </a>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Optional general screenshots gallery if instructions.images provided */}
          {instructions.images && instructions.images.length > 0 && (
            <div className="mt-6 pt-5 border-t border-border space-y-3">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block font-mono">
                Hình ảnh chụp màn hình minh họa:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {instructions.images.map((img, imgIdx) => (
                  <a
                    key={imgIdx}
                    href={img.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group block overflow-hidden rounded-xl border border-border bg-muted/40 transition-all hover:border-primary/50"
                  >
                    <img
                      src={img.url}
                      alt={img.title || `Hình minh họa ${imgIdx + 1}`}
                      className="h-44 w-full object-cover transition-transform group-hover:scale-105"
                      loading="lazy"
                    />
                    {img.title && (
                      <div className="p-2 text-[11px] text-foreground bg-card/90">
                        {img.title}
                      </div>
                    )}
                  </a>
                ))}
              </div>
            </div>
          )}

          {instructions.note && (
            <div className="mt-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
              ⚠️ <strong className="font-semibold text-amber-900 dark:text-amber-200">Lưu ý:</strong> {instructions.note}
            </div>
          )}
        </div>
      )}

      {/* 24/7 Customer Support Assistance Box */}
      <div className="rounded-xl border border-border bg-card text-card-foreground p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-foreground flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              <span>Hỗ trợ kỹ thuật & Bảo hành theo gói</span>
            </h4>
            <p className="text-xs text-muted-foreground mt-1">
              Đội ngũ kỹ thuật viên KhoDEE sẵn sàng hỗ trợ bạn qua Telegram 24/7.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`https://t.me/daitruongstore?text=${encodeURIComponent(`Xin chào KhoDEE, tôi cần hỗ trợ đơn hàng ${orderCode || ""}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] flex items-center gap-2 rounded-xl bg-[#0088cc] hover:bg-[#0088cc]/90 px-4 py-2 text-xs font-semibold text-white transition-all shadow-xs focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Send className="h-4 w-4" />
              <span>Liên hệ Telegram CSKH</span>
            </a>
          </div>
        </div>
      </div>

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-2xl border border-emerald-500/40 bg-card/95 text-card-foreground px-4 py-3 text-xs font-semibold shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-bottom-3 duration-200"
        >
          <Check className="h-4 w-4 text-emerald-500 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
