"use client";

import React, { useState, useEffect } from "react";
import { copyTextSafe } from "@/lib/clipboard";
import { Check, Copy, History, Sparkles, Trash2, X } from "lucide-react";
import {
  CategoryType,
  ClarifyQuestion,
  OutputFormatType,
  PromptDepthType,
  PromptLanguageType,
  TargetAiType,
} from "@/lib/prompt-master-constants";
import PromptInputStep from "./PromptInputStep";
import ClarifyStep from "./ClarifyStep";
import AnalyzingStep from "./AnalyzingStep";
import ResultStep from "./ResultStep";
import CodexCtaBanner from "./CodexCtaBanner";

type StepType = "input" | "clarify" | "result";

interface PromptHistoryItem {
  id: string;
  prompt: string;
  masterPrompt: string;
  category: CategoryType;
  targetAi: TargetAiType;
  createdAt: string;
}

const HISTORY_STORAGE_KEY = "khodee-prompt-master-history-v1";
const MAX_HISTORY = 10;

export default function PromptMasterClient() {
  const [step, setStep] = useState<StepType>("input");
  const [category, setCategory] = useState<CategoryType>("auto");
  const [formatType, setFormatType] = useState<OutputFormatType>("standard");
  const [targetAi, setTargetAi] = useState<TargetAiType>("all");
  const [promptLanguage, setPromptLanguage] =
    useState<PromptLanguageType>("bilingual");
  const [depth, setDepth] = useState<PromptDepthType>("balanced");
  const [prompt, setPrompt] = useState("");
  const [questions, setQuestions] = useState<ClarifyQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [masterPrompt, setMasterPrompt] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [sufficiencyNotice, setSufficiencyNotice] = useState<string | null>(
    null
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState<PromptHistoryItem[]>([]);
  const [copiedHistoryId, setCopiedHistoryId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setHistory(parsed.slice(0, MAX_HISTORY));
        }
      }
    } catch {
      // Ignore storage access errors in private mode
    }
  }, []);

  const saveHistoryEntry = (
    userIdea: string,
    finalOutput: string,
    cat: CategoryType,
    ai: TargetAiType
  ) => {
    if (!finalOutput.trim()) return;
    const entry: PromptHistoryItem = {
      id: `${Date.now()}`,
      prompt: userIdea.trim(),
      masterPrompt: finalOutput,
      category: cat,
      targetAi: ai,
      createdAt: new Date().toISOString(),
    };
    setHistory((prev) => {
      const next = [entry, ...prev.filter((h) => h.prompt !== entry.prompt)].slice(
        0,
        MAX_HISTORY
      );
      try {
        window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  // Step 1: Analyze prompt -> 1-screen quick clarify OR generate straight away if already detailed
  const handleAnalyze = async () => {
    if (!prompt.trim() || prompt.trim().length < 3) return;

    setIsLoading(true);
    setErrorMessage(null);
    setSufficiencyNotice(null);

    try {
      const res = await fetch("/api/tools/prompt-master/clarify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, category }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Không thể phân tích câu prompt lúc này.");
      }

      let resolvedCat = category;
      if (data.detectedCategory && data.detectedCategory !== "auto") {
        resolvedCat = data.detectedCategory;
        setCategory(data.detectedCategory);
      }

      if (
        data.isSufficient === true ||
        !data.questions ||
        data.questions.length === 0
      ) {
        setSufficiencyNotice(
          data.clarificationUnavailable
            ? "AI đang bận ở bước hỏi thêm. Đang xuất Master Prompt trực tiếp..."
            : "Yêu cầu đã đủ rõ! Đang xuất Master Prompt ngay..."
        );
        setQuestions([]);
        setAnswers({});
        await handleGenerate({}, resolvedCat);
      } else {
        setAnswers({});
        setQuestions(data.questions);
        setStep("clarify");
      }
    } catch (err: any) {
      setErrorMessage(err.message || "Đã xảy ra lỗi khi phân tích prompt.");
    } finally {
      setIsLoading(false);
    }
  };

  // Step 2: Stream master prompt generation into result box
  const handleGenerate = async (
    customAnswers?: Record<string, string>,
    overrideCategory?: CategoryType
  ) => {
    setIsLoading(true);
    setIsStreaming(true);
    setStep("result");
    setMasterPrompt("");
    setErrorMessage(null);

    const answersToSend = customAnswers !== undefined ? customAnswers : answers;
    setAnswers(answersToSend);
    const enrichedAnswers: Record<string, string> = {};
    for (const [k, v] of Object.entries(answersToSend)) {
      const trimmedVal = typeof v === "string" ? v.trim() : "";
      if (!trimmedVal) continue;
      const matchedQuestion = questions.find((q) => q.id === k);
      const label = matchedQuestion?.question?.trim() || k;
      enrichedAnswers[label] = trimmedVal;
    }
    const catToSend = overrideCategory || category;
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    let accumulated = "";

    const runGenerateAttempt = async (): Promise<void> => {
      accumulated = "";
      setMasterPrompt("");
      const res = await fetch("/api/tools/prompt-master/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          category: catToSend,
          answers: enrichedAnswers,
          formatType,
          targetAi,
          promptLanguage,
          depth,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        const err = new Error(errorData.error || `Lỗi máy chủ (${res.status})`) as Error & {
          retryable?: boolean;
        };
        err.retryable = res.status === 503;
        throw err;
      }

      if (!res.body) {
        throw new Error("Không thể kết nối luồng dữ liệu.");
      }

      reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let streamBuffer = "";
      let completed = false;
      let hasText = false;

      while (!completed) {
        const { value, done } = await reader.read();
        if (done) break;

        streamBuffer += decoder.decode(value, { stream: true });
        const lines = streamBuffer.split("\n");
        streamBuffer = lines.pop() || "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed === "data: [DONE]") {
            completed = true;
            break;
          }
          if (trimmed.startsWith("data: ")) {
            const parsed = JSON.parse(trimmed.slice(6));
            if (parsed.error) {
              const err = new Error(parsed.error) as Error & { retryable?: boolean };
              err.retryable = Boolean(parsed.retryable);
              throw err;
            }
            if (parsed.text) {
              hasText = true;
              accumulated += parsed.text;
              setMasterPrompt((prev) => prev + parsed.text);
            }
          }
        }
      }

      if (!completed || !hasText) {
        const err = new Error(
          "Kết nối AI bị gián đoạn, Master Prompt chưa hoàn tất. Vui lòng thử lại."
        ) as Error & { retryable?: boolean };
        err.retryable = true;
        throw err;
      }
    };

    try {
      try {
        await runGenerateAttempt();
      } catch (firstErr: any) {
        if (!firstErr?.retryable) throw firstErr;
        await reader?.cancel().catch(() => {});
        reader?.releaseLock();
        reader = undefined;
        await new Promise((resolve) => setTimeout(resolve, 250));
        await runGenerateAttempt();
      }

      saveHistoryEntry(prompt, accumulated, catToSend, targetAi);
    } catch (err: any) {
      setErrorMessage(err.message || "Đã xảy ra lỗi khi tạo Master Prompt.");
    } finally {
      await reader?.cancel().catch(() => {});
      reader?.releaseLock();
      setIsLoading(false);
      setIsStreaming(false);
    }
  };

  const handleAnswerChange = (questionId: string, answer: string) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: answer,
    }));
  };

  const handleReset = () => {
    setStep("input");
    setPrompt("");
    setCategory("auto");
    setTargetAi("all");
    setQuestions([]);
    setAnswers({});
    setMasterPrompt("");
    setSufficiencyNotice(null);
    setErrorMessage(null);
  };

  const handleLoadHistory = (item: PromptHistoryItem) => {
    setPrompt(item.prompt);
    setCategory(item.category);
    setTargetAi(item.targetAi);
    setMasterPrompt(item.masterPrompt);
    setErrorMessage(null);
    setSufficiencyNotice(null);
    setShowHistory(false);
    setStep("result");
  };

  const handleCopyHistory = async (item: PromptHistoryItem) => {
    try {
      await copyTextSafe(item.masterPrompt);
      setCopiedHistoryId(item.id);
      setTimeout(() => setCopiedHistoryId(null), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDeleteHistory = (id: string) => {
    setHistory((prev) => {
      const next = prev.filter((item) => item.id !== id);
      try {
        window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  return (
    <div className="relative max-w-4xl mx-auto px-4 sm:px-6 space-y-5">
      {/* Focused Single-Row Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-border pb-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Miễn phí 100%</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Master Prompt Generator
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Gõ 1 câu ngắn ➔ Điền nhanh vài dữ kiện trên cùng 1 bảng ➔ Xuất Prompt chuẩn để dùng ngay.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowHistory((prev) => !prev)}
          className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer shrink-0 self-start sm:self-auto ${
            showHistory
              ? "border-blue-500/50 bg-blue-600/10 text-blue-600 dark:text-blue-400"
              : "border-border bg-card text-foreground hover:bg-secondary/70"
          }`}
        >
          <History className="h-3.5 w-3.5 text-emerald-500" />
          <span>Lịch sử ({history.length})</span>
        </button>
      </header>

      {/* On-demand History Drawer (Hidden unless user opens it) */}
      {showHistory && (
        <section className="rounded-2xl border border-border bg-card p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs sm:text-sm font-bold text-foreground">
              Lịch sử Master Prompt đã tạo
            </h2>
            <button
              type="button"
              onClick={() => setShowHistory(false)}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer"
              aria-label="Đóng lịch sử"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {history.length === 0 ? (
            <p className="text-xs text-muted-foreground py-3">
              Chưa có prompt nào được lưu trên trình duyệt này.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[280px] overflow-y-auto pr-1">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-border bg-secondary/25 p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleLoadHistory(item)}
                      className="text-left text-xs font-semibold text-foreground hover:text-blue-600 dark:hover:text-blue-400 line-clamp-2 cursor-pointer"
                    >
                      {item.prompt}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteHistory(item.id)}
                      className="p-1 text-muted-foreground hover:text-rose-500 cursor-pointer shrink-0"
                      title="Xóa"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      {item.category} · {item.targetAi}
                    </span>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleLoadHistory(item)}
                        className="font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        Mở lại
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyHistory(item)}
                        className="inline-flex items-center gap-1 font-medium text-foreground hover:text-blue-500 cursor-pointer"
                      >
                        {copiedHistoryId === item.id ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-500" />
                            <span className="text-emerald-500">Đã chép</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Alerts */}
      {sufficiencyNotice && (
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          {sufficiencyNotice}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs font-medium text-rose-600 dark:text-rose-400"
        >
          {errorMessage}
        </div>
      )}

      {/* Main Step View */}
      {step === "input" &&
        (isLoading ? (
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
            <AnalyzingStep
              prompt={prompt}
              category={category}
              targetAi={targetAi}
            />
          </div>
        ) : (
          <PromptInputStep
            prompt={prompt}
            category={category}
            formatType={formatType}
            targetAi={targetAi}
            promptLanguage={promptLanguage}
            depth={depth}
            onPromptChange={setPrompt}
            onCategoryChange={setCategory}
            onFormatTypeChange={setFormatType}
            onTargetAiChange={setTargetAi}
            onPromptLanguageChange={setPromptLanguage}
            onDepthChange={setDepth}
            onSubmit={handleAnalyze}
            onQuickGenerate={() => handleGenerate({})}
            isLoading={isLoading}
          />
        ))}

      {step === "clarify" && (
        <div className="rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-sm">
          <ClarifyStep
            prompt={prompt}
            category={category}
            questions={questions}
            answers={answers}
            onAnswerChange={handleAnswerChange}
            onSubmit={() => handleGenerate()}
            onSkip={() => handleGenerate({})}
            onBack={() => setStep("input")}
            isLoading={isLoading}
          />
        </div>
      )}

      {step === "result" && (
        <div className="rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-sm">
          <ResultStep
            prompt={prompt}
            category={category}
            targetAi={targetAi}
            masterPrompt={masterPrompt}
            isStreaming={isStreaming}
            hasError={Boolean(errorMessage)}
            onRetry={() => handleGenerate()}
            onReset={handleReset}
            onUpdateMasterPrompt={setMasterPrompt}
          />
        </div>
      )}

      <CodexCtaBanner />
    </div>
  );
}
