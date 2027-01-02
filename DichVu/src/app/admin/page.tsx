import Link from "next/link";
import { getAdminOverviewStats } from "@/services/admin.service";
import {
  DollarSign,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowUpRight,
  KeyRound,
  Scale,
  Wallet,
  ShoppingCart,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const stats = await getAdminOverviewStats();

  const formatVND = (amount: number) =>
    new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
    }).format(amount);

  const formatDate = (date: Date | string) =>
    new Date(date).toLocaleString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });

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
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2.5 py-0.5 text-xs font-semibold text-rose-400 border border-rose-500/20">
            {status}
          </span>
        );
    }
  };

  const totalActionItems =
    stats.actionOrdersCount +
    stats.pendingReconciliationCount +
    stats.pendingWithdrawalsCount +
    stats.lowStockProductsCount;

  const actionCards = [
    {
      label: "Đơn cần giao / lỗi",
      count: stats.actionOrdersCount,
      hint: "Giao tay, lỗi NCC hoặc yêu cầu hoàn tiền",
      href: "/admin/orders?tab=action",
      icon: ShoppingCart,
      tone: "rose" as const,
    },
    {
      label: "Lệch tiền VietQR",
      count: stats.pendingReconciliationCount,
      hint: "Chuyển thiếu, dư hoặc chưa khớp mã đơn",
      href: "/admin/orders?tab=reconciliation",
      icon: Scale,
      tone: "amber" as const,
    },
    {
      label: "Lệnh rút CTV chờ duyệt",
      count: stats.pendingWithdrawalsCount,
      hint: "Chuyển khoản hoa hồng cho CTV",
      href: "/admin/users?tab=affiliates",
      icon: Wallet,
      tone: "amber" as const,
    },
    {
      label: "Tồn kho sắp hết (≤ 5)",
      count: stats.lowStockProductsCount,
      hint: "Bổ sung key để không gián đoạn giao hàng",
      href: "/admin/products?filter=low_stock",
      icon: AlertTriangle,
      tone: "amber" as const,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header and Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Tổng quan quản trị</h1>
          <p className="text-sm text-slate-400 mt-1">
            Mở vào thấy ngay việc cần xử lý và tình hình doanh thu của cửa hàng.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/orders?tab=action"
            className="min-h-[44px] flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-500 transition-all"
          >
            <ShoppingCart className="h-4 w-4" />
            <span>Xử lý đơn hàng</span>
          </Link>
          <Link
            href="/admin/products?tab=inventory"
            className="min-h-[44px] flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700 hover:text-white transition-all"
          >
            <KeyRound className="h-4 w-4" />
            <span>Nhập kho key</span>
          </Link>
        </div>
      </div>

      {/* Action Inbox */}
      <section aria-label="Việc cần xử lý ngay" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">
            Cần xử lý ngay
          </h2>
          {totalActionItems > 0 && (
            <span className="text-xs font-semibold text-rose-300 bg-rose-500/10 border border-rose-500/25 px-2.5 py-0.5 rounded-full">
              {totalActionItems} mục đang chờ
            </span>
          )}
        </div>

        {totalActionItems === 0 ? (
          <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3.5 text-sm text-emerald-300">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
            <span>
              Mọi thứ đều ổn định — hiện không có đơn lỗi, lệnh rút CTV hay giao dịch lệch cần xử lý.
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {actionCards.map((card) => {
              const Icon = card.icon;
              const isActive = card.count > 0;
              const activeBorder =
                card.tone === "rose"
                  ? "border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/15"
                  : "border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/15";
              const countColor =
                card.tone === "rose" ? "text-rose-300" : "text-amber-300";

              return (
                <Link
                  key={card.label}
                  href={card.href}
                  className={`group rounded-2xl border p-4 transition-all ${
                    isActive
                      ? activeBorder
                      : "border-slate-800 bg-slate-900/40 hover:bg-slate-900/70 opacity-70"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-300">{card.label}</span>
                    <Icon className={`h-4 w-4 ${isActive ? countColor : "text-slate-500"}`} />
                  </div>
                  <div className="mt-2.5 flex items-baseline justify-between gap-2">
                    <span
                      className={`text-2xl font-extrabold tabular-nums ${
                        isActive ? countColor : "text-slate-500"
                      }`}
                    >
                      {card.count}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-300 group-hover:text-white inline-flex items-center gap-0.5">
                      Mở <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">{card.hint}</p>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-400">Tổng doanh thu</span>
            <div className="h-10 w-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
              <DollarSign className="h-5 w-5 text-emerald-400" />
            </div>
          </div>
          <div className="mt-4">
            <h3 className="text-2xl font-extrabold text-white">
              {formatVND(stats.totalRevenue)}
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Hôm nay:{" "}
              <span className="text-emerald-400 font-semibold">
                +{formatVND(stats.todayRevenue)}
              </span>
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-400">Đơn thành công</span>
            <div className="h-10 w-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
              <CheckCircle2 className="h-5 w-5 text-indigo-400" />
            </div>
          </div>
          <div className="mt-4">
            <h3 className="text-2xl font-extrabold text-white">
              {stats.paidOrders}{" "}
              <span className="text-sm font-normal text-slate-400">/ {stats.totalOrders} đơn</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Tỷ lệ thanh toán:{" "}
              <span className="text-indigo-400 font-medium">
                {stats.totalOrders > 0
                  ? Math.round((stats.paidOrders / stats.totalOrders) * 100)
                  : 0}
                %
              </span>
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-400">Chờ thanh toán</span>
            <div className="h-10 w-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
              <Clock className="h-5 w-5 text-amber-400" />
            </div>
          </div>
          <div className="mt-4">
            <h3 className="text-2xl font-extrabold text-amber-400">
              {stats.pendingOrders}
            </h3>
            <p className="text-xs text-slate-400 mt-1">Đang giữ kho (tự hoàn sau 15 phút)</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-400">Tồn kho cảnh báo</span>
            <div className="h-10 w-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center">
              <AlertTriangle className="h-5 w-5 text-rose-400" />
            </div>
          </div>
          <div className="mt-4">
            <h3 className="text-2xl font-extrabold text-rose-400">
              {stats.lowStockProductsCount}
            </h3>
            <p className="text-xs text-slate-400 mt-1">Sản phẩm có tồn kho &le; 5 key</p>
          </div>
        </div>
      </div>

      {/* 7-Day Revenue Trend Chart */}
      {stats.dailyTrends && stats.dailyTrends.length > 0 && (() => {
        const trends = stats.dailyTrends;
        const maxRevenue = Math.max(...trends.map((t) => t.revenue), 1);
        const total7Days = trends.reduce((sum, t) => sum + t.revenue, 0);

        return (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 sm:p-6 backdrop-blur-md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
              <div>
                <h2 className="text-base font-bold text-white flex flex-wrap items-center gap-2">
                  <span>Xu hướng doanh thu 7 ngày</span>
                  <span className="text-xs font-mono font-normal text-slate-400">
                    (Tổng: <strong className="text-emerald-400">{formatVND(total7Days)}</strong>)
                  </span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Cập nhật từ các giao dịch thanh toán thành công
                </p>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end h-44 pt-4 pb-2 border-b border-slate-800/80">
              {trends.map((item, idx) => {
                const heightPercent = Math.max(8, Math.round((item.revenue / maxRevenue) * 100));
                const isPeak = item.revenue === maxRevenue && item.revenue > 0;

                return (
                  <div key={idx} className="flex flex-col items-center h-full justify-end group">
                    <div className="text-[10px] sm:text-xs font-mono font-semibold text-slate-400 mb-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {item.orderCount} đơn
                    </div>
                    <div className="w-full max-w-[48px] bg-slate-800/60 rounded-xl overflow-hidden flex flex-col justify-end p-1 relative h-32 group-hover:bg-slate-800 transition-colors">
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className={`w-full rounded-lg transition-all duration-500 relative ${
                          isPeak
                            ? "bg-gradient-to-t from-emerald-600 to-emerald-400 shadow-lg shadow-emerald-500/20"
                            : item.revenue > 0
                            ? "bg-gradient-to-t from-indigo-600 to-indigo-400"
                            : "bg-slate-700/30"
                        }`}
                      >
                        {item.revenue > 0 && (
                          <div className="absolute -top-7 left-1/2 -translate-x-1/2 bg-slate-950 px-1.5 py-0.5 rounded border border-slate-800 text-[9px] font-mono font-bold text-slate-200 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                            {formatVND(item.revenue)}
                          </div>
                        )}
                      </div>
                    </div>
                    <span className="text-[10px] sm:text-xs font-mono text-slate-400 mt-2 font-medium">
                      {item.date.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Recent Orders Table */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/40 backdrop-blur-md overflow-hidden">
        <div className="p-5 border-b border-slate-800/80 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">Đơn hàng mới nhất</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Bấm vào mã đơn để mở thẳng chi tiết xử lý
            </p>
          </div>
          <Link
            href="/admin/orders"
            className="flex items-center gap-1 text-xs font-semibold text-indigo-400 hover:text-indigo-300 transition-colors"
          >
            <span>Xem tất cả</span>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-5 py-3 font-semibold">Mã đơn</th>
                <th className="px-5 py-3 font-semibold">Khách hàng</th>
                <th className="px-5 py-3 font-semibold">Sản phẩm</th>
                <th className="px-5 py-3 font-semibold">Số tiền</th>
                <th className="px-5 py-3 font-semibold">Trạng thái</th>
                <th className="px-5 py-3 font-semibold">Thời gian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {stats.recentOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-sm text-slate-500">
                    Chưa có đơn hàng nào được tạo.
                  </td>
                </tr>
              ) : (
                stats.recentOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-5 py-4 font-mono font-bold text-xs">
                      <Link
                        href={`/admin/orders?q=${encodeURIComponent(order.orderCode)}`}
                        className="text-indigo-300 hover:text-indigo-200 hover:underline"
                      >
                        {order.orderCode}
                      </Link>
                    </td>
                    <td className="px-5 py-4 text-slate-300">
                      {order.customerEmail || "Khách vãng lai"}
                    </td>
                    <td className="px-5 py-4 text-slate-300">
                      {order.orderItems?.length > 0
                        ? order.orderItems
                            .map((i) => `${i.product?.title || "Sản phẩm"} (x${i.quantity})`)
                            .join(", ")
                        : "N/A"}
                    </td>
                    <td className="px-5 py-4 font-semibold text-white">
                      {formatVND(order.totalAmount)}
                    </td>
                    <td className="px-5 py-4">{getStatusBadge(order.status)}</td>
                    <td className="px-5 py-4 text-xs text-slate-400">
                      {formatDate(order.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
