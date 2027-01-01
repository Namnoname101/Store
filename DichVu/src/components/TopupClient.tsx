"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Wallet,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  CreditCard,
  QrCode,
  Clock,
} from "lucide-react";

const PRESET_AMOUNTS = [50000, 100000, 200000, 500000, 1000000, 2000000];

export default function TopupClient() {
  const [selectedAmount, setSelectedAmount] = useState<number>(100000);
  const [customAmount, setCustomAmount] = useState<string>("100000");
  const [user, setUser] = useState<{ id: string; username: string; balance: number } | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        if (data?.authenticated && data?.user) {
          setUser(data.user);
        } else {
          setUser(null);
        }
      })
      .catch(() => setUser(null))
      .finally(() => setLoadingUser(false));
  }, []);

  const handleSelectPreset = (amount: number) => {
    setSelectedAmount(amount);
    setCustomAmount(amount.toString());
    setError(null);
  };

  const handleCustomChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value.replace(/\D/g, "");
    setCustomAmount(rawVal);
    const parsed = parseInt(rawVal, 10);
    if (!isNaN(parsed)) {
      setSelectedAmount(parsed);
    } else {
      setSelectedAmount(0);
    }
    setError(null);
  };

  const handleCreateDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const amount = selectedAmount;
    if (amount > 50000000) {
      setError("Số tiền nạp tối đa mỗi giao dịch là 50.000.000đ");
      return;
    }
    if (!amount || isNaN(amount) || amount < 20000) {
      setError("Số tiền nạp tối thiểu là 20.000đ");
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch("/api/wallet/deposit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.message || "Không thể tạo lệnh nạp tiền");
        setSubmitting(false);
        return;
      }

      router.push(`/topup/${data.deposit.depositCode}`);
    } catch {
      setError("Không thể kết nối đến máy chủ. Vui lòng thử lại.");
      setSubmitting(false);
    }
  };

  const bonusRate = selectedAmount >= 500000 ? 0.05 : selectedAmount >= 100000 ? 0.03 : 0;
  const bonusAmount = Math.round(selectedAmount * bonusRate);

  if (loadingUser) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-foreground border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-14 text-foreground">
        <div className="rounded-2xl border border-border bg-card p-8 sm:p-10 surface-specular text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-secondary text-foreground mb-5 border border-border">
            <Wallet className="h-6 w-6" />
          </div>

          <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-muted-foreground mb-2">
            VÍ TỰ ĐỘNG KHO DEE // BONUS +5%
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
            Nạp tiền vào tài khoản
          </h1>
          <p className="mt-2.5 text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
            Hệ thống nạp tiền tự động qua VietQR 24/7, cộng số dư ví Kho DEE tức thì trong 3–5 giây để thanh toán 1 chạm.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/login?callbackUrl=/topup"
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-foreground text-background hover:opacity-85 px-6 py-3 text-sm font-semibold transition-opacity active:scale-95"
            >
              <span>Đăng nhập để nạp tiền</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/register?callbackUrl=/topup"
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-transparent hover:bg-secondary px-6 py-3 text-sm font-semibold text-foreground transition-colors"
            >
              <span>Đăng ký tài khoản</span>
            </Link>
          </div>

          <div className="mt-8 pt-6 border-t border-border text-xs text-muted-foreground">
            <p>
              <strong>Lưu ý:</strong> Bạn không bắt buộc phải tạo ví để mua hàng — có thể chọn sản phẩm và thanh toán trực tiếp qua VietQR tại trang chủ.
            </p>
            <Link
              href="/#catalog"
              className="min-h-[44px] inline-flex items-center mt-2 text-foreground font-semibold hover:underline"
            >
              Xem danh mục sản phẩm &amp; mua ngay →
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 text-foreground">
      {/* Monochrome Balance Header */}
      <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 surface-specular mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground mb-1.5">
              <span>VÍ THÀNH VIÊN KHO DEE</span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-foreground">
              Xin chào, {user?.username}
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              Nạp qua VietQR tự động cộng số dư trong 3–5 giây. Từ 100k tặng +3%, từ 500k tặng +5%.
            </p>
          </div>

          <div className="flex items-center gap-3 bg-background border border-border rounded-xl px-4 py-3 shrink-0">
            <div className="h-9 w-9 rounded-lg bg-secondary border border-border flex items-center justify-center text-foreground shrink-0">
              <Wallet className="h-4 w-4" />
            </div>
            <div>
              <div className="text-[10.5px] font-mono text-muted-foreground uppercase">Số dư khả dụng</div>
              <div className="text-lg sm:text-xl font-bold text-foreground font-mono tabular-nums">
                {user?.balance.toLocaleString("vi-VN")}đ
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Topup Form Card */}
      <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 surface-specular">
        <div className="flex items-center gap-3 mb-6 pb-4 border-b border-border">
          <div className="h-9 w-9 rounded-lg bg-secondary border border-border flex items-center justify-center text-foreground">
            <CreditCard className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
              Nạp tiền vào ví qua VietQR
            </h2>
            <p className="text-xs text-muted-foreground">
              Chuyển khoản 24/7 từ mọi ngân hàng hoặc ví điện tử
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-6 flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-sm text-destructive">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleCreateDeposit} className="space-y-6">
          {/* Preset Buttons */}
          <div>
            <label className="block text-[11px] font-mono font-semibold uppercase tracking-[0.12em] text-muted-foreground mb-3">
              Chọn nhanh mệnh giá nạp
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {PRESET_AMOUNTS.map((amt) => {
                const isSelected = selectedAmount === amt;
                const tierTag = amt >= 500000 ? "+5%" : amt >= 100000 ? "+3%" : null;
                return (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => handleSelectPreset(amt)}
                    className={`min-h-[44px] flex items-center justify-center gap-1.5 py-3 px-4 rounded-xl border text-sm font-mono font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? "border-foreground bg-foreground text-background font-bold"
                        : "border-border bg-background text-foreground hover:bg-secondary"
                    }`}
                  >
                    <span>{amt.toLocaleString("vi-VN")}đ</span>
                    {tierTag && (
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded ${
                          isSelected
                            ? "bg-background/15 text-background"
                            : "bg-secondary text-muted-foreground"
                        }`}
                      >
                        {tierTag}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Amount Input */}
          <div>
            <label className="block text-[11px] font-mono font-semibold uppercase tracking-[0.12em] text-muted-foreground mb-2">
              Hoặc nhập số tiền khác (Tối thiểu 20.000đ)
            </label>
            <div className="relative">
              <input
                type="text"
                value={customAmount ? parseInt(customAmount, 10).toLocaleString("vi-VN") : ""}
                onChange={handleCustomChange}
                placeholder="Ví dụ: 150.000"
                className="w-full min-h-[44px] rounded-xl border border-input bg-background py-3 pl-4 pr-14 text-base font-mono font-bold text-foreground placeholder:text-muted-foreground focus:border-foreground focus:outline-none transition-colors"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-mono font-semibold text-muted-foreground">
                VND
              </span>
            </div>
          </div>

          {/* Value Summary Box */}
          <div className="rounded-xl border border-border bg-background p-4 space-y-2 text-xs text-foreground">
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Số tiền chuyển khoản</span>
              <span className="font-mono font-semibold tabular-nums">
                {selectedAmount ? selectedAmount.toLocaleString("vi-VN") + "đ" : "0đ"}
              </span>
            </div>
            {bonusAmount > 0 && (
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">
                  Thưởng nạp ví tự động (+{Math.round(bonusRate * 100)}%)
                </span>
                <span className="font-mono font-bold text-foreground tabular-nums">
                  +{bonusAmount.toLocaleString("vi-VN")}đ
                </span>
              </div>
            )}
            <div className="flex justify-between items-center pt-2 border-t border-border">
              <span className="font-semibold text-foreground">Tổng thực nhận vào ví</span>
              <span className="text-base font-bold text-foreground font-mono tabular-nums">
                {(selectedAmount + bonusAmount).toLocaleString("vi-VN")}đ
              </span>
            </div>
            <div className="flex justify-between items-center text-muted-foreground pt-1">
              <span>Thời gian xử lý · Phí giao dịch</span>
              <span className="font-mono text-foreground">3–5 giây · 0đ</span>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={submitting || selectedAmount < 20000}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-foreground text-background hover:opacity-85 py-3.5 text-sm font-bold disabled:opacity-40 transition-opacity cursor-pointer active:scale-[0.99]"
          >
            {submitting ? (
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-background border-t-transparent" />
            ) : (
              <>
                <QrCode className="h-4 w-4" />
                <span>Tạo mã VietQR nạp tiền</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        {/* Guarantees */}
        <div className="mt-6 pt-5 border-t border-border grid grid-cols-2 gap-4 text-xs text-muted-foreground text-center">
          <div className="flex items-center justify-center gap-1.5">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Đối soát tự động 24/7</span>
          </div>
          <div className="flex items-center justify-center gap-1.5">
            <Clock className="h-4 w-4 shrink-0" />
            <span>Cộng tiền tức thì</span>
          </div>
        </div>
      </div>
    </div>
  );
}
