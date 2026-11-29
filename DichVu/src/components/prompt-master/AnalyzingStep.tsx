"use client";

import React from "react";
import { Loader2 } from "lucide-react";
import {
  CategoryType,
  PROMPT_CATEGORIES,
  TargetAiType,
} from "@/lib/prompt-master-constants";

interface AnalyzingStepProps {
  prompt: string;
  category: CategoryType;
  targetAi: TargetAiType;
}

export default function AnalyzingStep({
  prompt,
  category,
}: AnalyzingStepProps) {
  const categoryObj = PROMPT_CATEGORIES.find((c) => c.id === category);

  return (
    <div className="py-10 px-4 flex flex-col items-center justify-center text-center space-y-4 max-w-md mx-auto">
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-blue-500/25 bg-blue-500/10 text-blue-600 dark:text-blue-400">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>

      <div className="space-y-1.5">
        <h3 className="text-sm sm:text-base font-bold text-foreground">
          Đang phân tích ý tưởng của bạn...
        </h3>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Hệ thống đang đối chiếu khung{" "}
          <span className="font-medium text-foreground">
            {categoryObj?.name || "chuẩn"}
          </span>{" "}
          và chuẩn bị các lựa chọn làm rõ ngắn gọn.
        </p>
      </div>

      <div className="w-full rounded-xl border border-border bg-secondary/40 p-3.5 text-xs text-muted-foreground italic line-clamp-3">
        &ldquo;{prompt}&rdquo;
      </div>
    </div>
  );
}
