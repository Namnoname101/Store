"use client";

import React from "react";
import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";

const MARQUEE_BRANDS = [
  { slug: "claude", name: "Claude", tag: "5.5/5.6", icon: "claude" },
  { slug: "codex", name: "OpenAI Codex", tag: "GPT-6", icon: "openai" },
  { slug: "gemini", name: "Gemini", tag: "ARGON 4", icon: "gemini" },
  { slug: "deepseek", name: "DeepSeek", tag: "V4", icon: "deepseek" },
  { slug: "grok", name: "Grok", tag: "PRO", icon: "grok" },
  { slug: "locket", name: "Locket Gold", tag: "iOS", icon: "locket" },
  { slug: "capcut", name: "CapCut", tag: "PRO", icon: "capcut" },
  { slug: "canva", name: "Canva", tag: "TEAM", icon: "canva" },
  { slug: "youtube", name: "YouTube", tag: "PREMIUM", icon: "youtube" },
  { slug: "netflix", name: "Netflix", tag: "4K HDR", icon: "netflix" },
  { slug: "adobe", name: "Adobe", tag: "CLOUD", icon: "adobe" },
  { slug: "figma", name: "Figma", tag: "PRO", icon: "figma" },
  { slug: "office", name: "Microsoft 365", tag: "5 DEV", icon: "microsoft" },
  { slug: "duolingo", name: "Duolingo", tag: "SUPER", icon: "duolingo" },
  { slug: "elevenlabs", name: "ElevenLabs", tag: "VOICE", icon: "elevenlabs" },
  { slug: "tiktok", name: "TikTok", tag: "BUFF", icon: "tiktok" },
];

export default function BrandMarqueeRibbon() {
  return (
    <section
      aria-label="Thương hiệu hỗ trợ chính thức"
      className="border-b border-border bg-background py-4 overflow-hidden select-none"
    >
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden [mask-image:linear-gradient(to_right,transparent_0,black_64px,black_calc(100%-64px),transparent_100%)]">
          <div className="animate-marquee-slow flex items-center gap-8">
            {MARQUEE_BRANDS.concat(MARQUEE_BRANDS).map((brand, idx) => (
              <Link
                key={`${brand.slug}-${idx}`}
                href={`/brand/${brand.slug}`}
                className="group inline-flex items-center gap-2.5 py-1 text-xs opacity-75 hover:opacity-100 transition-opacity shrink-0"
              >
                <BrandLogo
                  brandName={brand.icon}
                  size={16}
                  className="w-4 h-4 shrink-0"
                />
                <span className="font-medium text-foreground whitespace-nowrap">
                  {brand.name}
                </span>
                <span className="text-[10px] font-mono text-muted-foreground whitespace-nowrap">
                  {brand.tag}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
