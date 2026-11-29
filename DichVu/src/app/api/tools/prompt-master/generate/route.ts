import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limiter";
import { callGeminiGenerateStream, GeminiApiError, getGeminiErrorMessage } from "@/lib/gemini-client";
import {
  CategoryType,
  PROMPT_CATEGORIES,
  PromptDepthType,
  PromptLanguageType,
  TARGET_AI_OPTIONS,
  TargetAiType,
} from "@/lib/prompt-master-constants";

export const dynamic = "force-dynamic";

function sanitizeAnswers(raw: unknown): Record<string, string> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const cleaned: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (Object.keys(cleaned).length >= 10) break;
    const key = typeof k === "string" ? k.trim().slice(0, 200) : "";
    const val = typeof v === "string" ? v.trim().slice(0, 400) : "";
    if (key && val) {
      cleaned[key] = val;
    }
  }
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

export async function POST(req: NextRequest) {
  try {
    const clientIp = getClientIp(req);
    const rateCheck = checkRateLimit(`prompt-generate:${clientIp}`, {
      limit: 25,
      windowMs: 60 * 60 * 1000, // 1 hour
    });

    if (!rateCheck.success) {
      return NextResponse.json(
        {
          error: "Bạn đã vượt quá giới hạn 25 lượt tạo Master Prompt/giờ. Vui lòng thử lại sau.",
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
    const answers = sanitizeAnswers(body.answers);
    const formatType = body.formatType === "system_rule" ? "system_rule" : "standard";
    const validTargetAis = TARGET_AI_OPTIONS.map((a) => a.id);
    const targetAi: TargetAiType = validTargetAis.includes(body.targetAi) ? body.targetAi : "all";
    const promptLanguage: PromptLanguageType =
      body.promptLanguage === "vi" || body.promptLanguage === "en" ? body.promptLanguage : "bilingual";
    const depth: PromptDepthType =
      body.depth === "quick" || body.depth === "deep" ? body.depth : "balanced";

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
    const resolvedCategory: CategoryType = validCategories.includes(category) && category !== "auto"
      ? category
      : "general";

    const hasCustomPromptOptions =
      body.promptLanguage !== undefined || body.depth !== undefined;
    const rawStream = hasCustomPromptOptions
      ? await callGeminiGenerateStream(
          prompt,
          resolvedCategory,
          answers,
          formatType,
          targetAi,
          promptLanguage,
          depth
        )
      : await callGeminiGenerateStream(
          prompt,
          resolvedCategory,
          answers,
          formatType,
          targetAi
        );

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    const reader = rawStream.getReader();
    const abortHandler = () => {
      reader.cancel("client_aborted").catch(() => {});
    };
    req.signal?.addEventListener("abort", abortHandler, { once: true });

    const sseStream = new ReadableStream<Uint8Array>({
      async pull(controller) {
        try {
          const { value, done } = await reader.read();
          const text = decoder.decode(value, { stream: !done });
          if (text) {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text })}\n\n`));
          }
          if (done) {
            req.signal?.removeEventListener("abort", abortHandler);
            controller.enqueue(encoder.encode("data: [DONE]\n\n"));
            controller.close();
          }
        } catch (error) {
          req.signal?.removeEventListener("abort", abortHandler);
          console.error("[Prompt Master Stream Error]:", error);
          const retryable = error instanceof GeminiApiError && error.retryable;
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ error: getGeminiErrorMessage(error), retryable })}\n\n`
            )
          );
          controller.close();
        }
      },
      cancel(reason) {
        req.signal?.removeEventListener("abort", abortHandler);
        return reader.cancel(reason);
      },
    });

    return new Response(sseStream, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
        Connection: "keep-alive",
      },
    });
  } catch (err: any) {
    console.error("[Prompt Master Generate Error]:", err);
    return NextResponse.json(
      {
        error: getGeminiErrorMessage(err),
        details: process.env.NODE_ENV === "development" ? err.message : undefined,
      },
      { status: err instanceof GeminiApiError && err.retryable ? 503 : 500 }
    );
  }
}
