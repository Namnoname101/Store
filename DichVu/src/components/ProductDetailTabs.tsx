"use client";

import { useState } from "react";
import { copyTextSafe } from "@/lib/clipboard";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  BookOpen,
  Code2,
  ShieldCheck,
  CheckCircle2,
  Copy,
  Check,
  ExternalLink,
  HelpCircle,
  Terminal,
  AlertTriangle,
  XCircle,
} from "lucide-react";
import CodexApiGuideHub from "@/components/CodexApiGuideHub";
import { AI_FRONTIER_MODELS } from "@/lib/constants/ai-models";
import { SPRING_SNAPPY } from "@/components/motion/MotionPrimitives";

export interface ProductDetailTabsProps {
  product: {
    id: string;
    title: string;
    slug: string;
    description: string;
    price: number;
    originalPrice?: number | null;
    type: string;
    category?: {
      name: string;
      slug: string;
    };
  };
  guide?: {
    title: string;
    steps?: Array<string | { text: string; image?: string; caption?: string }>;
    note?: string;
  } | null;
  isCodex?: boolean;
  isClaude?: boolean;
  isApiKeyProduct?: boolean;
  isChatGPT?: boolean;
  isChatGPTBHF?: boolean;
}

export default function ProductDetailTabs({
  product,
  guide,
  isCodex = false,
  isClaude = false,
  isApiKeyProduct = false,
  isChatGPT = false,
  isChatGPTBHF = false,
}: ProductDetailTabsProps) {
  const hasGuideSteps = Boolean(guide && guide.steps && guide.steps.length > 0);
  const [activeTab, setActiveTab] = useState<"info" | "guide" | "api">("info");
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);
  const [activeSnippetLang, setActiveSnippetLang] = useState<"curl" | "python" | "typescript">("curl");

  const slugLower = (product.slug || "").toLowerCase();
  const titleLower = (product.title || "").toLowerCase();

  const isChatGPTFree = slugLower.includes("free") || titleLower.includes("free") || slugLower.includes("verify-phone");
  const isChatGPTBusiness = slugLower.includes("business") || titleLower.includes("business") || slugLower.includes("slot");
  const isChatGPTRealBHF = (isChatGPTBHF || slugLower.includes("bhf") || titleLower.includes("bhf")) && !isChatGPTBusiness && !isChatGPTFree;
  const isChatGPTKBH =
    isChatGPT &&
    !isChatGPTFree &&
    !isChatGPTBusiness &&
    !isChatGPTRealBHF &&
    (slugLower.includes("kbh") || titleLower.includes("kbh") || titleLower.includes("trải nghiệm"));
  const isChatGPTReal24H = isChatGPT && !isChatGPTFree && !isChatGPTBusiness && !isChatGPTRealBHF && !isChatGPTKBH;

  const isCapCut = slugLower.includes("capcut") || titleLower.includes("capcut");
  const isCapCut7D = isCapCut && (slugLower.includes("7-ngay") || titleLower.includes("7 day") || titleLower.includes("7 ngày"));
  const isCapCut6M = isCapCut && (slugLower.includes("6-thang") || titleLower.includes("6 tháng"));
  const isMeitu = slugLower.includes("meitu") || titleLower.includes("meitu");
  const isMeitu30D =
    isMeitu &&
    (slugLower.includes("1-thang") ||
      slugLower.includes("30-ngay") ||
      titleLower.includes("1 tháng") ||
      titleLower.includes("30 ngày"));
  const isMeitu1Nam =
    isMeitu &&
    (slugLower.includes("1-nam") ||
      slugLower.includes("12-thang") ||
      titleLower.includes("1 năm") ||
      titleLower.includes("3 thiết bị"));
  const isWink30D =
    (slugLower.includes("wink") || titleLower.includes("wink")) &&
    (slugLower.includes("30-ngay") || slugLower.includes("1-thang") || titleLower.includes("30 ngày") || titleLower.includes("1 tháng"));
  const isSingleDeviceApp =
    (isCapCut && !isCapCut6M) ||
    (isMeitu && !isMeitu1Nam) ||
    slugLower.includes("wink") ||
    slugLower.includes("xingtu");
  const singleDeviceAppName = isCapCut
    ? `CapCut Pro (${isCapCut7D ? "7 ngày" : "30 ngày"})`
    : slugLower.includes("xingtu")
    ? "Xingtu VIP (30 ngày)"
    : isMeitu
    ? `Meitu VIP+ (${isMeitu30D ? "30 ngày" : "7 ngày"})`
    : slugLower.includes("wink-vip-90-ngay")
    ? "Wink VIP+ (90 ngày)"
    : isWink30D
    ? "Wink VIP+ (30 ngày - iOS)"
    : "Wink VIP+ (7 ngày)";

  const isDeepSeekApi =
    isApiKeyProduct &&
    (slugLower.includes("deepseek") || titleLower.includes("deepseek"));
  const isGrokApi =
    isApiKeyProduct &&
    (slugLower.includes("grok") || titleLower.includes("grok"));
  const isVibiTopApi = isDeepSeekApi || isGrokApi;
  const apiBaseUrl = isVibiTopApi
    ? "https://vibi.top/v1"
    : "https://daitruongstore.fly.dev/v1";

  const handleCopy = (id: string, text: string) => {
    copyTextSafe(text);
    setCopiedSnippet(id);
    setTimeout(() => {
      setCopiedSnippet(null);
    }, 2000);
  };

  const defaultModel = isCodex
    ? AI_FRONTIER_MODELS.openai.defaultModelId
    : isDeepSeekApi
    ? "deepseek-v4-1-flash"
    : isGrokApi
    ? "grok-4.7"
    : "claude-sonnet-5-5";

  const codeSnippets = {
    curl: `curl ${apiBaseUrl}/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer sk-your-api-key" \\
  -d '{
    "model": "${defaultModel}",
    "messages": [{"role": "user", "content": "Hello!"}]
  }'`,
    python: `from openai import OpenAI

client = OpenAI(
    base_url="${apiBaseUrl}",
    api_key="sk-your-api-key"
)

res = client.chat.completions.create(
    model="${defaultModel}",
    messages=[{"role": "user", "content": "Hello!"}]
)
print(res.choices[0].message.content)`,
    typescript: `import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "${apiBaseUrl}",
  apiKey: "sk-your-api-key",
});

const res = await client.chat.completions.create({
  model: "${defaultModel}",
  messages: [{ role: "user", content: "Hello!" }],
});
console.log(res.choices[0].message.content);`,
  };

  return (
    <div className="w-full space-y-5">
      {/* Clean Contextual Tab Bar with Monochrome Framer Motion Indicator */}
      <div
        role="tablist"
        aria-label="Thông tin sản phẩm"
        className="flex flex-wrap sm:flex-nowrap items-center gap-1 p-1 rounded-xl border border-border bg-secondary/50"
      >
        <button
          id="tab-info"
          type="button"
          role="tab"
          aria-selected={activeTab === "info"}
          aria-controls="tabpanel-info"
          onClick={() => setActiveTab("info")}
          className={`relative z-10 flex-1 min-h-[44px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-2 rounded-lg text-[11.5px] sm:text-sm font-semibold flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === "info"
              ? "text-background"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {activeTab === "info" && (
            <motion.span
              layoutId="product-detail-tab-bg"
              transition={SPRING_SNAPPY}
              className="absolute inset-0 rounded-lg bg-foreground -z-10"
            />
          )}
          <BookOpen className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
          <span>Chi tiết &amp; Lưu ý</span>
        </button>

        {hasGuideSteps && (
          <button
            id="tab-guide"
            type="button"
            role="tab"
            aria-selected={activeTab === "guide"}
            aria-controls="tabpanel-guide"
            onClick={() => setActiveTab("guide")}
            className={`relative z-10 flex-1 min-h-[44px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-2 rounded-lg text-[11.5px] sm:text-sm font-semibold flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === "guide"
                ? "text-background"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {activeTab === "guide" && (
              <motion.span
                layoutId="product-detail-tab-bg"
                transition={SPRING_SNAPPY}
                className="absolute inset-0 rounded-lg bg-foreground -z-10"
              />
            )}
            <HelpCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
            <span>Hướng dẫn sử dụng</span>
          </button>
        )}

        {isApiKeyProduct && (
          <button
            id="tab-api"
            type="button"
            role="tab"
            aria-selected={activeTab === "api"}
            aria-controls="tabpanel-api"
            onClick={() => setActiveTab("api")}
            className={`relative z-10 flex-1 min-h-[44px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-2 rounded-lg text-[11.5px] sm:text-sm font-semibold flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === "api"
                ? "text-background"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {activeTab === "api" && (
              <motion.span
                layoutId="product-detail-tab-bg"
                transition={SPRING_SNAPPY}
                className="absolute inset-0 rounded-lg bg-foreground -z-10"
              />
            )}
            <Code2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
            <span>Kết nối API</span>
          </button>
        )}
      </div>

      {/* TAB 1: Chi tiết & Lưu ý */}
      {activeTab === "info" && (
        <div
          id="tabpanel-info"
          role="tabpanel"
          aria-labelledby="tab-info"
          className="space-y-4 animate-in fade-in duration-150"
        >
          {/* 1. Main Product Description (Single Clean Card) */}
          <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
            <h2 className="text-sm font-bold text-foreground mb-3">
              Thông tin gói dịch vụ
            </h2>
            <div className="text-muted-foreground text-sm leading-relaxed whitespace-pre-line">
              {product.description}
            </div>
          </div>

          {/* 2. Product-Specific Crucial Rule (Only shown if the product has strict rules) */}
          {isSingleDeviceApp && (
            <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4 sm:p-5 space-y-2">
              <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-bold text-xs sm:text-sm">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>Quy định bảo hành {singleDeviceAppName}</span>
              </div>
              <ul className="text-xs sm:text-sm text-muted-foreground space-y-1.5 list-disc list-inside">
                <li>Chỉ đăng nhập trên <strong>1 thiết bị duy nhất</strong>.</li>
                <li>Không bấm đăng xuất (Logout) và không xóa ứng dụng trong thời gian sử dụng.</li>
                <li>Bảo hành 1 đổi 1 suốt thời hạn nếu mất VIP / Pro khi dùng đúng quy định trên.</li>
              </ul>
            </div>
          )}

          {isChatGPT && (
            <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-primary" />
                  <span>Quy định bảo hành gói này</span>
                </h3>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
                  {isChatGPTFree
                    ? "Bảo hành đăng nhập 24H"
                    : isChatGPTBusiness || isChatGPTRealBHF
                    ? "Bảo hành 1 đổi 1 suốt 30 ngày"
                    : isChatGPTKBH
                    ? "Bao đăng nhập 1–2H (Gói KBH)"
                    : "Bảo hành đăng nhập 24H (Gói tiết kiệm)"}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 space-y-1.5">
                  <div className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Được đổi mới 1-1</span>
                  </div>
                  <p className="text-muted-foreground leading-relaxed">
                    {isChatGPTFree
                      ? "Tài khoản sai mật khẩu hoặc chưa xác minh SĐT quốc tế trong 24h đầu."
                      : isChatGPTBusiness || isChatGPTRealBHF
                      ? "Tài khoản mất Plus / lỗi Workspace hoặc không đăng nhập được trong suốt 30 ngày."
                      : isChatGPTKBH
                      ? "Tài khoản sai mật khẩu, lỗi 2FA hoặc chưa có Plus trong 1–2 giờ đầu kể từ lúc nhận."
                      : "Tài khoản sai mật khẩu hoặc chưa có Plus trong 24 giờ đầu kể từ lúc nhận."}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-destructive/20 bg-destructive/5 space-y-1.5">
                  <div className="font-bold text-destructive flex items-center gap-1.5">
                    <XCircle className="h-3.5 w-3.5" />
                    <span>Không áp dụng bảo hành</span>
                  </div>
                  <p className="text-muted-foreground leading-relaxed">
                    {isChatGPTBusiness
                      ? "Tự ý rời Workspace (Leave Workspace), đổi email hoặc can thiệp cài đặt thanh toán."
                      : isChatGPTKBH
                      ? "Tụt Plus sau khi đã đăng nhập thành công (gói KBH), bấm 'Continue with Google', hoặc vi phạm chính sách OpenAI."
                      : "Tự ý xóa mã bảo mật 2FA, đổi email gốc, hủy gói hoặc vi phạm chính sách OpenAI."}
                  </p>
                </div>
              </div>

              {(isChatGPTReal24H || isChatGPTKBH) && (
                <p className="text-xs text-muted-foreground pt-1">
                  Cần bảo hành trọn 30 ngày? Xem{" "}
                  <Link href="/products/chatgpt-plus-1-thang-bhf" className="text-primary font-semibold hover:underline">
                    Gói ChatGPT Plus Bảo Hành Full 30 Ngày
                  </Link>
                  .
                </p>
              )}
            </div>
          )}

          {/* Shortcut button to Guide tab if guide steps exist */}
          {hasGuideSteps && (
            <div className="rounded-xl border border-border bg-secondary/30 p-4 flex items-center justify-between gap-3">
              <div className="text-xs sm:text-sm text-foreground">
                <span className="font-semibold">Lần đầu sử dụng?</span>{" "}
                <span className="text-muted-foreground">Xem hướng dẫn từng bước kèm ảnh minh họa.</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("guide")}
                className="shrink-0 rounded-lg bg-card hover:bg-secondary border border-border px-3 py-2 text-xs font-semibold text-primary transition-colors"
              >
                Mở hướng dẫn →
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Hướng dẫn sử dụng từng bước */}
      {activeTab === "guide" && hasGuideSteps && guide && (
        <div
          id="tabpanel-guide"
          role="tabpanel"
          aria-labelledby="tab-guide"
          className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-5 animate-in fade-in duration-150"
        >
          <h2 className="text-sm sm:text-base font-bold text-foreground">
            {guide.title}
          </h2>

          <div className="space-y-4">
            {guide.steps?.map((stepItem, idx) => {
              const isObj = typeof stepItem === "object" && stepItem !== null;
              const text = isObj ? stepItem.text : String(stepItem);
              const image = isObj ? stepItem.image : undefined;
              const caption = isObj ? stepItem.caption : undefined;

              return (
                <div key={idx} className="space-y-2.5">
                  <div className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-mono font-bold text-xs mt-0.5">
                      {idx + 1}
                    </span>
                    <div className="text-sm text-foreground leading-relaxed pt-0.5">
                      {text}
                    </div>
                  </div>

                  {image && (
                    <div className="ml-9">
                      <img
                        src={image}
                        alt={caption || `Bước ${idx + 1}`}
                        className="rounded-xl border border-border max-w-md w-full object-cover"
                      />
                      {caption && (
                        <p className="mt-1 text-xs text-muted-foreground">{caption}</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {guide.note && (
            <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3.5 text-xs text-amber-700 dark:text-amber-300 leading-relaxed">
              <strong className="font-semibold">Lưu ý: </strong>
              {guide.note}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Kết nối API (Chỉ hiển thị cho sản phẩm API Key) */}
      {activeTab === "api" && isApiKeyProduct && (
        <div
          id="tabpanel-api"
          role="tabpanel"
          aria-labelledby="tab-api"
          className="space-y-4 animate-in fade-in duration-150"
        >
          {/* Quick Endpoint Info */}
          <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-foreground">
                Thông số kết nối nhanh (OpenAI Compatible)
              </h3>
              {isCodex && (
                <Link
                  href="/huong-dan/codex"
                  target="_blank"
                  className="text-xs text-primary hover:underline inline-flex items-center gap-1 font-semibold"
                >
                  <span>Tài liệu đầy đủ</span>
                  <ExternalLink className="h-3 w-3" />
                </Link>
              )}
              {isClaude && (
                <Link
                  href="/huong-dan/api-claude"
                  target="_blank"
                  className="text-xs text-primary hover:underline inline-flex items-center gap-1 font-semibold"
                >
                  <span>Hướng dẫn 5 nền tảng</span>
                  <ExternalLink className="h-3 w-3" />
                </Link>
              )}
              {isVibiTopApi && (
                <a
                  href="https://vibi.top/docs-setup/vi"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-primary hover:underline inline-flex items-center gap-1 font-semibold"
                >
                  <span>Tài liệu Vibi.top</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-secondary/50 border border-border flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-muted-foreground block text-xs">Base URL</span>
                  <code className="font-mono text-foreground font-bold truncate block">
                    {apiBaseUrl}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy("base-url", apiBaseUrl)}
                  className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
                  title="Sao chép Base URL"
                >
                  {copiedSnippet === "base-url" ? (
                    <Check className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
              </div>

              <div className="p-3 rounded-xl bg-secondary/50 border border-border">
                <span className="text-muted-foreground block text-xs">Authorization Header</span>
                <code className="font-mono text-foreground font-bold truncate block">
                  Bearer sk-your-api-key
                </code>
              </div>
            </div>

            {/* Supported Frontier AI Model Matrix (SSOT) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px] font-mono">
              <div className="rounded-xl border border-border bg-background/70 px-3 py-2">
                <span className="text-muted-foreground block">Anthropic</span>
                <span className="font-bold text-foreground">{AI_FRONTIER_MODELS.claude.latestGeneration}</span>
              </div>
              <div className="rounded-xl border border-border bg-background/70 px-3 py-2">
                <span className="text-muted-foreground block">OpenAI</span>
                <span className="font-bold text-foreground">{AI_FRONTIER_MODELS.openai.latestGeneration}</span>
              </div>
              <div className="rounded-xl border border-border bg-background/70 px-3 py-2">
                <span className="text-muted-foreground block">Google</span>
                <span className="font-bold text-foreground">{AI_FRONTIER_MODELS.gemini.latestGeneration}</span>
              </div>
            </div>
          </div>

          {/* Code Example */}
          <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-sm font-bold text-foreground">Code mẫu gọi API</span>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-secondary border border-border text-xs">
                {(["curl", "python", "typescript"] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setActiveSnippetLang(lang)}
                    className={`px-2.5 py-1 rounded-md font-mono font-semibold transition-all ${
                      activeSnippetLang === lang
                        ? "bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {lang === "curl" ? "cURL" : lang === "python" ? "Python" : "TypeScript"}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative rounded-xl border border-border bg-slate-950 p-4 font-mono text-xs text-slate-100 overflow-x-auto">
              <button
                type="button"
                onClick={() => handleCopy(`snippet-${activeSnippetLang}`, codeSnippets[activeSnippetLang])}
                className="absolute right-3 top-3 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors text-xs"
              >
                {copiedSnippet === `snippet-${activeSnippetLang}` ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-400">Đã chép</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Sao chép</span>
                  </>
                )}
              </button>
              <pre className="whitespace-pre overflow-x-auto leading-relaxed pt-1">
                <code>{codeSnippets[activeSnippetLang]}</code>
              </pre>
            </div>
          </div>

          {isCodex && (
            <div className="pt-1">
              <CodexApiGuideHub showKeyInput={false} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
