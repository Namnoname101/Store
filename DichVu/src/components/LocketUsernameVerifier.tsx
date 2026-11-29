"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import type { LocketVerifiedProfile } from "@/lib/locket-username";

interface LocketUsernameVerifierProps {
  usernameInput: string;
  onUsernameInputChange: (val: string) => void;
  verifiedProfile: LocketVerifiedProfile | null;
  onResetProfile: () => void;
  onTriggerCheck: () => void;
  isChecking?: boolean;
  disabled?: boolean;
  compact?: boolean;
}

export default function LocketUsernameVerifier({
  usernameInput,
  onUsernameInputChange,
  verifiedProfile,
  onResetProfile,
  onTriggerCheck,
  isChecking = false,
  disabled = false,
  compact = false,
}: LocketUsernameVerifierProps) {
  const [avatarBroken, setAvatarBroken] = useState(false);

  const shortUid =
    verifiedProfile?.uid && verifiedProfile.uid.length > 10
      ? `${verifiedProfile.uid.slice(0, 6)}…${verifiedProfile.uid.slice(-4)}`
      : verifiedProfile?.uid || null;

  const fallbackLetters = (
    verifiedProfile?.initials ||
    verifiedProfile?.username?.slice(0, 2) ||
    "LG"
  ).toUpperCase();

  const inputId = compact ? "locketUsernameQuick" : "locketUsername";

  return (
    <div
      id={compact ? "locket-verifier-quick" : "locket-verifier-box"}
      className={`space-y-3 rounded-xl border transition-all ${
        verifiedProfile
          ? "border-emerald-500/40 bg-emerald-500/[0.06]"
          : "border-amber-500/30 bg-amber-500/[0.04]"
      } ${compact ? "p-3" : "p-3.5 sm:p-4"}`}
    >
      {/* Compact 2-step Progress Indicator */}
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-1.5 font-semibold">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 transition-colors ${
              !verifiedProfile
                ? "bg-amber-500/20 text-amber-600 dark:text-amber-400"
                : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
            }`}
          >
            {verifiedProfile ? (
              <CheckCircle2 className="h-3 w-3" />
            ) : (
              <span>1.</span>
            )}
            <span>Nhập nick</span>
          </span>
          <span className="text-muted-foreground">→</span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 transition-colors ${
              verifiedProfile
                ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                : "bg-secondary text-muted-foreground"
            }`}
          >
            <span>2. Xác nhận &amp; Mua</span>
          </span>
        </div>

        <span className="text-emerald-600 dark:text-emerald-400 font-semibold whitespace-nowrap">
          Không cần mật khẩu
        </span>
      </div>

      {/* Step 1: Clean Username Input */}
      {!verifiedProfile ? (
        <div className="space-y-1.5">
          <label
            htmlFor={inputId}
            className="text-xs font-semibold text-foreground flex items-center gap-1.5"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-500 shrink-0" />
            <span>Nhập Username Locket cần kích hoạt</span>
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-amber-500 font-mono">
              @
            </span>
            <input
              id={inputId}
              type="text"
              value={usernameInput}
              disabled={disabled || isChecking}
              onChange={(e) => {
                onUsernameInputChange(e.target.value);
                if (avatarBroken) setAvatarBroken(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  onTriggerCheck();
                }
              }}
              placeholder="dai_truong hoặc dán link locket.cam/..."
              className="w-full rounded-xl border border-border bg-background py-2.5 pl-7 pr-3 text-sm font-mono text-foreground placeholder-muted-foreground focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20 transition-all"
            />
          </div>
        </div>
      ) : (
        /* Step 2: Verified Account Preview Card (Avatar + Username + Switch Button) */
        <div className="rounded-xl border border-emerald-500/35 bg-background/95 p-3 shadow-sm">
          <div className="flex items-center gap-3">
            {/* Avatar with Locket Gold Ring */}
            <div className="relative shrink-0">
              <div className="h-14 w-14 rounded-full p-[2.5px] bg-gradient-to-tr from-amber-500 via-yellow-400 to-orange-400 shadow-[0_0_16px_rgba(251,191,36,0.3)]">
                <div className="h-full w-full rounded-full overflow-hidden bg-zinc-900 flex items-center justify-center">
                  {verifiedProfile.avatarUrl && !avatarBroken ? (
                    <img
                      src={verifiedProfile.avatarUrl}
                      alt={`Avatar @${verifiedProfile.username}`}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarBroken(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-base font-extrabold text-amber-300 tracking-wide">
                      {fallbackLetters}
                    </span>
                  )}
                </div>
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-background bg-emerald-500 text-white">
                <CheckCircle2 className="h-3 w-3" />
              </span>
            </div>

            {/* Profile Info */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-extrabold text-foreground truncate">
                  {verifiedProfile.displayName || `@${verifiedProfile.username}`}
                </span>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    setAvatarBroken(false);
                    onResetProfile();
                  }}
                  className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-border bg-secondary/70 hover:bg-secondary px-2 py-1 text-[11px] font-semibold text-foreground transition-colors cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Đổi nick</span>
                </button>
              </div>

              <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground font-mono flex-wrap">
                <span className="font-semibold text-foreground/85">
                  @{verifiedProfile.username}
                </span>
                {shortUid && (
                  <span className="text-[10px] text-muted-foreground">
                    • ID: {shortUid}
                  </span>
                )}
              </div>

              <a
                href={verifiedProfile.profileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex items-center gap-1 text-[11px] text-primary hover:underline font-medium"
              >
                <span>locket.cam/{verifiedProfile.username}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>

          <p className="mt-2.5 pt-2 border-t border-border/70 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>
              Đúng ảnh đại diện &amp; nick của bạn? Bấm nút bên dưới để thanh toán ngay.
            </span>
          </p>
        </div>
      )}

      {/* Mandatory iOS / Supplier Policy Notice */}
      <div className="flex items-start gap-2 rounded-lg bg-background/60 border border-border/60 px-2.5 py-2 text-[11px] text-muted-foreground leading-relaxed">
        <ShieldAlert className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-amber-600 dark:text-amber-400">
            Lưu ý bắt buộc:
          </span>{" "}
          Chỉ hỗ trợ <strong>iOS (iPhone/iPad)</strong> •{" "}
          <strong>KHÔNG bật VPN</strong> • Gỡ sạch DNS cũ &amp; bật tin cậy{" "}
          <strong>Locket Private CA</strong> • Không huy hiệu Gold • Gói KBH.
        </div>
      </div>
    </div>
  );
}
