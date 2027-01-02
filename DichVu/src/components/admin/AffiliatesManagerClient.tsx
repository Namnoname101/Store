"use client";

import { useState, useEffect } from "react";
import { Sparkles, QrCode, X } from "lucide-react";

interface AffiliatesManagerClientProps {
  embedded?: boolean;
}

export default function AffiliatesManagerClient({
  embedded = false,
}: AffiliatesManagerClientProps) {
  const [data, setData] = useState<{ affiliates: any[]; withdrawals: any[] } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"withdrawals" | "affiliates">("withdrawals");
  const [selectedWithdrawal, setSelectedWithdrawal] = useState<any>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [qrModalWithdrawal, setQrModalWithdrawal] = useState<any>(null);

  const fetchAffiliates = async () => {
    try {
      const res = await fetch("/api/admin/affiliates");
      const json = await res.json();
      if (json.success) {
        setData({ affiliates: json.affiliates, withdrawals: json.withdrawals });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAffiliates();
  }, []);

  const handleResolve = async (id: string, action: "APPROVE" | "REJECT") => {
    if (
      action === "APPROVE" &&
      !confirm("Xác nhận đã chuyển khoản và DUYỆT yêu cầu rút tiền này?")
    ) {
      return;
    }
    setIsProcessing(true);
    setActionMessage(null);
    try {
      const res = await fetch(`/api/admin/affiliates/withdrawals/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          adminNote: action === "REJECT" ? rejectReason : "Đã duyệt và chuyển khoản",
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Lỗi xử lý");
      }

      setActionMessage(json.message);
      setSelectedWithdrawal(null);
      setRejectReason("");
      fetchAffiliates();
    } catch (err: any) {
      alert(err?.message || "Lỗi xử lý");
    } finally {
      setIsProcessing(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-20 flex justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-emerald-500 border-t-transparent" />
      </div>
    );
  }

  const pendingWithdrawals = data?.withdrawals.filter((w) => w.status === "PENDING") || [];
  const totalCommissionPaid =
    data?.affiliates.reduce((sum, a) => sum + (a.totalCommission || 0), 0) || 0;

  return (
    <div className="space-y-6">
      {!embedded && (
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-emerald-400" />
            <span>Quản lý Cộng tác viên (CTV)</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Duyệt yêu cầu rút tiền hoa hồng và quản lý mạng lưới affiliate.
          </p>
        </div>
      )}

      {/* 3 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-1">
          <span className="text-xs font-semibold text-slate-400">Yêu cầu rút chờ duyệt</span>
          <div className="text-2xl font-extrabold text-amber-400">
            {pendingWithdrawals.length} lệnh
          </div>
          <p className="text-[11px] text-slate-500">Cần chuyển khoản và duyệt</p>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-1">
          <span className="text-xs font-semibold text-slate-400">Tổng số CTV hoạt động</span>
          <div className="text-2xl font-extrabold text-white">
            {data?.affiliates.length || 0} thành viên
          </div>
          <p className="text-[11px] text-slate-500">Đã kích hoạt mã giới thiệu</p>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-1">
          <span className="text-xs font-semibold text-slate-400">Tổng hoa hồng đã chi</span>
          <div className="text-2xl font-extrabold text-emerald-400">
            {totalCommissionPaid.toLocaleString("vi-VN")}đ
          </div>
          <p className="text-[11px] text-slate-500">Tích lũy từ tất cả đơn hàng</p>
        </div>
      </div>

      {actionMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs font-medium flex items-center justify-between">
          <span>{actionMessage}</span>
          <button
            type="button"
            onClick={() => setActionMessage(null)}
            className="text-emerald-400 hover:underline"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("withdrawals")}
          className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === "withdrawals"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-400 border border-slate-800 bg-slate-900/60 hover:bg-slate-800 hover:text-white"
          }`}
        >
          Yêu cầu rút tiền ({data?.withdrawals.length || 0})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("affiliates")}
          className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === "affiliates"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-400 border border-slate-800 bg-slate-900/60 hover:bg-slate-800 hover:text-white"
          }`}
        >
          Danh sách CTV ({data?.affiliates.length || 0})
        </button>
      </div>

      {/* Tab 1: Withdrawals */}
      {activeTab === "withdrawals" && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Mã lệnh</th>
                  <th className="py-3 px-4">CTV</th>
                  <th className="py-3 px-4">Số tiền rút</th>
                  <th className="py-3 px-4">Tài khoản nhận</th>
                  <th className="py-3 px-4">Thời gian</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-slate-300">
                {data?.withdrawals.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500">
                      Chưa có yêu cầu rút tiền nào.
                    </td>
                  </tr>
                ) : (
                  data?.withdrawals.map((w: any) => (
                    <tr key={w.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-indigo-300">
                        {w.withdrawalCode}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-white">
                          {w.user.username || w.user.email}
                        </div>
                        <div className="text-[11px] text-emerald-400 font-mono">
                          {w.user.affiliateCode || "Chưa có mã"}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-sm text-white">
                        {w.amount.toLocaleString("vi-VN")}đ
                      </td>
                      <td className="py-3.5 px-4 space-y-0.5">
                        <div className="font-semibold text-slate-200">
                          {w.bankName} - {w.accountNumber}
                        </div>
                        <div className="text-[11px] text-slate-400 uppercase">
                          {w.accountName}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-400 text-[11px]">
                        {new Date(w.createdAt).toLocaleString("vi-VN")}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            w.status === "APPROVED"
                              ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/25"
                              : w.status === "REJECTED"
                              ? "bg-rose-500/10 text-rose-300 border-rose-500/25"
                              : "bg-amber-500/10 text-amber-300 border-amber-500/25"
                          }`}
                        >
                          {w.status === "APPROVED"
                            ? "Đã duyệt"
                            : w.status === "REJECTED"
                            ? "Từ chối"
                            : "Chờ duyệt"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                        {w.status === "PENDING" ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setQrModalWithdrawal(w)}
                              className="min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-500/15 border border-blue-500/30 text-blue-300 hover:bg-blue-500/25 transition-colors inline-flex items-center gap-1"
                              title="Tạo VietQR chuyển khoản nhanh"
                            >
                              <QrCode className="w-3.5 h-3.5" />
                              <span>VietQR</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleResolve(w.id, "APPROVE")}
                              disabled={isProcessing}
                              className="min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
                            >
                              Duyệt
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedWithdrawal(w)}
                              disabled={isProcessing}
                              className="min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-500/15 border border-rose-500/30 text-rose-300 hover:bg-rose-500/25 transition-colors"
                            >
                              Từ chối
                            </button>
                          </>
                        ) : (
                          <span className="text-[11px] text-slate-500 italic">
                            {w.adminNote || "Đã xử lý"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Affiliates List */}
      {activeTab === "affiliates" && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Tài khoản</th>
                  <th className="py-3 px-4">Mã CTV</th>
                  <th className="py-3 px-4">Cấp bậc</th>
                  <th className="py-3 px-4">Số dư ví</th>
                  <th className="py-3 px-4">Tổng hoa hồng</th>
                  <th className="py-3 px-4">Đơn thành công</th>
                  <th className="py-3 px-4">Thông tin rút tiền</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-slate-300">
                {data?.affiliates.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500">
                      Chưa có CTV nào đăng ký.
                    </td>
                  </tr>
                ) : (
                  data?.affiliates.map((a: any) => (
                    <tr key={a.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-white">
                          {a.name || a.username || "Chưa đặt tên"}
                        </div>
                        <div className="text-[11px] text-slate-400">{a.email}</div>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-emerald-400">
                        {a.affiliateCode || "—"}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-200 border border-slate-700">
                          {a.affiliateTier}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-white">
                        {a.balance.toLocaleString("vi-VN")}đ
                      </td>
                      <td className="py-3.5 px-4 font-bold text-emerald-400">
                        {a.totalCommission.toLocaleString("vi-VN")}đ
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-white">
                        {a.totalAffOrders} đơn
                      </td>
                      <td className="py-3.5 px-4 text-[11px] text-slate-400">
                        {a.bankName && a.bankAccountNumber ? (
                          <div>
                            <span className="font-medium text-slate-200">{a.bankName}:</span>{" "}
                            {a.bankAccountNumber}
                            {a.bankAccountName && (
                              <div className="uppercase text-[10px] text-slate-500">
                                {a.bankAccountName}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="italic text-slate-500">Chưa cập nhật</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {selectedWithdrawal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-sm p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl space-y-4">
            <h3 className="text-sm font-bold text-white">
              Từ chối yêu cầu rút {selectedWithdrawal.withdrawalCode}?
            </h3>
            <p className="text-xs text-slate-400">
              Số tiền{" "}
              <span className="font-bold text-white">
                {selectedWithdrawal.amount.toLocaleString("vi-VN")}đ
              </span>{" "}
              sẽ được hoàn lại vào số dư ví của CTV.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Lý do từ chối (hiển thị cho CTV)
              </label>
              <input
                type="text"
                placeholder="Sai số tài khoản, tên không khớp..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs outline-none text-white focus:border-indigo-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedWithdrawal(null)}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => handleResolve(selectedWithdrawal.id, "REJECT")}
                className="min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white"
              >
                Xác nhận từ chối
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick VietQR Transfer Modal */}
      {qrModalWithdrawal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-sm p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl space-y-4 text-center">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-blue-400" />
                <span>Quét VietQR chuyển tiền CTV</span>
              </h3>
              <button
                type="button"
                onClick={() => setQrModalWithdrawal(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1 text-xs text-slate-400">
              <div>
                Người nhận:{" "}
                <span className="font-bold text-white">{qrModalWithdrawal.accountName}</span>
              </div>
              <div>
                Ngân hàng: <span className="font-bold text-slate-200">{qrModalWithdrawal.bankName}</span>{" "}
                - STK:{" "}
                <span className="font-mono font-bold text-emerald-400">
                  {qrModalWithdrawal.accountNumber}
                </span>
              </div>
              <div className="text-base font-extrabold text-emerald-400 pt-1">
                {qrModalWithdrawal.amount.toLocaleString("vi-VN")}đ
              </div>
            </div>

            <div className="p-3 bg-white rounded-xl inline-block border border-slate-700 shadow-xs">
              <img
                src={`https://img.vietqr.io/image/${encodeURIComponent(qrModalWithdrawal.bankName)}-${encodeURIComponent(qrModalWithdrawal.accountNumber)}-compact.png?amount=${qrModalWithdrawal.amount}&addInfo=${encodeURIComponent(`HOA HONG ${qrModalWithdrawal.withdrawalCode}`)}&accountName=${encodeURIComponent(qrModalWithdrawal.accountName)}`}
                alt="VietQR Payout"
                className="w-48 h-48 mx-auto object-contain"
              />
            </div>

            <p className="text-[11px] text-slate-400">
              Mở app ngân hàng quét mã QR trên để chuyển tiền, sau đó bấm duyệt bên dưới.
            </p>

            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setQrModalWithdrawal(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 border border-slate-700 hover:bg-slate-800"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = qrModalWithdrawal.id;
                  setQrModalWithdrawal(null);
                  handleResolve(id, "APPROVE");
                }}
                className="min-h-[44px] px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
              >
                Xác nhận đã chuyển
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
