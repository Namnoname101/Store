"use client";

import React, { useState, useMemo } from "react";
import { copyTextSafe } from "@/lib/clipboard";
import Link from "next/link";
import {
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  AlertTriangle,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  CreditCard,
  KeyRound,
  ExternalLink,
  RefreshCw,
  Truck,
  PlusCircle,
  Send,
  Sparkles,
  Eye,
  EyeOff,
  Play,
  Mail,
  Download,
} from "lucide-react";
import type { AdminOrderDetail } from "@/services/admin.service";
import { isAccountUpgradeProduct } from "@/lib/account-upgrade";
import {
  extractInviteEmailFromNote,
  isSlotEmailInviteProduct,
} from "@/lib/slot-invite";

interface OrdersManagerClientProps {
  initialOrders: AdminOrderDetail[];
  initialQuery?: string;
  initialTabFilter?: string;
  embedded?: boolean;
}

function isOrderActionNeeded(o: AdminOrderDetail): boolean {
  if (o.refundStatus === "REFUND_REQUESTED") return true;
  if (o.status !== "PAID") return false;
  if (
    o.upstreamStatus === "PENDING_MANUAL" ||
    o.upstreamStatus === "AWAITING_SUPPLIER_PAYMENT" ||
    o.upstreamStatus === "FAILED"
  ) {
    return true;
  }
  return (o.deliveredItems?.length || 0) === 0 && o.upstreamStatus !== "COMPLETED";
}

export default function OrdersManagerClient({
  initialOrders,
  initialQuery = "",
  initialTabFilter = "",
  embedded = false,
}: OrdersManagerClientProps) {
  const [orders, setOrders] = useState<AdminOrderDetail[]>(initialOrders);
  const trimmedInitialQuery = initialQuery.trim();
  const initialActionCount = initialOrders.filter(isOrderActionNeeded).length;
  const initialMatchedOrderId = trimmedInitialQuery
    ? initialOrders.find((o) =>
        o.orderCode.toLowerCase().includes(trimmedInitialQuery.toLowerCase())
      )?.id ?? null
    : null;

  const [searchQuery, setSearchQuery] = useState(trimmedInitialQuery);
  const [statusFilter, setStatusFilter] = useState<string>(
    trimmedInitialQuery
      ? "ALL"
      : initialTabFilter === "action" || initialActionCount > 0
      ? "PENDING_MANUAL"
      : "PAID"
  );
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(initialMatchedOrderId);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [retryingOrderId, setRetryingOrderId] = useState<string | null>(null);
  const [refundingOrderId, setRefundingOrderId] = useState<string | null>(null);
  const [manualFulfillOrderId, setManualFulfillOrderId] = useState<string | null>(null);
  const [manualSecretsInput, setManualSecretsInput] = useState<string>("");
  const [isSubmittingFulfill, setIsSubmittingFulfill] = useState<boolean>(false);
  const [fulfillMessage, setFulfillMessage] = useState<{ id: string; success: boolean; text: string } | null>(null);
  const [confirmingOrder, setConfirmingOrder] = useState<AdminOrderDetail | null>(null);
  const [confirmNote, setConfirmNote] = useState<string>("");
  const [isConfirming, setIsConfirming] = useState<boolean>(false);
  const [confirmSuccessMsg, setConfirmSuccessMsg] = useState<string | null>(null);
  const [confirmErrorMsg, setConfirmErrorMsg] = useState<string | null>(null);

  const handleManualConfirm = async (orderId: string, note?: string) => {
    try {
      setIsConfirming(true);
      setConfirmErrorMsg(null);
      const res = await fetch(`/api/admin/orders/${orderId}/manual-confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: note || "Duyệt đơn thủ công bởi Admin" }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setConfirmSuccessMsg(data.message || "Duyệt đơn thành công!");
        setOrders((prev) =>
          prev.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  status: "PAID",
                  paidAt: new Date(),
                  reconciliationStatus: "MANUAL_RESOLVED",
                  reconciliationNote: note || "Duyệt thủ công bởi Admin",
                }
              : o
          )
        );
        setTimeout(() => {
          setConfirmingOrder(null);
          setConfirmSuccessMsg(null);
        }, 1200);
      } else {
        setConfirmErrorMsg(data.error || "Không thể duyệt đơn hàng");
      }
    } catch (err: any) {
      setConfirmErrorMsg(err?.message || "Lỗi kết nối khi duyệt đơn");
    } finally {
      setIsConfirming(false);
    }
  };

  const handleExportCSV = () => {
    if (filteredOrders.length === 0) return;

    let csv = "\uFEFF"; // UTF-8 BOM
    csv += "Mã đơn,Khách hàng,Sản phẩm,Số tiền (VND),Trạng thái,Đối tác dropship,Thời gian tạo,Thời gian thanh toán\n";

    filteredOrders.forEach((o) => {
      const items = (o.orderItems || [])
        .map((i) => `${i.product?.title || "Sản phẩm"} (x${i.quantity})`)
        .join("; ")
        .replace(/"/g, '""');
      const email = (o.customerEmail || "Khách vãng lai").replace(/"/g, '""');
      const createdAt = o.createdAt ? new Date(o.createdAt).toLocaleString("vi-VN") : "";
      const paidAt = o.paidAt ? new Date(o.paidAt).toLocaleString("vi-VN") : "";

      csv += `"${o.orderCode}","${email}","${items}",${o.totalAmount},"${o.status}","${o.upstreamStatus || "N/A"}","${createdAt}","${paidAt}"\n`;
    });

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `khodee_donhang_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const [retryMessage, setRetryMessage] = useState<{
    id: string;
    success: boolean;
    text: string;
  } | null>(null);

  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, boolean>>({});
  const toggleRevealPassword = (id: string) => {
    setRevealedPasswords((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleManualFulfillWithSecret = async (orderId: string, secretText: string, note?: string) => {
    try {
      setIsSubmittingFulfill(true);
      setFulfillMessage(null);
      const res = await fetch(`/api/admin/orders/${orderId}/manual-fulfill`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secrets: [secretText], note }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFulfillMessage({
          id: orderId,
          success: true,
          text: "✨ Hoàn tất nâng cấp và bàn giao thành công cho khách hàng!",
        });
        setOrders((prev) =>
          prev.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  status: "PAID",
                  upstreamStatus: "COMPLETED",
                  deliveredItems: [
                    ...(o.deliveredItems || []),
                    {
                      id: "new-" + Date.now(),
                      productId: o.orderItems?.[0]?.productId || "",
                      secretContent: secretText,
                      status: "SOLD",
                      orderId: o.id,
                      reservedUntil: null,
                      createdAt: new Date(),
                      updatedAt: new Date(),
                    },
                  ],
                }
              : o
          )
        );
      } else {
        setFulfillMessage({
          id: orderId,
          success: false,
          text: data.error || "Không thể hoàn tất nâng cấp",
        });
      }
    } catch (e: any) {
      setFulfillMessage({
        id: orderId,
        success: false,
        text: e.message || "Lỗi mạng khi cập nhật",
      });
    } finally {
      setIsSubmittingFulfill(false);
    }
  };

  const handleManualFulfill = async (orderId: string) => {
    if (!manualSecretsInput.trim()) return;
    try {
      setIsSubmittingFulfill(true);
      setFulfillMessage(null);
      const res = await fetch(`/api/admin/orders/${orderId}/manual-fulfill`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secrets: manualSecretsInput.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.order) {
        setFulfillMessage({
          id: orderId,
          success: true,
          text: data.message || "Bàn giao sản phẩm thành công!",
        });
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, ...data.order } : o))
        );
        setManualSecretsInput("");
        setManualFulfillOrderId(null);
      } else {
        setFulfillMessage({
          id: orderId,
          success: false,
          text: data.error || "Không thể cấp hàng thủ công",
        });
      }
    } catch (err: any) {
      setFulfillMessage({
        id: orderId,
        success: false,
        text: err?.message || "Lỗi mạng khi gửi yêu cầu",
      });
    } finally {
      setIsSubmittingFulfill(false);
    }
  };

  const handleRefundToWallet = async (order: AdminOrderDetail, defaultReason?: string) => {
    const reason = window.prompt(
      `Nhập lý do hoàn ${formatVND(order.totalAmount)} đơn #${order.orderCode} vào ví khách hàng:`,
      defaultReason || "Thiếu mã 2FA / Hủy đơn hoàn tiền về ví"
    );
    if (reason === null) return;
    try {
      setRefundingOrderId(order.id);
      setFulfillMessage(null);
      const res = await fetch(`/api/admin/orders/${order.id}/refund-to-wallet`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFulfillMessage({
          id: order.id,
          success: true,
          text: data.message || `Đã hoàn tiền đơn #${order.orderCode} vào ví khách!`,
        });
        setOrders((prev) =>
          prev.map((o) =>
            o.id === order.id
              ? {
                  ...o,
                  upstreamStatus: "REFUNDED",
                  refundStatus: "REFUNDED",
                  reconciliationStatus: "REFUNDED",
                  reconciliationNote: reason.trim() || o.reconciliationNote,
                }
              : o
          )
        );
      } else {
        setFulfillMessage({
          id: order.id,
          success: false,
          text: data.error || "Không thể hoàn tiền đơn hàng",
        });
      }
    } catch (err: any) {
      setFulfillMessage({
        id: order.id,
        success: false,
        text: err?.message || "Lỗi kết nối khi hoàn tiền",
      });
    } finally {
      setRefundingOrderId(null);
    }
  };

  const handleSetPendingManual = async (orderId: string) => {
    try {
      setRetryingOrderId(orderId);
      setRetryMessage(null);
      const res = await fetch(`/api/admin/orders/${orderId}/set-pending-manual`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: "Đang đợi xử lý / thêm vào Family" }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setRetryMessage({
          id: orderId,
          success: true,
          text: data.message || "Đã chuyển đơn sang trạng thái Đang đợi!",
        });
        setOrders((prev) =>
          prev.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  upstreamStatus: "PENDING_MANUAL",
                  upstreamError: null,
                }
              : o
          )
        );
      } else {
        setRetryMessage({
          id: orderId,
          success: false,
          text: data.error || "Không thể chuyển sang trạng thái Đang đợi",
        });
      }
    } catch (err: any) {
      setRetryMessage({
        id: orderId,
        success: false,
        text: err?.message || "Lỗi kết nối máy chủ",
      });
    } finally {
      setRetryingOrderId(null);
    }
  };

  const handleRetryUpstream = async (orderId: string) => {
    try {
      setRetryingOrderId(orderId);
      setRetryMessage(null);
      const res = await fetch(`/api/admin/orders/${orderId}/retry-upstream`, {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setRetryMessage({
          id: orderId,
          success: true,
          text: `Cấp mã lại thành công! (Mã đối tác: ${data.upstreamOrderId || "OK"})`,
        });
        setOrders((prev) =>
          prev.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  upstreamStatus: data.status || "COMPLETED",
                  upstreamOrderId: data.upstreamOrderId || o.upstreamOrderId,
                  upstreamError: null,
                }
              : o
          )
        );
      } else {
        setRetryMessage({
          id: orderId,
          success: false,
          text: data.error || "Thử lại thất bại",
        });
      }
    } catch (err: any) {
      setRetryMessage({
        id: orderId,
        success: false,
        text: err?.message || "Lỗi kết nối khi gửi yêu cầu thử lại",
      });
    } finally {
      setRetryingOrderId(null);
    }
  };

  const getUpstreamStatusBadge = (upstreamStatus?: string) => {
    switch (upstreamStatus) {
      case "PENDING_MANUAL":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-300 border border-amber-500/40 animate-pulse">
            <Clock className="h-3 w-3 text-amber-400" />
            Đang đợi xử lý (Thủ công)
          </span>
        );
      case "AWAITING_SUPPLIER_PAYMENT":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300 border border-amber-500/30">
            <Clock className="h-3 w-3 text-amber-400" />
            Đang đợi nạp ví NCC
          </span>
        );
      case "COMPLETED":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="h-3 w-3 text-emerald-400" />
            Cấp mã tự động: Thành công
          </span>
        );
      case "PENDING_UPSTREAM":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-400 border border-amber-500/20">
            <Clock className="h-3 w-3 text-amber-400 animate-spin" />
            Đang cấp mã tự động...
          </span>
        );
      case "FAILED":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2.5 py-0.5 text-xs font-semibold text-rose-400 border border-rose-500/20">
            <AlertCircle className="h-3 w-3 text-rose-400" />
            Lỗi cấp mã đối tác
          </span>
        );
      case "REFUNDED":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/10 px-2.5 py-0.5 text-xs font-semibold text-purple-400 border border-purple-500/20">
            Đã hoàn tiền
          </span>
        );
      default:
        return null;
    }
  };

  const formatVND = (amount: number) => {
    return new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
    }).format(amount);
  };

  const formatDate = (date: Date | string | null | undefined) => {
    if (!date) return "-";
    return new Date(date).toLocaleString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const handleCopy = (text: string) => {
    copyTextSafe(text);
    setCopiedKey(text);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const toggleExpand = (orderId: string) => {
    setExpandedOrderId(expandedOrderId === orderId ? null : orderId);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PAID":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-400 border border-emerald-500/20">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Đã thanh toán
          </span>
        );
      case "PENDING":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-400 border border-amber-500/20">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
            Chờ thanh toán
          </span>
        );
      case "EXPIRED":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-500/10 px-2.5 py-0.5 text-xs font-semibold text-slate-400 border border-slate-500/20">
            Hết hạn
          </span>
        );
      case "CANCELLED":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2.5 py-0.5 text-xs font-semibold text-rose-400 border border-rose-500/20">
            Đã hủy
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-semibold text-slate-300">
            {status}
          </span>
        );
    }
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const matchesSearch =
        order.orderCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (order.customerEmail && order.customerEmail.toLowerCase().includes(searchQuery.toLowerCase())) ||
        order.transactions?.some((t) =>
          t.transactionId.toLowerCase().includes(searchQuery.toLowerCase())
        );

      const matchesStatus =
        statusFilter === "ALL"
          ? true
          : statusFilter === "PENDING_MANUAL"
          ? isOrderActionNeeded(order)
          : order.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [orders, searchQuery, statusFilter]);

  const pendingManualCount = useMemo(() => {
    return orders.filter(isOrderActionNeeded).length;
  }, [orders]);

  const statusCounts = useMemo(() => {
    return {
      ALL: orders.length,
      PENDING_MANUAL: pendingManualCount,
      PAID: orders.filter((o) => o.status === "PAID").length,
      PENDING: orders.filter((o) => o.status === "PENDING").length,
      EXPIRED: orders.filter((o) => o.status === "EXPIRED").length,
    };
  }, [orders, pendingManualCount]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      {!embedded && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Quản lý đơn hàng</h1>
            <p className="text-sm text-slate-400 mt-1">
              Theo dõi trạng thái đối soát VietQR, lịch sử thanh toán và mã sản phẩm đã bàn giao cho khách hàng.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={filteredOrders.length === 0}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 disabled:opacity-50 self-start sm:self-auto"
          >
            <Download className="h-4 w-4" />
            <span>Xuất CSV</span>
          </button>
        </div>
      )}

      {/* Out-of-stock Manual Fulfillment Urgent Alert */}
      {pendingManualCount > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-rose-300 shadow-lg">
          <div className="flex items-center gap-3">
            <span className="relative flex h-3 w-3 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500"></span>
            </span>
            <div>
              <p className="text-sm font-bold text-white">
                Có {pendingManualCount} đơn hàng đã thanh toán đang chờ cấp key thủ công!
              </p>
              <p className="text-xs text-rose-300/80 mt-0.5">
                Khách hàng đang đợi tại màn hình nhận hàng. Bấm vào đơn và chọn <strong>+ Cấp thủ công</strong> để giao mã ngay cho khách!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setStatusFilter("PENDING_MANUAL")}
            className="rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold px-4 py-2 transition-all shadow-md shrink-0 active:scale-95"
          >
            Lọc {pendingManualCount} đơn cần cấp mã
          </button>
        </div>
      )}

      {/* Filters and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Status Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {[
            ...(pendingManualCount > 0 || statusFilter === "PENDING_MANUAL"
              ? [
                  {
                    key: "PENDING_MANUAL",
                    label: "Cần xử lý ngay",
                    count: statusCounts.PENDING_MANUAL,
                    isUrgent: true,
                  },
                ]
              : []),
            { key: "PAID", label: "Đã thanh toán", count: statusCounts.PAID },
            { key: "PENDING", label: "Chờ thanh toán", count: statusCounts.PENDING },
            { key: "EXPIRED", label: "Hết hạn", count: statusCounts.EXPIRED },
            { key: "ALL", label: "Tất cả", count: statusCounts.ALL },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setStatusFilter(tab.key)}
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                statusFilter === tab.key
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                  : "border border-slate-800 bg-slate-900/80 text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                  statusFilter === tab.key
                    ? "bg-indigo-800 text-indigo-100"
                    : "bg-slate-800 text-slate-400"
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Search & CSV Export */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-72">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
            <input
              type="text"
              placeholder="Tìm mã đơn, email, mã GD..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-800 bg-slate-900/80 py-2.5 pl-10 pr-4 text-sm text-slate-200 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          {embedded && (
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={filteredOrders.length === 0}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 disabled:opacity-50 shrink-0"
              title="Xuất danh sách đơn đang lọc ra CSV"
            >
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* Orders Table */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/40 backdrop-blur-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Mã đơn</th>
                <th className="px-5 py-3.5 font-semibold">Khách hàng</th>
                <th className="px-5 py-3.5 font-semibold">Sản phẩm</th>
                <th className="px-5 py-3.5 font-semibold">Số tiền</th>
                <th className="px-5 py-3.5 font-semibold">Trạng thái</th>
                <th className="px-5 py-3.5 font-semibold">Thời gian</th>
                <th className="px-5 py-3.5 font-semibold text-right">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-sm text-slate-500">
                    <div className="space-y-2">
                      <p>
                        {statusFilter === "PAID"
                          ? "Chưa có đơn hàng nào đã thanh toán."
                          : statusFilter === "PENDING"
                          ? "Không có đơn hàng nào đang chờ thanh toán."
                          : statusFilter === "EXPIRED"
                          ? "Không có đơn hàng hết hạn nào."
                          : "Không tìm thấy đơn hàng nào."}
                      </p>
                      {statusFilter !== "ALL" && statusCounts.ALL > 0 && (
                        <button
                          type="button"
                          onClick={() => setStatusFilter("ALL")}
                          className="text-xs text-indigo-400 hover:text-indigo-300 underline font-medium"
                        >
                          Xem tất cả {statusCounts.ALL} đơn hàng
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => {
                  const isExpanded = expandedOrderId === order.id;
                  return (
                    <React.Fragment key={order.id}>
                      <tr
                        className={`hover:bg-slate-800/30 transition-colors ${
                          isExpanded ? "bg-indigo-600/5" : ""
                        }`}
                      >
                        <td className="px-5 py-4 font-mono font-bold text-indigo-300">
                          {order.orderCode}
                        </td>
                        <td className="px-5 py-4 text-slate-300">
                          {order.customerEmail || <span className="text-slate-500 italic">Khách vãng lai</span>}
                        </td>
                        <td className="px-5 py-4 text-slate-300">
                          {order.orderItems?.length > 0
                            ? order.orderItems
                                .map((i) => `${i.product?.title || "Sản phẩm"} (x${i.quantity})`)
                                .join(", ")
                            : "N/A"}
                        </td>
                        <td className="px-5 py-4 font-bold text-white">
                          {formatVND(order.totalAmount)}
                        </td>
                        <td className="px-5 py-4 space-y-1">
                          <div>{getStatusBadge(order.status)}</div>
                          {order.upstreamStatus && order.upstreamStatus !== "NOT_APPLICABLE" && (
                            <div>{getUpstreamStatusBadge(order.upstreamStatus)}</div>
                          )}
                        </td>
                        <td className="px-5 py-4 text-xs text-slate-400">
                          <div>Tạo: {formatDate(order.createdAt)}</div>
                          {order.paidAt && (
                            <div className="text-emerald-400 font-medium">
                              Thanh toán: {formatDate(order.paidAt)}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-4 text-right">
                          <button
                            onClick={() => toggleExpand(order.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-slate-700 hover:text-white transition-all"
                          >
                            <span>Key & GD</span>
                            {isExpanded ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </td>
                      </tr>

                      {/* Expandable Order Details (Delivered Keys & Payment Transactions) */}
                      {isExpanded && (
                        <tr className="bg-slate-950/80 border-b border-slate-800">
                          <td colSpan={7} className="px-6 py-5">
                            <div className="space-y-4">
                              {/* Refund Request Info Banner */}
                              {order.refundInfo && (() => {
                                let refundData: any = null;
                                try {
                                  refundData = JSON.parse(order.refundInfo);
                                } catch {
                                  refundData = { raw: order.refundInfo };
                                }

                                return (
                                  <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs space-y-2">
                                    <div className="flex items-center gap-2 text-amber-400 font-bold">
                                      <AlertTriangle className="h-4 w-4 shrink-0" />
                                      <span className="text-sm">Yêu cầu hoàn tiền từ khách hàng</span>
                                    </div>
                                    {refundData.bankName ? (
                                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-1 text-slate-300">
                                        <div>
                                          <span className="text-slate-400 block text-[11px]">Ngân hàng:</span>
                                          <span className="font-semibold text-white">{refundData.bankName}</span>
                                        </div>
                                        <div>
                                          <span className="text-slate-400 block text-[11px]">Số tài khoản:</span>
                                          <span className="font-mono font-bold text-amber-300 select-all">{refundData.accountNumber}</span>
                                        </div>
                                        <div>
                                          <span className="text-slate-400 block text-[11px]">Chủ tài khoản:</span>
                                          <span className="font-bold text-white uppercase">{refundData.accountName}</span>
                                        </div>
                                        <div>
                                          <span className="text-slate-400 block text-[11px]">Thời gian yêu cầu:</span>
                                          <span className="text-slate-300">{formatDate(refundData.requestedAt)}</span>
                                        </div>
                                        {refundData.note && (
                                          <div className="sm:col-span-2 md:col-span-4 text-slate-300 bg-slate-900/60 p-2 rounded-lg border border-slate-800">
                                            <span className="text-slate-400">Ghi chú:</span> {refundData.note}
                                          </div>
                                        )}
                                      </div>
                                    ) : (
                                      <div className="font-mono text-slate-300 select-all">{refundData.raw || order.refundInfo}</div>
                                    )}
                                  </div>
                                );
                              })()}

                              {/* Upstream Dropship Details & Retry */}
                              {order.upstreamStatus && order.upstreamStatus !== "NOT_APPLICABLE" && (
                                <div className="rounded-xl border border-slate-800 bg-slate-900 p-3.5 space-y-3">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                      <Truck className="h-4 w-4 text-indigo-400" />
                                      <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                                        Cấp phát tự động qua đối tác (Dropshipping)
                                      </span>
                                      {getUpstreamStatusBadge(order.upstreamStatus)}
                                    </div>
                                    {order.upstreamOrderId && (
                                      <div className="flex items-center gap-2">
                                        <span
                                          className="text-xs text-slate-400 font-mono"
                                          title={order.upstreamOrderId}
                                        >
                                          Mã đối tác:{" "}
                                          <strong className="text-indigo-300">
                                            {(() => {
                                              const parts = order.upstreamOrderId
                                                .split(",")
                                                .map((s) => s.trim())
                                                .filter(Boolean);
                                              if (parts.length <= 3) return order.upstreamOrderId;
                                              return `${parts.slice(0, 3).join(", ")} (+${parts.length - 3} đơn)`;
                                            })()}
                                          </strong>
                                        </span>
                                        <Link
                                          href={`/order-success/${order.orderCode}${(order as any).accessToken ? `?token=${encodeURIComponent((order as any).accessToken)}` : ""}`}
                                          target="_blank"
                                          className="text-[11px] text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1 font-medium bg-indigo-500/10 hover:bg-indigo-500/20 px-2 py-0.5 rounded border border-indigo-500/20 transition-colors"
                                        >
                                          <ExternalLink className="h-3 w-3" />
                                          <span>Xem tiến trình</span>
                                        </Link>
                                      </div>
                                    )}
                                  </div>

                                  {order.upstreamError && (
                                    <div className="rounded-lg bg-rose-950/40 border border-rose-800/40 p-2.5 text-xs text-rose-300 space-y-1">
                                      <div className="font-semibold flex items-center gap-1.5">
                                        <AlertCircle className="h-3.5 w-3.5 text-rose-400" />
                                        <span>Lỗi phản hồi từ sàn nguồn:</span>
                                      </div>
                                      <p className="font-mono text-[11px] select-all">{order.upstreamError}</p>
                                    </div>
                                  )}

                                  {retryMessage && retryMessage.id === order.id && (
                                    <div
                                      className={`p-2.5 rounded-lg text-xs font-medium border ${
                                        retryMessage.success
                                          ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-300"
                                          : "bg-rose-500/10 border-rose-500/20 text-rose-300"
                                      }`}
                                    >
                                      {retryMessage.text}
                                    </div>
                                  )}

                                  {(order.upstreamStatus === "FAILED" ||
                                    order.upstreamStatus === "PENDING_MANUAL" ||
                                    order.upstreamStatus === "AWAITING_SUPPLIER_PAYMENT" ||
                                    order.upstreamStatus === "PENDING_UPSTREAM") && (
                                    <div className="flex flex-wrap items-center gap-2 pt-1">
                                      {order.upstreamStatus !== "PENDING_MANUAL" && (
                                        <button
                                          type="button"
                                          onClick={() => handleSetPendingManual(order.id)}
                                          disabled={retryingOrderId === order.id}
                                          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50 transition-all shadow-md shadow-amber-600/20"
                                        >
                                          <Clock className="h-3.5 w-3.5" />
                                          <span>Chuyển Đang đợi</span>
                                        </button>
                                      )}
                                      <button
                                        onClick={() => handleRetryUpstream(order.id)}
                                        disabled={retryingOrderId === order.id}
                                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition-all shadow-md shadow-indigo-600/20"
                                      >
                                        <RefreshCw
                                          className={`h-3.5 w-3.5 ${
                                            retryingOrderId === order.id ? "animate-spin" : ""
                                          }`}
                                        />
                                        <span>{retryingOrderId === order.id ? "Đang gửi đơn..." : "Thử đặt lại qua API"}</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setManualFulfillOrderId(manualFulfillOrderId === order.id ? null : order.id);
                                          setManualSecretsInput("");
                                          setFulfillMessage(null);
                                        }}
                                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 transition-all shadow-md shadow-emerald-600/20"
                                      >
                                        <PlusCircle className="h-3.5 w-3.5" />
                                        <span>Cấp hàng thủ công</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}
                              {/* Dedicated YouTube Family Task Card */}
                              {(() => {
                                const note = order.customerNote || "";
                                const isYoutubeFamily =
                                  note.includes("YOUTUBE_FAMILY") ||
                                  order.orderItems?.some(
                                    (i) =>
                                      i.product?.slug?.includes("youtube") ||
                                      i.product?.title?.toLowerCase().includes("youtube")
                                  );

                                if (!isYoutubeFamily) return null;

                                const cleanYoutubeNote = note
                                  .replace(/\[?YOUTUBE_FAMILY_INVITES?\]?/gi, "")
                                  .replace(/\[?YOUTUBE_FAMILY\]?/gi, "")
                                  .trim();

                                let parsedYoutubeEmails: string[] = [];
                                const lines = cleanYoutubeNote.split("\n").map((l) => l.trim()).filter(Boolean);
                                for (const line of lines) {
                                  const match = line.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
                                  if (match) {
                                    parsedYoutubeEmails.push(match[0]);
                                  } else if (line.includes("@")) {
                                    parsedYoutubeEmails.push(line);
                                  }
                                }

                                if (parsedYoutubeEmails.length === 0 && order.customerEmail) {
                                  parsedYoutubeEmails.push(order.customerEmail);
                                }
                                if (parsedYoutubeEmails.length === 0) {
                                  parsedYoutubeEmails.push("Khách chưa nhập email");
                                }

                                const isDone = order.upstreamStatus === "COMPLETED";
                                const allEmailsText = parsedYoutubeEmails.join("\n");

                                return (
                                  <div className="rounded-xl border border-red-500/40 bg-red-950/20 p-4 space-y-3 shadow-md mb-4">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-red-500/20 pb-3">
                                      <div className="flex items-center gap-2">
                                        <div className="h-7 w-7 rounded-lg bg-red-600 flex items-center justify-center text-white shadow-sm">
                                          <Play className="h-3.5 w-3.5 fill-current" />
                                        </div>
                                        <div>
                                          <span className="text-xs font-bold uppercase tracking-wider text-red-200">
                                            Nhiệm vụ thêm Family YouTube Premium ({parsedYoutubeEmails.length} Email)
                                          </span>
                                          <div className="text-[11px] text-red-300/70">
                                            Đơn hàng #{order.orderCode} • Tổng tiền: {order.totalAmount.toLocaleString("vi-VN")}đ
                                          </div>
                                        </div>
                                      </div>

                                      <div className="flex flex-wrap items-center gap-2">
                                        <a
                                          href="https://families.google.com/families"
                                          target="_blank"
                                          rel="noreferrer"
                                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600/30 hover:bg-red-600/50 border border-red-500/40 text-red-100 hover:text-white text-xs font-medium transition-all"
                                          title="Mở Google Family Admin để mời thành viên"
                                        >
                                          <ExternalLink className="h-3.5 w-3.5 text-red-300" />
                                          <span>Mở Google Family</span>
                                        </a>

                                        <button
                                          type="button"
                                          onClick={() => handleCopy(allEmailsText)}
                                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 hover:text-white text-xs font-medium transition-all"
                                          title="Copy toàn bộ danh sách Gmail"
                                        >
                                          <Copy className="h-3.5 w-3.5 text-red-400" />
                                          <span>Copy all ({parsedYoutubeEmails.length})</span>
                                        </button>

                                        <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full font-mono ${
                                          isDone
                                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                            : "bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse"
                                        }`}>
                                          {isDone ? "✓ ĐÃ ADD FAMILY XONG (DONE)" : "⏳ CHỜ ADMIN ADD FAMILY"}
                                        </span>

                                        {!isDone && (
                                          <button
                                            type="button"
                                            disabled={isSubmittingFulfill}
                                            onClick={async () => {
                                              const confirmDone = window.confirm(
                                                `Xác nhận bạn đã gửi lời mời Family YouTube Premium cho ${parsedYoutubeEmails.length} email (${parsedYoutubeEmails.join(", ")})?\nBấm OK để hoàn tất đơn hàng và gửi hướng dẫn kích hoạt cho khách!`
                                              );
                                              if (!confirmDone) return;
                                              const defaultSecrets = parsedYoutubeEmails.map((email, idx) =>
                                                `EMAIL #${idx + 1}: ${email} | GÓI: YouTube Premium 1 Tháng Chính Chủ (Gia hạn nhóm Gia đình) | TRẠNG THÁI: Đã gửi lời mời Family thành công 100%! | HƯỚNG DẪN: Quý khách vui lòng kiểm tra hộp thư Gmail (hoặc mục Spam/Quảng cáo), mở thư mời từ Google Families / YouTube và bấm "Chấp nhận lời mời" (Accept Invitation) để kích hoạt trọn vẹn YouTube Premium & YouTube Music.`
                                              );
                                              await handleManualFulfillWithSecret(
                                                order.id,
                                                defaultSecrets.join("\n"),
                                                `Admin đã thêm Family YouTube Premium thành công (${parsedYoutubeEmails.length} email)`
                                              );
                                            }}
                                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-emerald-600 hover:from-red-500 hover:to-emerald-500 text-white text-xs font-extrabold transition-all shadow-md shadow-red-600/30 active:scale-95 cursor-pointer disabled:opacity-50"
                                          >
                                            <Sparkles className="h-4 w-4 text-amber-300 animate-spin" />
                                            <span>✨ HOÀN TẤT ADD FAMILY (BẤM DONE)</span>
                                          </button>
                                        )}
                                      </div>
                                    </div>

                                    {/* Email List Display */}
                                    <div className="space-y-2">
                                      <div className="hidden sm:grid grid-cols-12 gap-2 text-[11px] font-bold text-slate-400 px-3 uppercase tracking-wider">
                                        <div className="col-span-1 text-center">STT</div>
                                        <div className="col-span-8">Địa chỉ Gmail khách nhận lời mời Family</div>
                                        <div className="col-span-3 text-right">Thao tác</div>
                                      </div>

                                      {parsedYoutubeEmails.map((email, index) => (
                                        <div
                                          key={index}
                                          className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs bg-slate-900/90 p-3 rounded-xl border border-slate-800 items-center hover:border-red-500/30 transition-colors"
                                        >
                                          <div className="sm:col-span-1 text-slate-400 font-mono font-bold sm:text-center flex items-center justify-between sm:justify-center">
                                            <span className="sm:hidden text-slate-500 font-normal">Gmail</span>
                                            <span>#{index + 1}</span>
                                          </div>

                                          <div className="sm:col-span-8">
                                            <span className="text-slate-400 block text-[10px] font-medium sm:hidden mb-0.5">Gmail:</span>
                                            <div className="flex items-center gap-2 font-mono font-bold text-white select-all">
                                              <span className="truncate text-red-200">{email}</span>
                                              <button
                                                type="button"
                                                onClick={() => handleCopy(email)}
                                                className="text-slate-400 hover:text-white p-1 rounded bg-slate-800 hover:bg-slate-700 transition-colors shrink-0"
                                                title="Copy Gmail này"
                                              >
                                                {copiedKey === email ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                                              </button>
                                            </div>
                                          </div>

                                          <div className="sm:col-span-3 sm:text-right flex items-center justify-end gap-2">
                                            <a
                                              href={`mailto:${email}`}
                                              className="text-slate-400 hover:text-white text-[11px] px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700"
                                            >
                                              Gửi mail
                                            </a>
                                            <button
                                              type="button"
                                              onClick={() => handleCopy(email)}
                                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-300 hover:text-white px-2 py-1 rounded bg-red-600/20 hover:bg-red-600/40 border border-red-500/30"
                                            >
                                              <Copy className="h-3 w-3" />
                                              <span>Copy</span>
                                            </button>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                );
                              })()}

                              {/* Dedicated Slot Email Invite Task Card (Gemini 5TB Slot / Canva Slot / Adobe Slot) */}
                              {(() => {
                                const note = order.customerNote || "";
                                const isYoutubeCheck =
                                  note.includes("YOUTUBE_FAMILY") ||
                                  order.orderItems?.some((i) => i.product?.slug?.includes("youtube") || i.product?.title?.toLowerCase().includes("youtube"));
                                const isSlotInviteOrder =
                                  !isYoutubeCheck &&
                                  (note.includes("SLOT_EMAIL_INVITE") ||
                                    order.orderItems?.some((i) =>
                                      isSlotEmailInviteProduct({
                                        slug: i.product?.slug,
                                        title: i.product?.title,
                                      })
                                    ));

                                if (!isSlotInviteOrder) return null;

                                const itemNote = order.orderItems?.find((i) => i.customerNote)?.customerNote;
                                const targetInviteEmail =
                                  extractInviteEmailFromNote(itemNote || note, order.customerEmail) ||
                                  "Khách chưa nhập email";
                                const isDone = order.upstreamStatus === "COMPLETED";
                                const primaryTitle = order.orderItems?.[0]?.product?.title || "Gói Slot Chính Chủ";

                                return (
                                  <div className="rounded-xl border border-indigo-500/40 bg-indigo-950/20 p-4 space-y-3 shadow-md mb-4">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-indigo-500/20 pb-3">
                                      <div className="flex items-center gap-2">
                                        <div className="h-7 w-7 rounded-lg bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-indigo-200">
                                          <Mail className="h-4 w-4" />
                                        </div>
                                        <div>
                                          <span className="text-xs font-bold uppercase tracking-wider text-indigo-200">
                                            Email nhận nâng cấp Slot chính chủ
                                          </span>
                                          <div className="text-[11px] text-indigo-300/70">
                                            {primaryTitle} • Đơn #{order.orderCode}
                                          </div>
                                        </div>
                                      </div>

                                      <div className="flex flex-wrap items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() => handleCopy(targetInviteEmail)}
                                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 hover:text-white text-xs font-medium transition-all"
                                        >
                                          {copiedKey === targetInviteEmail ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5 text-indigo-400" />}
                                          <span>Copy Email</span>
                                        </button>

                                        <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full font-mono ${
                                          isDone
                                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                            : "bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse"
                                        }`}>
                                          {isDone ? "✓ ĐÃ MỜI SLOT XONG" : "⏳ CHỜ MỜI / CẤP SLOT"}
                                        </span>

                                        {!isDone && order.upstreamStatus !== "REFUNDED" && (
                                          <button
                                            type="button"
                                            disabled={isSubmittingFulfill}
                                            onClick={async () => {
                                              const confirmDone = window.confirm(
                                                `Xác nhận đã gửi lời mời nâng cấp Slot cho email: ${targetInviteEmail}?`
                                              );
                                              if (!confirmDone) return;
                                              const deliveredMsg = `EMAIL: ${targetInviteEmail} | GÓI: ${primaryTitle} | TRẠNG THÁI: Đã gửi lời mời nâng cấp Slot chính chủ thành công! Quý khách vui lòng mở hộp thư Gmail (${targetInviteEmail}) và bấm "Chấp nhận lời mời" (Accept Invitation) để hoàn tất kích hoạt.`;
                                              await handleManualFulfillWithSecret(
                                                order.id,
                                                deliveredMsg,
                                                `Admin đã gửi lời mời Slot cho ${targetInviteEmail}`
                                              );
                                            }}
                                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md shadow-emerald-600/25 cursor-pointer disabled:opacity-50"
                                          >
                                            <CheckCircle2 className="h-3.5 w-3.5" />
                                            <span>Xác nhận đã mời Slot</span>
                                          </button>
                                        )}
                                      </div>
                                    </div>

                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-900/90 p-3 rounded-xl border border-slate-800 text-xs">
                                      <div>
                                        <span className="text-slate-400 block text-[10px] uppercase font-semibold mb-0.5">
                                          Email cần nâng cấp (Khách nhập):
                                        </span>
                                        <span className="font-mono font-bold text-emerald-300 text-sm select-all">
                                          {targetInviteEmail}
                                        </span>
                                      </div>
                                      {order.customerEmail && order.customerEmail !== targetInviteEmail && (
                                        <div className="sm:text-right">
                                          <span className="text-slate-500 block text-[10px] uppercase font-semibold mb-0.5">
                                            Email tài khoản đặt đơn:
                                          </span>
                                          <span className="font-mono text-slate-400">
                                            {order.customerEmail}
                                          </span>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                );
                              })()}

                              {/* Dedicated Account Upgrade Task Card */}
                                {(() => {
                                  const note = order.customerNote || "";
                                  const isYoutubeCheck =
                                    note.includes("YOUTUBE_FAMILY") ||
                                    order.orderItems?.some((i) => i.product?.slug?.includes("youtube") || i.product?.title?.toLowerCase().includes("youtube"));
                                  const isSlotInviteCheck =
                                    note.includes("SLOT_EMAIL_INVITE") ||
                                    order.orderItems?.some((i) =>
                                      isSlotEmailInviteProduct({
                                        slug: i.product?.slug,
                                        title: i.product?.title,
                                      })
                                    );
                                  const isUpgrade =
                                    !isYoutubeCheck &&
                                    !isSlotInviteCheck &&
                                    (note.includes("UPGRADE_ACCOUNT") ||
                                    note.includes("GMAIL:") ||
                                    order.orderItems?.some((i) =>
                                      isAccountUpgradeProduct({
                                        slug: i.product?.slug,
                                        title: i.product?.title,
                                      })
                                    ));

                                  if (!isUpgrade) return null;

                                  // Parse accounts from customer note (supports single tk|mk|2fa or batch lines or legacy GMAIL:... format)
                                  const cleanNote = note
                                    .replace(/\[?UPGRADE_ACCOUNTS?\]?/gi, "")
                                    .trim();

                                  let parsedAccounts: Array<{ email: string; pass: string; twoFa: string; raw: string }> = [];

                                  if (cleanNote.includes("GMAIL:") || cleanNote.includes("PASS:")) {
                                    const mailMatch = cleanNote.match(/GMAIL:\s*([^|\s\n]+)/i);
                                    const passMatch = cleanNote.match(/PASS:\s*([^|\s\n]+)/i);
                                    const twoFaMatch = cleanNote.match(/2FA:\s*([^|\n]+)/i);
                                    parsedAccounts.push({
                                      email: mailMatch ? mailMatch[1].trim() : (order.customerEmail || "Không có email"),
                                      pass: passMatch ? passMatch[1].trim() : "Không có mật khẩu",
                                      twoFa: twoFaMatch ? twoFaMatch[1].trim() : "N/A",
                                      raw: cleanNote,
                                    });
                                  } else {
                                    const lines = cleanNote.split("\n").map(l => l.trim()).filter(Boolean);
                                    for (const line of lines) {
                                      if (line.includes("|")) {
                                        const parts = line.split("|").map(p => p.trim());
                                        parsedAccounts.push({
                                          email: parts[0] || (order.customerEmail || "N/A"),
                                          pass: parts[1] || "Không có mật khẩu",
                                          twoFa: parts.slice(2).join("|") || "N/A",
                                          raw: line,
                                        });
                                      } else {
                                        parsedAccounts.push({
                                          email: line,
                                          pass: "Không có mật khẩu",
                                          twoFa: "N/A",
                                          raw: line,
                                        });
                                      }
                                    }
                                  }

                                  if (parsedAccounts.length === 0) {
                                    parsedAccounts.push({
                                      email: order.customerEmail || "Không có email",
                                      pass: "Không có mật khẩu",
                                      twoFa: "N/A",
                                      raw: order.customerEmail || "",
                                    });
                                  }

                                  const isDone = order.upstreamStatus === "COMPLETED";
                                  const allRawText = parsedAccounts.map(a => a.raw).join("\n");

                                  return (
                                    <div className="rounded-xl border border-purple-500/40 bg-purple-950/20 p-4 space-y-3 shadow-md mb-4">
                                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-purple-500/20 pb-3">
                                        <div className="flex items-center gap-2">
                                          <div className="h-7 w-7 rounded-lg bg-purple-500/20 border border-purple-500/30 flex items-center justify-center text-purple-300">
                                            <Sparkles className="h-4 w-4" />
                                          </div>
                                          <div>
                                            <span className="text-xs font-bold uppercase tracking-wider text-purple-200">
                                              Nhiệm vụ nâng cấp Google One 5TB chính chủ ({parsedAccounts.length} tài khoản)
                                            </span>
                                            <div className="text-[11px] text-purple-300/70">
                                              Đơn hàng #{order.orderCode} • Giá niêm yết: {order.totalAmount.toLocaleString("vi-VN")}đ
                                            </div>
                                          </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2">
                                          <button
                                            type="button"
                                            onClick={() => handleCopy(allRawText)}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 hover:text-white text-xs font-medium transition-all"
                                            title="Copy toàn bộ danh sách tài khoản dạng TXT"
                                          >
                                            <Copy className="h-3.5 w-3.5 text-indigo-400" />
                                            <span>Copy all ({parsedAccounts.length})</span>
                                          </button>

                                          <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full font-mono ${
                                            isDone
                                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                              : order.upstreamStatus === "REFUNDED"
                                              ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                                              : "bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse"
                                          }`}>
                                            {isDone
                                              ? "✓ ĐÃ NÂNG CẤP XONG (DONE)"
                                              : order.upstreamStatus === "REFUNDED"
                                              ? "↩ ĐÃ HOÀN TIỀN VÀO VÍ"
                                              : "⏳ CHỜ ADMIN NÂNG CẤP"}
                                          </span>

                                          {!isDone && order.upstreamStatus !== "REFUNDED" && order.userId && (
                                            <button
                                              type="button"
                                              disabled={refundingOrderId === order.id}
                                              onClick={() =>
                                                handleRefundToWallet(
                                                  order,
                                                  "Thiếu mã 2FA hợp lệ — hoàn tiền vào ví để khách đặt lại"
                                                )
                                              }
                                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                                            >
                                              <span>
                                                {refundingOrderId === order.id
                                                  ? "Đang hoàn..."
                                                  : "Hoàn tiền vào ví"}
                                              </span>
                                            </button>
                                          )}

                                          {!isDone && order.upstreamStatus !== "REFUNDED" && (
                                            <button
                                              type="button"
                                              disabled={isSubmittingFulfill}
                                              onClick={async () => {
                                                const confirmDone = window.confirm(
                                                  `Xác nhận bạn đã nâng cấp 5TB thành công cho ${parsedAccounts.length} tài khoản (${parsedAccounts.map(a => a.email).join(", ")})?\nBấm OK để kích hoạt giao diện DONE hoành tráng cho khách!`
                                                );
                                                if (!confirmDone) return;
                                                const defaultSecrets = parsedAccounts.map((a, idx) =>
                                                  `TÀI KHOẢN #${idx + 1}: ${a.email} | GÓI: Google One 5TB & Gemini Pro 12 Tháng Chính Chủ (KBH) | TRẠNG THÁI: KÍCH HOẠT THÀNH CÔNG 100% | BẢO MẬT: Quý khách hãy kiểm tra dung lượng tại drive.google.com/settings/storage và đổi lại mật khẩu Gmail ngay để bảo mật.`
                                                );
                                                await handleManualFulfillWithSecret(
                                                  order.id,
                                                  defaultSecrets.join("\n"),
                                                  `Admin nâng cấp chính chủ 5TB thành công (${parsedAccounts.length} tài khoản)`
                                                );
                                              }}
                                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-emerald-600 hover:from-purple-500 hover:to-emerald-500 text-white text-xs font-extrabold transition-all shadow-md shadow-purple-600/30 active:scale-95 cursor-pointer disabled:opacity-50"
                                            >
                                              <Sparkles className="h-4 w-4 text-amber-300 animate-spin" />
                                              <span>✨ HOÀN TẤT NÂNG CẤP (BẤM DONE)</span>
                                            </button>
                                          )}
                                        </div>
                                      </div>

                                      {/* Account List Display */}
                                      <div className="space-y-2">
                                        <div className="hidden sm:grid grid-cols-12 gap-2 text-[11px] font-bold text-slate-400 px-3 uppercase tracking-wider">
                                          <div className="col-span-1 text-center">STT</div>
                                          <div className="col-span-5">Tài khoản Gmail (Khách cung cấp)</div>
                                          <div className="col-span-3">Mật khẩu</div>
                                          <div className="col-span-3">2FA / Mã sao lưu 8 số</div>
                                        </div>

                                        {parsedAccounts.map((acc, index) => {
                                          const passKey = `${order.id}_${index}`;
                                          return (
                                            <div
                                              key={index}
                                              className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs bg-slate-900/90 p-3 rounded-xl border border-slate-800 items-center hover:border-purple-500/30 transition-colors"
                                            >
                                              <div className="sm:col-span-1 text-slate-400 font-mono font-bold sm:text-center flex items-center justify-between sm:justify-center">
                                                <span className="sm:hidden text-slate-500 font-normal">Tài khoản</span>
                                                <span>#{index + 1}</span>
                                              </div>

                                              <div className="sm:col-span-5">
                                                <span className="text-slate-400 block text-[10px] font-medium sm:hidden mb-0.5">Gmail:</span>
                                                <div className="flex items-center gap-2 font-mono font-bold text-white select-all">
                                                  <span className="truncate">{acc.email}</span>
                                                  <button
                                                    type="button"
                                                    onClick={() => handleCopy(acc.email)}
                                                    className="text-slate-400 hover:text-white p-1 rounded bg-slate-800 hover:bg-slate-700 transition-colors shrink-0"
                                                    title="Copy Gmail"
                                                  >
                                                    {copiedKey === acc.email ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                                                  </button>
                                                </div>
                                              </div>

                                              <div className="sm:col-span-3">
                                                <span className="text-slate-400 block text-[10px] font-medium sm:hidden mb-0.5">Mật khẩu:</span>
                                                <div className="flex items-center gap-1.5 font-mono font-bold text-purple-300 select-all">
                                                  <span>{revealedPasswords[passKey] ? acc.pass : "••••••••••••"}</span>
                                                  <button
                                                    type="button"
                                                    onClick={() => toggleRevealPassword(passKey)}
                                                    className="text-slate-400 hover:text-white p-1 rounded bg-slate-800 hover:bg-slate-700 transition-colors shrink-0"
                                                    title={revealedPasswords[passKey] ? "Ẩn pass" : "Hiện pass"}
                                                  >
                                                    {revealedPasswords[passKey] ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                                                  </button>
                                                  <button
                                                    type="button"
                                                    onClick={() => handleCopy(acc.pass)}
                                                    className="text-slate-400 hover:text-white p-1 rounded bg-slate-800 hover:bg-slate-700 transition-colors shrink-0"
                                                    title="Copy Mật khẩu"
                                                  >
                                                    {copiedKey === acc.pass ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                                                  </button>
                                                </div>
                                              </div>

                                              <div className="sm:col-span-3">
                                                <span className="text-slate-400 block text-[10px] font-medium sm:hidden mb-0.5">2FA / Mã sao lưu:</span>
                                                <div className="flex items-center gap-1.5 font-mono font-semibold text-amber-300 select-all">
                                                  <span className="truncate">{acc.twoFa}</span>
                                                  {acc.twoFa !== "N/A" && (
                                                    <button
                                                      type="button"
                                                      onClick={() => handleCopy(acc.twoFa)}
                                                      className="text-slate-400 hover:text-white p-1 rounded bg-slate-800 hover:bg-slate-700 transition-colors shrink-0"
                                                      title="Copy 2FA"
                                                    >
                                                      {copiedKey === acc.twoFa ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                                                    </button>
                                                  )}
                                                </div>
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  );
                                })()}

                                {/* Delivered Items / Keys Section */}
                              <div>
                                <div className="flex items-center justify-between mb-2">
                                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                                    <KeyRound className="h-3.5 w-3.5 text-indigo-400" />
                                    <span>Mã bản quyền / Tài khoản bàn giao ({order.deliveredItems?.length || 0})</span>
                                  </h4>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setManualFulfillOrderId(manualFulfillOrderId === order.id ? null : order.id);
                                      setManualSecretsInput("");
                                      setFulfillMessage(null);
                                    }}
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 px-2 py-0.5 rounded border border-emerald-500/20 transition-all"
                                  >
                                    <PlusCircle className="h-3 w-3" />
                                    <span>+ Cấp thủ công</span>
                                  </button>
                                </div>

                                {fulfillMessage && fulfillMessage.id === order.id && (
                                  <div
                                    className={`mb-3 p-2.5 rounded-lg text-xs font-medium border ${
                                      fulfillMessage.success
                                        ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-300"
                                        : "bg-rose-500/10 border-rose-500/20 text-rose-300"
                                    }`}
                                  >
                                    {fulfillMessage.text}
                                  </div>
                                )}

                                {manualFulfillOrderId === order.id && (
                                  <div className="mb-3 p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-950/20 space-y-2.5">
                                    <div className="flex items-center justify-between">
                                      <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                                        <Send className="h-3.5 w-3.5" />
                                        Bàn giao Key / Tài khoản thủ công cho đơn #{order.orderCode}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => setManualFulfillOrderId(null)}
                                        className="text-slate-400 hover:text-white text-xs"
                                      >
                                        Đóng
                                      </button>
                                    </div>
                                    <textarea
                                      rows={3}
                                      value={manualSecretsInput}
                                      onChange={(e) => setManualSecretsInput(e.target.value)}
                                      placeholder="Dán mã bản quyền hoặc tài khoản:mật khẩu tại đây. Nếu khách mua nhiều mục, dán mỗi mục 1 dòng."
                                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none font-mono"
                                    />
                                    <div className="flex items-center justify-end gap-2">
                                      <button
                                        type="button"
                                        onClick={() => setManualFulfillOrderId(null)}
                                        className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-400 hover:bg-slate-800"
                                      >
                                        Hủy
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isSubmittingFulfill || !manualSecretsInput.trim()}
                                        onClick={() => handleManualFulfill(order.id)}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold disabled:opacity-50 transition-all shadow-md shadow-emerald-600/20"
                                      >
                                        {isSubmittingFulfill ? (
                                          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                                        ) : (
                                          <Send className="h-3.5 w-3.5" />
                                        )}
                                        <span>{isSubmittingFulfill ? "Đang gửi..." : "Xác nhận bàn giao"}</span>
                                      </button>
                                    </div>
                                  </div>
                                )}
                                {order.deliveredItems && order.deliveredItems.length > 0 ? (
                                  <div className="space-y-2">
                                    {order.deliveredItems.map((item, idx) => (
                                      <div
                                        key={item.id || idx}
                                        className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900 px-4 py-2.5"
                                      >
                                        <div className="flex items-center gap-3">
                                          <span className="font-mono text-xs text-indigo-400 font-bold">
                                            #{idx + 1}
                                          </span>
                                          <code className="font-mono text-sm text-emerald-300 select-all">
                                            {item.secretContent}
                                          </code>
                                          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                            {item.status}
                                          </span>
                                        </div>
                                        <button
                                          onClick={() => handleCopy(item.secretContent)}
                                          className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white px-2 py-1 rounded bg-slate-800/80 hover:bg-slate-700 transition-all"
                                        >
                                          {copiedKey === item.secretContent ? (
                                            <>
                                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                                              <span className="text-emerald-400">Đã copy</span>
                                            </>
                                          ) : (
                                            <>
                                              <Copy className="h-3.5 w-3.5" />
                                              <span>Copy</span>
                                            </>
                                          )}
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <div className="text-xs text-slate-500 italic p-3 rounded-lg border border-slate-800/60 bg-slate-900/40">
                                    Chưa có key nào được giao (Đơn chưa thanh toán hoặc đang giữ kho).
                                  </div>
                                )}
                              </div>

                              {/* Payment Transactions Section */}
                              <div>
                                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                                  <CreditCard className="h-3.5 w-3.5 text-indigo-400" />
                                  <span>Giao dịch ngân hàng VietQR ({order.transactions?.length || 0})</span>
                                </h4>
                                {order.transactions && order.transactions.length > 0 ? (
                                  <div className="space-y-2">
                                    {order.transactions.map((tx) => (
                                      <div
                                        key={tx.id}
                                        className="rounded-xl border border-slate-800 bg-slate-900 p-3 text-xs flex flex-wrap items-center justify-between gap-4"
                                      >
                                        <div className="flex items-center gap-3">
                                          <span className="font-semibold text-white">
                                            Mã GD: <strong className="font-mono text-indigo-300">{tx.transactionId}</strong>
                                          </span>
                                          <span className="text-slate-400">Ngân hàng: {tx.bankCode || "VietQR"}</span>
                                          {tx.content && (
                                            <span className="text-slate-400">Nội dung: {tx.content}</span>
                                          )}
                                        </div>
                                        <div className="flex items-center gap-3">
                                          <span className="font-bold text-emerald-400">
                                            +{formatVND(tx.amount)}
                                          </span>
                                          <span className="text-slate-500 text-[11px]">
                                            {formatDate(tx.createdAt)}
                                          </span>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <div className="text-xs text-slate-500 italic p-3 rounded-lg border border-slate-800/60 bg-slate-900/40">
                                    Chưa ghi nhận giao dịch chuyển khoản cho đơn hàng này.
                                  </div>
                                )}
                              </div>

                              {/* Order Link */}
                              <div className="pt-2 flex justify-end">
                                <Link
                                  href={`/order-success/${order.orderCode}${(order as any).accessToken ? `?token=${encodeURIComponent((order as any).accessToken)}` : ""}`}
                                  target="_blank"
                                  className="inline-flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300 hover:underline"
                                >
                                  <span>Xem trang nhận hàng của khách</span>
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </Link>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
