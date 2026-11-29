import { describe, it, expect, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import PromptInputStep from "@/components/prompt-master/PromptInputStep";
import ClarifyStep from "@/components/prompt-master/ClarifyStep";
import ClarifyModal from "@/components/prompt-master/ClarifyModal";
import AnalyzingStep from "@/components/prompt-master/AnalyzingStep";
import ResultStep from "@/components/prompt-master/ResultStep";
import CodexCtaBanner from "@/components/prompt-master/CodexCtaBanner";

describe("Prompt Master UI Sub-Components", () => {
  it("renders CodexCtaBanner with link to /codex", () => {
    const html = renderToStaticMarkup(React.createElement(CodexCtaBanner));
    expect(html).toContain("/codex");
    expect(html).toContain("Codex");
    expect(html).toContain("Nạp Codex API Credit");
  });

  it("renders PromptInputStep with textarea and category options", () => {
    const html = renderToStaticMarkup(
      React.createElement(PromptInputStep, {
        prompt: "tạo auth nextjs",
        category: "coding",
        onPromptChange: vi.fn(),
        onCategoryChange: vi.fn(),
        onSubmit: vi.fn(),
        isLoading: false,
      })
    );
    expect(html).toContain("tạo auth nextjs");
    expect(html).toContain("Nâng cấp Prompt");
    expect(html).toContain("Lập trình &amp; Cursor Rules");
  });

  it("renders ClarifyStep with questions and options", () => {
    const mockQuestions = [
      {
        id: "q1",
        question: "Chọn cơ sở dữ liệu?",
        options: ["PostgreSQL", "MongoDB", "SQLite"],
      },
    ];

    const html = renderToStaticMarkup(
      React.createElement(ClarifyStep, {
        prompt: "tạo auth nextjs",
        category: "coding",
        questions: mockQuestions,
        answers: { q1: "PostgreSQL" },
        onAnswerChange: vi.fn(),
        onSubmit: vi.fn(),
        onSkip: vi.fn(),
        onBack: vi.fn(),
        isLoading: false,
      })
    );
    expect(html).toContain("Chọn cơ sở dữ liệu?");
    expect(html).toContain("PostgreSQL");
    expect(html).toContain("Tạo Master Prompt");
    expect(html).toContain("Bỏ qua &amp; Tạo ngay");
  });

  it("renders ResultStep with copy, download, and prompt display", () => {
    const html = renderToStaticMarkup(
      React.createElement(ResultStep, {
        prompt: "tạo auth nextjs",
        masterPrompt: "# Master Prompt Content",
        isStreaming: false,
        onReset: vi.fn(),
      })
    );
    expect(html).toContain("# Master Prompt Content");
    expect(html).toContain("Sao chép 1-Click");
    expect(html).toContain("Tải .md");
  });

  it("marks interrupted output as incomplete and offers retry without enabling export", () => {
    const html = renderToStaticMarkup(React.createElement(ResultStep, {
      prompt: "tạo website", masterPrompt: "partial", isStreaming: false,
      hasError: true, onRetry: vi.fn(), onReset: vi.fn(),
    }));
    expect(html).toContain("Master Prompt chưa hoàn tất");
    expect(html).toContain("Thử lại");
    expect(html).not.toContain("sẵn sàng copy");
    const buttons = html.match(/<button\b[^>]*>[\s\S]*?<\/button>/g) || [];
    expect(buttons.find((button) => button.includes("Sao chép 1-Click"))).toContain('disabled=""');
    expect(buttons.find((button) => button.includes("Tải .md"))).toContain('disabled=""');
  });

  it("renders ClarifyModal popup with sequential progress and options", () => {
    const mockQuestions = [
      {
        id: "tech_stack",
        question: "Bạn muốn dùng stack nào?",
        options: ["Next.js 14", "Remix"],
      },
      {
        id: "db_type",
        question: "Cơ sở dữ liệu ưu tiên?",
        options: ["PostgreSQL", "MySQL"],
      },
    ];

    const html = renderToStaticMarkup(
      React.createElement(ClarifyModal, {
        isOpen: true,
        prompt: "làm web bán hàng",
        category: "coding",
        questions: mockQuestions,
        answers: {},
        onAnswerChange: vi.fn(),
        onSubmit: vi.fn(),
        onSkipAll: vi.fn(),
        onClose: vi.fn(),
        isLoading: false,
      })
    );
    expect(html).toContain("Xác nhận thông tin");
    expect(html).toContain("Bạn muốn dùng stack nào?");
    expect(html).toContain("Next.js 14");
    expect(html).toContain("Bỏ qua tất cả");
    expect(html).toContain("Tiếp tục");
  });

  it("renders AnalyzingStep with calm spinner and prompt quote", () => {
    const html = renderToStaticMarkup(
      React.createElement(AnalyzingStep, {
        prompt: "làm bot telegram bán thẻ",
        category: "coding",
        targetAi: "chatgpt",
      })
    );
    expect(html).toContain("Đang phân tích ý tưởng của bạn...");
    expect(html).toContain("làm bot telegram bán thẻ");
  });

  it("uses dynamic category headers in ClarifyStep and eliminates native <select> double arrows in PromptInputStep", () => {
    const marketingClarify = renderToStaticMarkup(
      React.createElement(ClarifyStep, {
        prompt: "kịch bản tiktok",
        category: "marketing",
        questions: [
          {
            id: "audience",
            question: "Tệp khách hàng chính?",
            options: ["Mẹ bỉm", "Nhân viên văn phòng", "Sinh viên"],
          },
        ],
        answers: {},
        onAnswerChange: vi.fn(),
        onSubmit: vi.fn(),
        onSkip: vi.fn(),
        onBack: vi.fn(),
        isLoading: false,
      })
    );
    expect(marketingClarify).toContain("Chốt chân dung khách hàng");
    expect(marketingClarify).toContain("sm:grid-cols-3");
    expect(marketingClarify).not.toContain("mắt xích kỹ thuật");

    const inputHtml = renderToStaticMarkup(
      React.createElement(PromptInputStep, {
        prompt: "",
        category: "auto",
        onPromptChange: vi.fn(),
        onCategoryChange: vi.fn(),
        onTargetAiChange: vi.fn(),
        onPromptLanguageChange: vi.fn(),
        onDepthChange: vi.fn(),
        onSubmit: vi.fn(),
        isLoading: false,
      })
    );
    expect(inputHtml).not.toContain("<select");
    expect(inputHtml).toContain("Thuần Việt");
    expect(inputHtml).toContain("Chuyên sâu");
    expect(inputHtml).toContain('aria-expanded="false"');

    // ClarifyStep renders ALL questions together on one screen with inline custom fields
    const multiClarify = renderToStaticMarkup(
      React.createElement(ClarifyStep, {
        prompt: "bán khóa học",
        category: "marketing",
        questions: [
          { id: "q1", question: "Câu hỏi 1?", options: ["A", "B", "C"] },
          { id: "q2", question: "Câu hỏi 2?", options: ["X", "Y"] },
        ],
        answers: {},
        onAnswerChange: vi.fn(),
        onSubmit: vi.fn(),
        onSkip: vi.fn(),
        onBack: vi.fn(),
        isLoading: false,
      })
    );
    expect(multiClarify).toContain("Câu hỏi 1?");
    expect(multiClarify).toContain("Câu hỏi 2?");
  });
});
