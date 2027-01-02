"use client";

import React from "react";

export interface AdminHubTabItem {
  id: string;
  label: string;
  badge?: number;
  badgeTone?: "danger" | "warning" | "neutral";
  icon?: React.ReactNode;
}

interface AdminHubTabsProps {
  tabs: AdminHubTabItem[];
  activeTab: string;
  onChange: (tabId: string) => void;
  ariaLabel?: string;
}

export function syncTabToUrl(tabId: string) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  url.searchParams.set("tab", tabId);
  window.history.replaceState({}, "", url.toString());
}

export default function AdminHubTabs({
  tabs,
  activeTab,
  onChange,
  ariaLabel = "Chuyển mục quản lý",
}: AdminHubTabsProps) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950/70 p-1.5 no-scrollbar"
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        const showBadge = typeof tab.badge === "number" && tab.badge > 0;
        const toneClass = isActive
          ? "bg-white/20 text-white"
          : tab.badgeTone === "danger"
          ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
          : tab.badgeTone === "warning"
          ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
          : "bg-slate-800 text-slate-300";

        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
              isActive
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/25"
                : "text-slate-400 hover:bg-slate-900 hover:text-white"
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {showBadge && (
              <span
                className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-bold tabular-nums ${toneClass}`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
