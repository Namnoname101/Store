"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Key } from "lucide-react";

export interface SavedCodexKey {
  id: string;
  maskedKey: string;
  keyName: string;
}

interface CodexSavedKeyPickerProps {
  selectedBinding: SavedCodexKey | null;
  onSelectBinding: (binding: SavedCodexKey | null) => void;
  onClearManualKey?: () => void;
  compact?: boolean;
}

/**
 * Fetches and renders saved Codex API key bindings for returning customers so they can
 * select a previously purchased key in 1 click instead of finding and pasting `sk-...`.
 */
export default function CodexSavedKeyPicker({
  selectedBinding,
  onSelectBinding,
  onClearManualKey,
  compact = false,
}: CodexSavedKeyPickerProps) {
  const [savedKeys, setSavedKeys] = useState<SavedCodexKey[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let isMounted = true;
    fetch("/api/codex/my-keys")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!isMounted || !data?.success || !Array.isArray(data.keys)) return;
        setSavedKeys(data.keys);
        if (data.keys.length > 0 && !selectedBinding) {
          onSelectBinding(data.keys[0]);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (isMounted) setLoaded(true);
      });
    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!loaded) {
    return null;
  }

  return (
    <div className="space-y-2">
      {savedKeys.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-foreground">
            <span className="inline-flex items-center gap-1">
              <Key className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
              <span>Key đã mua của bạn (chọn 1-click):</span>
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {savedKeys.map((k) => {
              const isSelected = selectedBinding?.id === k.id;
              return (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => {
                    if (isSelected) {
                      onSelectBinding(null);
                    } else {
                      onSelectBinding(k);
                      onClearManualKey?.();
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 ${
                    compact ? "py-1 text-[11px]" : "py-1.5 text-xs"
                  } font-mono transition-colors ${
                    isSelected
                      ? "border-emerald-500 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-semibold"
                      : "border-border bg-background text-muted-foreground hover:text-foreground hover:border-foreground/40"
                  }`}
                >
                  {isSelected && <CheckCircle2 className="h-3 w-3 shrink-0" />}
                  <span>{k.keyName || "Key Codex"}</span>
                  <span className="opacity-75">({k.maskedKey})</span>
                </button>
              );
            })}
          </div>
          {selectedBinding && (
            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
              Sẽ tự động cộng thêm Credit vào {selectedBinding.keyName || "Key"} ({selectedBinding.maskedKey}).
            </p>
          )}
        </div>
      )}

      <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-0.5">
        <span>{savedKeys.length > 0 ? "Hoặc dán mã sk-... khác bên dưới:" : "Hoặc quản lý toàn bộ Key:"}</span>
        <Link
          href="/codex"
          className="inline-flex items-center gap-1 font-semibold text-primary hover:underline shrink-0"
        >
          <span>Mở trang Nạp /codex</span>
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </div>
  );
}
