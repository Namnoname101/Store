import {
  CategoryType,
  ClarifyResult,
  OutputFormatType,
  PromptDepthType,
  PromptLanguageType,
  TargetAiType,
  buildClarifySystemPrompt,
  buildGenerateSystemPrompt,
} from "./prompt-master-constants";

const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
const FALLBACK_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3-flash-preview",
  "gemini-flash-lite-latest",
];
const MAX_ATTEMPTS = 3;
const MODEL_COOLDOWN_MS = 45_000;
const overloadedUntil = new Map<string, number>();

export function markModelOverloaded(model: string): void {
  overloadedUntil.set(model, Date.now() + MODEL_COOLDOWN_MS);
}

export function resetModelCooldowns(): void {
  overloadedUntil.clear();
}

export class GeminiApiError extends Error {
  constructor(public readonly status: number) {
    super(`Gemini API error (${status})`);
    this.name = "GeminiApiError";
  }

  get retryable(): boolean {
    return [429, 500, 502, 503, 504].includes(this.status);
  }
}

export function getGeminiErrorMessage(error: unknown): string {
  return error instanceof GeminiApiError && error.retryable
    ? "AI đang quá tải hoặc phản hồi chậm. Vui lòng thử lại sau ít phút."
    : "Không thể kết nối dịch vụ AI lúc này. Vui lòng thử lại sau.";
}

function getCandidateModels(): string[] {
  const configured = getModel();
  // Prefer empirically stable 3.5-flash-lite ahead of volatile -latest alias if default alias is configured
  const ordered =
    configured === "gemini-flash-lite-latest"
      ? FALLBACK_MODELS
      : [configured, ...FALLBACK_MODELS];
  const unique = ordered.filter((m, idx, arr) => Boolean(m) && arr.indexOf(m) === idx);
  const now = Date.now();
  const ready = unique.filter((m) => (overloadedUntil.get(m) ?? 0) <= now);
  const cooling = unique.filter((m) => (overloadedUntil.get(m) ?? 0) > now);
  return [...ready, ...cooling];
}

function normalizeGeminiError(error: unknown): unknown {
  if (error instanceof GeminiApiError) return error;
  if (error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name)) {
    return new GeminiApiError(504);
  }
  if (error instanceof TypeError) {
    return new GeminiApiError(503);
  }
  return error;
}

async function fetchGeminiWithModel(
  model: string,
  operation: "generateContent" | "streamGenerateContent",
  payload: object
): Promise<Response> {
  const apiKey = getApiKey();
  const query = operation === "streamGenerateContent" ? "?alt=sse" : "";
  const url = `${GEMINI_BASE_URL}/models/${model}:${operation}${query}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(operation === "generateContent" ? 12_000 : 45_000),
  });
  if (response.ok) return response;

  await response.body?.cancel();
  throw new GeminiApiError(response.status);
}

async function requestGemini(
  operation: "generateContent" | "streamGenerateContent",
  payload: object
): Promise<Response> {
  const candidateModels = getCandidateModels();

  for (let attempt = 0; ; attempt++) {
    const currentModel = candidateModels[attempt % candidateModels.length];
    try {
      return await fetchGeminiWithModel(currentModel, operation, payload);
    } catch (error) {
      const failure = normalizeGeminiError(error);
      if (failure instanceof GeminiApiError && failure.retryable) {
        markModelOverloaded(currentModel);
      }
      if (
        !(failure instanceof GeminiApiError) ||
        !failure.retryable ||
        attempt >= MAX_ATTEMPTS - 1
      ) {
        throw failure;
      }
      await new Promise((resolve) => setTimeout(resolve, 350 * 2 ** attempt));
    }
  }
}

function getApiKey(): string {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error("GEMINI_API_KEY is not configured in environment variables.");
  }
  return key;
}

function getModel(): string {
  return process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

/**
 * Calls Gemini API to generate 2-3 structured clarification questions in JSON.
 */
export async function callGeminiClarify(
  prompt: string,
  category: CategoryType
): Promise<ClarifyResult> {
  const systemInstruction = buildClarifySystemPrompt(category);

  const response = await requestGemini("generateContent", {
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `${systemInstruction}\n\nCâu yêu cầu của người dùng: "${prompt}"`,
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.3,
        maxOutputTokens: 1024,
      },
  });

  const data = await response.json();
  const rawText = (data.candidates?.[0]?.content?.parts || [])
    .filter((part: { thought?: boolean; text?: string }) => !part.thought)
    .map((part: { text?: string }) => part.text || "")
    .join("");

  if (!rawText) {
    throw new GeminiApiError(502);
  }

  try {
    const parsed = JSON.parse(stripJsonCodeFences(rawText));
    const rawQuestions = Array.isArray(parsed.questions) ? parsed.questions : [];
    const normalizedQuestions = rawQuestions
      .filter(
        (q: unknown): q is { id?: unknown; question?: unknown; options?: unknown; placeholder?: unknown } =>
          Boolean(q) && typeof q === "object"
      )
      .slice(0, 3)
      .map((q: { id?: unknown; question?: unknown; options?: unknown; placeholder?: unknown }, idx: number) => ({
        id: typeof q.id === "string" && q.id.trim() ? q.id.trim() : `q${idx + 1}`,
        question: typeof q.question === "string" ? q.question.trim() : "",
        options: Array.isArray(q.options)
          ? q.options
              .filter((o): o is string => typeof o === "string" && o.trim().length > 0)
              .map((o) => o.trim())
              .slice(0, 4)
          : [],
        ...(typeof q.placeholder === "string" && q.placeholder.trim()
          ? { placeholder: q.placeholder.trim() }
          : {}),
      }))
      .filter((q: { question: string; options: string[] }) => q.question.length > 0 && q.options.length > 0);

    const isSufficient = Boolean(parsed.is_sufficient ?? normalizedQuestions.length === 0);
    const validCats = ["coding", "content", "marketing", "image", "general"];
    const detectedCategory = validCats.includes(parsed.detected_category)
      ? (parsed.detected_category as CategoryType)
      : (category === "auto" ? "general" : category);

    return {
      detectedCategory,
      isSufficient: isSufficient || normalizedQuestions.length === 0,
      reason: typeof parsed.reason === "string" ? parsed.reason.trim() : undefined,
      questions: isSufficient ? [] : normalizedQuestions,
    };
  } catch {
    throw new GeminiApiError(502);
  }
}

/**
 * Parses a single upstream Gemini SSE stream into UTF-8 text chunks.
 */
function parseGeminiSseResponse(
  rawStream: ReadableStream<Uint8Array>,
  onTextEmit?: () => void
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  let buffer = "";
  let hasText = false;
  let finished = false;

  function emitLine(line: string, controller: TransformStreamDefaultController<Uint8Array>) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("data:")) return;

    let data;
    try {
      data = JSON.parse(trimmed.slice(5).trim());
    } catch {
      throw new GeminiApiError(502);
    }
    if (data.error) {
      throw new GeminiApiError(Number(data.error.code) || 503);
    }
    const finishReason = data.candidates?.[0]?.finishReason;
    if (finishReason && finishReason !== "STOP") throw new GeminiApiError(502);
    if (finishReason === "STOP") finished = true;
    for (const part of data.candidates?.[0]?.content?.parts || []) {
      if (typeof part.text === "string" && part.text && !part.thought) {
        hasText = true;
        onTextEmit?.();
        controller.enqueue(encoder.encode(part.text));
      }
    }
  }

  const transformStream = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      buffer += decoder.decode(chunk, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        emitLine(line, controller);
      }
    },
    flush(controller) {
      emitLine(buffer + decoder.decode(), controller);
      if (!hasText || !finished) throw new GeminiApiError(502);
    },
  });

  return rawStream.pipeThrough(transformStream);
}

/**
 * Calls Gemini streamGenerateContent and returns a ReadableStream emitting text chunks,
 * automatically failing over to backup models if an error occurs before streaming text.
 */
export async function callGeminiGenerateStream(
  prompt: string,
  category: CategoryType,
  answers?: Record<string, string>,
  formatType?: OutputFormatType,
  targetAi?: TargetAiType,
  promptLanguage?: PromptLanguageType,
  depth?: PromptDepthType
): Promise<ReadableStream<Uint8Array>> {
  const systemInstruction = buildGenerateSystemPrompt(
    category,
    answers,
    formatType,
    targetAi,
    promptLanguage,
    depth
  );

  return callGeminiCustomStream(systemInstruction, `Ý tưởng ban đầu của người dùng:\n"${prompt}"`);
}

export async function callGeminiCustomStream(
  systemInstruction: string,
  userPrompt: string,
  options?: { temperature?: number; maxOutputTokens?: number }
): Promise<ReadableStream<Uint8Array>> {
  const payload = {
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `${systemInstruction}\n\n${userPrompt}`,
          },
        ],
      },
    ],
    generationConfig: {
      temperature: options?.temperature ?? 0.7,
      maxOutputTokens: options?.maxOutputTokens ?? 8192,
    },
  };

  const candidateModels = getCandidateModels();
  let attempt = 0;

  // Acquire the first healthy upstream HTTP response (up to MAX_ATTEMPTS across models)
  async function connectNext(startAttempt: number): Promise<{ response: Response; model: string; attemptUsed: number }> {
    const activeCandidates = getCandidateModels();
    for (let i = startAttempt; ; i++) {
      const currentModel = activeCandidates[i % activeCandidates.length];
      try {
        const res = await fetchGeminiWithModel(currentModel, "streamGenerateContent", payload);
        if (!res.body) throw new GeminiApiError(503);
        return { response: res, model: currentModel, attemptUsed: i };
      } catch (error) {
        const failure = normalizeGeminiError(error);
        if (failure instanceof GeminiApiError && failure.retryable) {
          markModelOverloaded(currentModel);
        }
        if (
          !(failure instanceof GeminiApiError) ||
          !failure.retryable ||
          i >= MAX_ATTEMPTS - 1
        ) {
          throw failure;
        }
        await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** i));
      }
    }
  }

  const initial = await connectNext(attempt);
  attempt = initial.attemptUsed;
  let activeModel = initial.model;
  let activeReader = parseGeminiSseResponse(initial.response.body!, () => {
    emittedAnyText = true;
  }).getReader();
  let emittedAnyText = false;

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      while (true) {
        try {
          const { value, done } = await activeReader.read();
          if (value) {
            controller.enqueue(value);
            return;
          }
          if (done) {
            controller.close();
            return;
          }
        } catch (err) {
          const failure = normalizeGeminiError(err);
          if (failure instanceof GeminiApiError && failure.retryable) {
            markModelOverloaded(activeModel);
          }
          const canFailover =
            !emittedAnyText &&
            failure instanceof GeminiApiError &&
            failure.retryable &&
            attempt < MAX_ATTEMPTS - 1;

          await activeReader.cancel().catch(() => {});

          if (!canFailover) {
            controller.error(failure);
            return;
          }

          attempt += 1;
          try {
            const nextConn = await connectNext(attempt);
            attempt = nextConn.attemptUsed;
            activeModel = nextConn.model;
            activeReader = parseGeminiSseResponse(nextConn.response.body!, () => {
              emittedAnyText = true;
            }).getReader();
          } catch (reconnectErr) {
            controller.error(normalizeGeminiError(reconnectErr));
            return;
          }
        }
      }
    },
    cancel(reason) {
      return activeReader.cancel(reason);
    },
  });
}
