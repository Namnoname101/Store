"use client";

import React from "react";

export interface AttributionSource {
  name: string;
  href: string;
}

export default function ToolsAttributionFooter({
  sources,
}: {
  sources: AttributionSource[];
}) {
  if (!sources || sources.length === 0) return null;

  return (
    <div className="mt-10 pt-4 border-t border-border/40 flex flex-wrap items-center justify-between gap-2 text-[10px] leading-relaxed text-muted-foreground/45 hover:text-muted-foreground/80 transition-colors">
      <span>
        KhoDEE Free Student Tools • Xử lý an toàn, ưu tiên quyền riêng tư.
      </span>
      <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
        <span>Cảm hứng &amp; chuẩn tham khảo:</span>
        {sources.map((src, idx) => (
          <React.Fragment key={src.name}>
            <a
              href={src.href}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="underline decoration-muted-foreground/30 underline-offset-2 hover:text-foreground transition-colors"
            >
              {src.name}
            </a>
            {idx < sources.length - 1 && <span aria-hidden="true">·</span>}
          </React.Fragment>
        ))}
      </span>
    </div>
  );
}
