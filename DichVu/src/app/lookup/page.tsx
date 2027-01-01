"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Search,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  QrCode,
  KeyRound,
  Trash2,
  Loader2,
  ShieldCheck,
  ShoppingBag,
  Activity,
} from "lucide-react";
import { formatVND } from "@/lib/product-types";
import { getRecentOrders, clearRecentOrders, type SavedOrder } from "@/lib/order-storage";

interface LookupItem {
  productTitle: string;
  quantity: number;
  price: number;
}

interface LookupOrder {
  orderCode: string;
  customerEmail: string;
  totalAmount: number;
  status: string;
  createdAt: string;
  expiresAt: string;
  upstreamStatus?: string | null;
  accessToken?: string | null;
  items: LookupItem[];
}

export default function OrderLookupPage() {
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [orders, setOrders] = useState<LookupOrder[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [recentOrders, setRecentOrders] = useState<SavedOrder[]>([]);

  useEffect(() => {
    setRecentOrders(getRecentOrders());
  }, []);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = query.trim();
    if (!clean) return;

    setIsLoading(true);
    setErrorMessage(null);
    setHasSearched(true);

    try {
      const res = await fetch(`/api/orders/lookup?q=${encodeURIComponent(clean)}`);
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || "Không thể tra cứu đơn hàng. Vui lòng thử lại.");
      }

      setOrders(data.orders || []);
    } catch (err: any) {
      setErrorMessage(err.message || "Đã xảy ra lỗi khi tìm kiếm đơn hàng.");
      setOrders([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearHistory = () => {
    clearRecentOrders();
    setRecentOrders([]);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PAID":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-md border border-foreground bg-foreground px-2 py-0.5 text-[11px] font-mono font-semibold text-background">
            <CheckCircle2 className="h-3 w-3" />
            Đã thanh toán
          </span>
        );
      case "PENDING":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary px-2 py-0.5 text-[11px] font-mono font-semibold text-foreground">
            <Clock className="h-3 w-3" />
            Chờ VietQR
          </span>
        );
      case "EXPIRED":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2 py-0.5 text-[11px] font-mono font-medium text-muted-foreground">
            <AlertCircle className="h-3 w-3" />
            Đã hết hạn
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary px-2 py-0.5 text-[11px] font-mono text-muted-foreground">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 text-foreground">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-muted-foreground mb-2">
          KHO DEE // ORDER LOOKUP
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
          Tra cứu đơn hàng
        </h1>
        <p className="mt-2 text-sm text-muted-foreground max-w-lg mx-auto">
          Nhập <strong className="text-foreground font-semibold">email</strong> hoặc{" "}
          <strong className="text-foreground font-semibold">mã đơn hàng (ORD...)</strong> để kiểm tra trạng thái và lấy lại thông tin bàn giao.
        </p>
      </div>

      {/* Search Input Box */}
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 surface-specular mb-10">
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <input
              type="text"
              required
              placeholder="Nhập email mua hàng hoặc mã đơn (ví dụ: ORD123456)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full min-h-[48px] rounded-xl border border-input bg-background py-3 pl-11 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-foreground focus:outline-none transition-colors"
            />
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          </div>

          <button
            type="submit"
            disabled={isLoading || !query.trim()}
            className="min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-foreground text-background hover:opacity-85 px-6 py-3 text-sm font-semibold disabled:opacity-40 transition-opacity cursor-pointer"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Đang tìm...</span>
              </>
            ) : (
              <>
                <Search className="h-4 w-4" />
                <span>Tra cứu</span>
              </>
            )}
          </button>
        </form>

        {errorMessage && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}
      </div>

      {/* Search Results Section */}
      {hasSearched && (
        <div className="mb-12">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-muted-foreground" />
              <span>Kết quả tra cứu ({orders.length})</span>
            </h2>
          </div>

          {orders.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
              <AlertCircle className="mx-auto h-8 w-8 text-muted-foreground mb-3" />
              <h3 className="text-sm font-semibold text-foreground">
                Không tìm thấy đơn hàng nào
              </h3>
              <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto">
                Vui lòng kiểm tra lại chính xác email bạn đã nhập khi thanh toán hoặc mã đơn hàng (ORDxxxxxx).
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((order) => {
                const isPaid = order.status === "PAID";
                const isPending = order.status === "PENDING";
                const isBuffOrder = order.items.some((i) => {
                  const t = i.productTitle.toLowerCase();
                  return (
                    t.includes("follow") ||
                    t.includes("like") ||
                    t.includes("view") ||
                    t.includes("buff") ||
                    t.includes("sub") ||
                    t.includes("mạng xã hội") ||
                    t.includes("facebook") ||
                    t.includes("tiktok") ||
                    t.includes("instagram")
                  );
                });
                const tokenQuery = order.accessToken ? `?token=${encodeURIComponent(order.accessToken)}` : "";
                const targetUrl = isPaid
                  ? `/order-success/${order.orderCode}${tokenQuery}`
                  : `/checkout/${order.orderCode}${tokenQuery}`;

                return (
                  <div
                    key={order.orderCode}
                    className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-xl border border-border bg-card p-5 transition-colors hover:border-foreground/35"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-sm font-bold text-foreground tracking-wide">
                          {order.orderCode}
                        </span>
                        {getStatusBadge(order.status)}
                      </div>

                      <div className="text-xs text-foreground/90">
                        {order.items.map((i) => i.productTitle).join(", ")}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground font-mono">
                        <span>
                          {new Date(order.createdAt).toLocaleString("vi-VN", {
                            dateStyle: "short",
                            timeStyle: "short",
                          })}
                        </span>
                        <span>/</span>
                        <span>{order.customerEmail}</span>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto gap-3 pt-3 sm:pt-0 border-t sm:border-t-0 border-border">
                      <div className="text-base font-bold font-mono text-foreground tracking-tight tabular-nums">
                        {formatVND(order.totalAmount)}
                      </div>

                      <Link
                        href={targetUrl}
                        className={`min-h-[40px] flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-opacity ${
                          isPaid || isPending
                            ? "bg-foreground text-background hover:opacity-85"
                            : "border border-border bg-secondary text-foreground hover:bg-secondary/80"
                        }`}
                      >
                        {isPaid ? (
                          isBuffOrder ? (
                            <>
                              <Activity className="h-3.5 w-3.5" />
                              <span>Xem tiến trình</span>
                            </>
                          ) : (
                            <>
                              <KeyRound className="h-3.5 w-3.5" />
                              <span>Lấy Key / Xem hàng</span>
                            </>
                          )
                        ) : isPending ? (
                          <>
                            <QrCode className="h-3.5 w-3.5" />
                            <span>Thanh toán VietQR</span>
                          </>
                        ) : (
                          <>
                            <span>Xem chi tiết</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </>
                        )}
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Recent Orders on This Device */}
      {recentOrders.length > 0 && (
        <div className="mt-10 pt-8 border-t border-border">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-bold text-foreground flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <span>Đơn hàng gần đây trên thiết bị này</span>
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Tự động ghi nhớ cục bộ trên trình duyệt của bạn
              </p>
            </div>

            <button
              type="button"
              onClick={handleClearHistory}
              className="flex items-center gap-1 rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground hover:text-destructive hover:border-destructive/40 transition-colors cursor-pointer"
              title="Xóa lịch sử trên máy này"
            >
              <Trash2 className="h-3 w-3" />
              <span>Xóa</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {recentOrders.map((ro) => (
              <Link
                key={ro.orderCode}
                href={(() => {
                  const tq = (ro as any).accessToken ? `?token=${encodeURIComponent((ro as any).accessToken)}` : "";
                  return ro.status === "PAID"
                    ? `/order-success/${ro.orderCode}${tq}`
                    : `/checkout/${ro.orderCode}${tq}`;
                })()}
                className="group flex flex-col justify-between rounded-xl border border-border bg-card p-4 transition-colors hover:border-foreground/40"
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono text-xs font-bold text-foreground">
                      {ro.orderCode}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded border border-border bg-secondary text-muted-foreground">
                      {ro.status === "PAID" ? "Đã giao" : "Chờ thanh toán"}
                    </span>
                  </div>

                  <p className="text-xs font-medium text-foreground/90 line-clamp-1">
                    {ro.itemsSummary}
                  </p>
                </div>

                <div className="mt-3 pt-2.5 border-t border-border flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-foreground tabular-nums">
                    {formatVND(ro.totalAmount)}
                  </span>
                  <span className="text-muted-foreground group-hover:text-foreground group-hover:translate-x-0.5 transition-all flex items-center gap-1 font-medium">
                    Xem ngay <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Guarantees Swiss Strip */}
      <div className="mt-12 rounded-xl border border-border bg-card grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border text-xs text-muted-foreground">
        <div className="p-4 flex items-center gap-3">
          <ShieldCheck className="h-4 w-4 text-foreground shrink-0" />
          <span>Bảo mật 100% dữ liệu đơn hàng &amp; khóa cá nhân</span>
        </div>
        <div className="p-4 flex items-center gap-3">
          <Clock className="h-4 w-4 text-foreground shrink-0" />
          <span>Lưu trữ lịch sử, xem lại key bất cứ lúc nào</span>
        </div>
        <div className="p-4 flex items-center gap-3">
          <CheckCircle2 className="h-4 w-4 text-foreground shrink-0" />
          <span>Hỗ trợ kỹ thuật trực tuyến 24/7 qua Telegram</span>
        </div>
      </div>
    </div>
  );
}
