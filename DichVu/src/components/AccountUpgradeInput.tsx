"use client";

import React, { useMemo, useState } from "react";
import { AlertCircle, Check, HelpCircle, ListPlus, ShieldAlert } from "lucide-react";
import { parseUpgradeAccountLines } from "@/lib/account-upgrade";

interface AccountUpgradeInputProps {
  value: string;
  onChange: (nextRawValue: string, nextQuantity: number) => void;
  disabled?: boolean;
  compact?: boolean;
}

/**
 * Guided account-upgrade input with mandatory 2FA validation.
 * Uses 3 dedicated inputs by default so buyers cannot accidentally copy-paste "|2FA",
 * with a clean toggle for resellers entering multiple accounts line-by-line.
 */
export default function AccountUpgradeInput({
  value,
  onChange,
  disabled = false,
  compact = false,
}: AccountUpgradeInputProps) {
  const [bulkMode, setBulkMode] = useState<boolean>(() => value.includes("\n"));
  const [showSafetyTip, setShowSafetyTip] = useState<boolean>(false);

  const singleFields = useMemo(() => {
    const firstLine = (value.split(/\r?\n/)[0] || "").trim();
    if (!firstLine) return { email: "", pass: "", twoFa: "" };
    const parts = firstLine.split("|");
    return {
      email: (parts[0] || "").trim(),
      pass: (parts[1] || "").trim(),
      twoFa: parts.slice(2).join("|").trim(),
    };
  }, [value]);

  const parsedAccounts = useMemo(() => parseUpgradeAccountLines(value), [value]);
  const validCount = parsedAccounts.filter((a) => a.isValid).length;
  const firstInvalid = parsedAccounts.find((a) => !a.isValid);
  const allValid = parsedAccounts.length > 0 && !firstInvalid;

  const updateSingleField = (field: "email" | "pass" | "twoFa", fieldVal: string) => {
    const cleanField = fieldVal.replace(/\|/g, "").replace(/\r?\n/g, "");
    const next = {
      ...singleFields,
      [field]: cleanField,
    };
    const hasAny = Boolean(next.email || next.pass || next.twoFa);
    const serialized = hasAny
      ? `${next.email}|${next.pass}|${next.twoFa}`
      : "";
    onChange(serialized, 1);
  };

  return (
    <div
      className={`space-y-2.5 rounded-xl border border-border bg-secondary/30 ${
        compact ? "p-3" : "p-3.5"
      }`}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <label className="text-xs font-semibold text-foreground flex items-center gap-1.5 flex-wrap">
          <span>Tài khoản Google cần nâng cấp 5TB</span>
          <span className="whitespace-nowrap rounded-md bg-rose-500/15 border border-rose-500/30 px-1.5 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400">
            Bắt buộc 2FA
          </span>
        </label>

        <div className="flex items-center gap-2">
          {allValid ? (
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <Check className="h-3 w-3" />
              {validCount} tài khoản hợp lệ
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setBulkMode((prev) => !prev)}
              disabled={disabled}
              className="text-[11px] font-medium text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <ListPlus className="h-3 w-3" />
              <span>{bulkMode ? "Nhập 1 nick (đơn giản)" : "Nhập nhiều nick"}</span>
            </button>
          )}
          {allValid && (
            <button
              type="button"
              onClick={() => setBulkMode((prev) => !prev)}
              disabled={disabled}
              className="text-[11px] font-medium text-muted-foreground hover:text-primary inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{bulkMode ? "Chế độ 3 ô" : "Nhập nhiều nick"}</span>
            </button>
          )}
        </div>
      </div>

      {!bulkMode ? (
        <div className="space-y-2">
          <div>
            <label className="block text-[11px] font-medium text-muted-foreground mb-1">
              1. Gmail cần nâng cấp <span className="text-rose-500">*</span>
            </label>
            <input
              type="email"
              required
              disabled={disabled}
              value={singleFields.email}
              onChange={(e) => updateSingleField("email", e.target.value)}
              placeholder="vd: tenban@gmail.com"
              className="w-full min-h-[42px] rounded-xl border border-border bg-background py-2 px-3 text-xs sm:text-sm font-mono text-foreground placeholder-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end">
            <div>
              <label className="block text-[11px] font-medium text-muted-foreground mb-1 whitespace-nowrap">
                2. Mật khẩu Gmail <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                disabled={disabled}
                value={singleFields.pass}
                onChange={(e) => updateSingleField("pass", e.target.value)}
                placeholder="Mật khẩu Gmail"
                className="w-full min-h-[44px] rounded-xl border border-border bg-background py-2 px-3 text-xs font-mono text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-muted-foreground mb-1 whitespace-nowrap">
                3. Mã 2FA / Dự phòng <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                disabled={disabled}
                value={singleFields.twoFa}
                onChange={(e) => updateSingleField("twoFa", e.target.value)}
                placeholder="Mã 8 số / Khóa 2FA"
                className="w-full min-h-[44px] rounded-xl border border-border bg-background py-2 px-3 text-xs font-mono text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-1.5">
          <textarea
            rows={Math.min(5, Math.max(2, parsedAccounts.length || 2))}
            required
            value={value}
            disabled={disabled}
            onChange={(e) => {
              const val = e.target.value;
              const lines = val
                .split(/\r?\n/)
                .map((l) => l.trim())
                .filter(Boolean);
              onChange(val, Math.max(1, lines.length));
            }}
            placeholder={"tenban1@gmail.com|MatKhau123|83920145\ntenban2@gmail.com|MatKhau456|JBSWY3DPEHPK3PXP"}
            className="w-full rounded-xl border border-border bg-background py-2.5 px-3 text-xs sm:text-sm font-mono text-foreground placeholder-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
          />
          <p className="text-[11px] text-muted-foreground">
            Mỗi dòng 1 tài khoản đủ 3 phần: <code className="text-foreground font-mono">Gmail|MậtKhẩu|Mã2FAthật</code>
          </p>
        </div>
      )}

      {/* Inline 2FA guidance & real-time validation */}
      {firstInvalid && value.trim().length > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-[11px] text-amber-700 dark:text-amber-300 leading-relaxed">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          <span>{firstInvalid.errorReason}</span>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground flex-wrap">
        <span className="inline-flex items-center gap-1">
          <ShieldAlert className="h-3.5 w-3.5 text-amber-500 shrink-0" />
          <span>
            Lấy <strong>Mã dự phòng 8 số</strong> (hoặc Khóa 2FA) tại{" "}
            <span className="text-foreground font-medium">Bảo mật Google → Xác minh 2 bước</span>
          </span>
        </span>
        <button
          type="button"
          onClick={() => setShowSafetyTip(!showSafetyTip)}
          className="text-primary hover:underline font-medium inline-flex items-center gap-1 cursor-pointer"
        >
          <HelpCircle className="h-3 w-3" />
          <span>Mẹo dùng Gmail phụ</span>
        </button>
      </div>

      {showSafetyTip && (
        <div className="rounded-lg bg-primary/5 border border-primary/20 p-2.5 text-xs text-muted-foreground leading-relaxed">
          Bạn có thể đưa <strong>Gmail phụ</strong> (đã bật xác minh 2 bước và lấy Mã dự phòng 8 số) để shop nâng 5TB. Xong xuôi bạn dùng nick đó mời Gmail chính vào nhóm Family để hưởng trọn 5TB &amp; Gemini Pro mà không cần đưa mật khẩu nick chính.
        </div>
      )}
    </div>
  );
}
