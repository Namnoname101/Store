"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  LayoutGrid,
  BookMarked,
  Flame,
  Wrench,
  FileStack,
  Sparkles,
  ArrowLeft,
} from "lucide-react";
import {
  TextMaskLine,
  SPRING_SNAPPY,
  EASE_EXPO,
} from "@/components/motion/MotionPrimitives";

export interface ToolsNavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

export const TOOLS_NAV_ITEMS: ToolsNavItem[] = [
  { href: "/tools", label: "Tổng quan Hub", shortLabel: "Hub", icon: LayoutGrid },
  { href: "/tools/kho-prompt", label: "Kho Prompt SV", shortLabel: "Prompts", icon: BookMarked, badge: "60+" },
  { href: "/tools/cuu-deadline", label: "AI Cứu Deadline", shortLabel: "Deadline", icon: Flame, badge: "AI" },
  { href: "/tools/tien-ich", label: "Word • APA • PDF", shortLabel: "Tiện ích", icon: Wrench, badge: "0đ" },
  { href: "/tools/templates", label: "Kho Template", shortLabel: "Template", icon: FileStack },
  { href: "/tools/prompt-master", label: "Prompt Master", shortLabel: "Studio", icon: Sparkles },
];

export interface ToolsShellProps {
  badge: string;
  title: string;
  subtitle: string;
  activePath: string;
  children: React.ReactNode;
  rightSlot?: React.ReactNode;
}

export default function ToolsShell({
  badge,
  title,
  subtitle,
  activePath,
  children,
  rightSlot,
}: ToolsShellProps) {
  return (
    <div className="min-h-screen bg-background text-foreground pb-24">
      {/* Subtle monochrome top ambient grid hairline */}
      <div className="relative overflow-hidden border-b border-border/70 bg-card/40">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.035] dark:opacity-[0.06]"
          style={{
            backgroundImage:
              "linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)",
            backgroundSize: "36px 36px",
          }}
        />

        <div className="relative mx-auto max-w-6xl px-4 sm:px-6 pt-5 sm:pt-7 pb-5">
          {/* Top breadcrumb + quick pills */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-2">
              <Link
                href="/"
                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-full border border-border bg-background/80 px-3 text-xs font-medium text-muted-foreground hover:text-foreground hover:border-foreground/30 transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>KhoDEE Store</span>
              </Link>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-3 py-1 text-[11px] font-mono font-semibold uppercase tracking-wider text-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                {badge}
              </span>
            </div>
            {rightSlot}
          </div>

          {/* Editorial animated headline */}
          <div className="max-w-3xl space-y-2.5">
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-foreground leading-[1.12]">
              <TextMaskLine>{title}</TextMaskLine>
            </h1>
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.12, ease: EASE_EXPO }}
              className="text-sm sm:text-base text-muted-foreground leading-relaxed"
            >
              {subtitle}
            </motion.p>
          </div>

          {/* Floating pill navigation bar */}
          <nav
            aria-label="Điều hướng công cụ sinh viên"
            className="mt-6 -mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto no-scrollbar"
          >
            <div className="inline-flex items-center gap-1 rounded-2xl border border-border bg-background/85 p-1.5 backdrop-blur-md">
              {TOOLS_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activePath === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                      isActive
                        ? "text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="tools-subnav-pill"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 rounded-xl bg-foreground shadow-xs"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1.5">
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="hidden sm:inline">{item.label}</span>
                      <span className="sm:hidden">{item.shortLabel}</span>
                      {item.badge && (
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-mono leading-none ${
                            isActive
                              ? "bg-background/20 text-primary-foreground"
                              : "bg-secondary text-muted-foreground"
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </span>
                  </Link>
                );
              })}
            </div>
          </nav>
        </div>
      </div>

      {/* Main Content Container */}
      <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-6 sm:pt-8">
        {children}
      </main>
    </div>
  );
}
