import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limiter";
import { callGeminiClarify, GeminiApiError, getGeminiErrorMessage } from "@/lib/gemini-client";
import { getCachedClarify, setCachedClarify } from "@/lib/prompt-clarify-cache";
import { CategoryType, PROMPT_CATEGORIES } from "@/lib/prompt-master-constants";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const clientIp = getClientIp(req);
    const rateCheck = checkRateLimit(`prompt-clarify:${clientIp}`, {
      limit: 30,
      windowMs: 60 * 60 * 1000, // 1 hour
    });

    if (!rateCheck.success) {
      return NextResponse.json(
        {
          error: "Bạn đã vượt quá giới hạn 30 lượt phân tích/giờ. Vui lòng thử lại sau.",
          reset: rateCheck.reset,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(Math.max(1, rateCheck.reset - Math.floor(Date.now() / 1000))),
          },
        }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Dữ liệu yêu cầu không hợp lệ." }, { status: 400 });
    }

    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    const category = body.category as CategoryType;

    if (!prompt || prompt.length < 3) {
      return NextResponse.json(
        { error: "Vui lòng nhập câu prompt có độ dài tối thiểu 3 ký tự." },
        { status: 400 }
      );
    }

    if (prompt.length > 1000) {
      return NextResponse.json(
        { error: "Câu prompt không được vượt quá 1000 ký tự." },
        { status: 400 }
      );
    }

    const validCategories = PROMPT_CATEGORIES.map((c) => c.id);
    const resolvedCategory: CategoryType = validCategories.includes(category)
      ? category
      : "auto";

    const cached = getCachedClarify(prompt, resolvedCategory);
    if (cached) {
      return NextResponse.json({
        success: true,
        cached: true,
        detectedCategory: cached.detectedCategory,
        isSufficient: cached.isSufficient,
        reason: cached.reason,
        questions: cached.questions,
      });
    }

    const clarifyResult = await callGeminiClarify(prompt, resolvedCategory);
    const payload = {
      detectedCategory: clarifyResult.detectedCategory || resolvedCategory,
      isSufficient: clarifyResult.isSufficient,
      reason: clarifyResult.reason,
      questions: clarifyResult.questions,
    };

    setCachedClarify(prompt, resolvedCategory, payload);

    return NextResponse.json({
      success: true,
      ...payload,
    });
  } catch (err: any) {
    console.error("[Prompt Master Clarify Error]:", err);
    // Clarification is optional; a temporary outage must not block generation.
    if (err instanceof GeminiApiError && err.retryable) {
      return NextResponse.json({
        success: true,
        isSufficient: false,
        clarificationUnavailable: true,
        questions: [],
      });
    }
    return NextResponse.json(
      {
        error: getGeminiErrorMessage(err),
        details: process.env.NODE_ENV === "development" ? err.message : undefined,
      },
      { status: 500 }
    );
  }
}
