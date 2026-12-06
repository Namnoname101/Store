import { describe, expect, it } from "vitest";
import { STUDENT_PROMPTS, PROMPT_CATEGORY_META, interpolatePrompt, buildAiLaunchUrl } from "@/lib/tools/student-prompts";

describe("student prompt library", () => {
  it("contains at least ten unique prompts in each category with visual presets", () => {
    expect(STUDENT_PROMPTS.length).toBeGreaterThanOrEqual(60);
    expect(new Set(STUDENT_PROMPTS.map(p => p.id)).size).toBe(STUDENT_PROMPTS.length);
    for (const category of ["essay", "slides", "language", "coding", "career", "visual"] as const) {
      expect(PROMPT_CATEGORY_META[category].label).toBeTruthy();
      expect(STUDENT_PROMPTS.filter(p => p.category === category).length).toBeGreaterThanOrEqual(10);
    }
    expect(STUDENT_PROMPTS.filter(p => p.category === "visual").every(p => p.visualPreset)).toBe(true);
  });
  it("safely interpolates special replacement characters and uses fallbacks", () => {
    const vars = [{ key: "topic", label: "Đề tài", placeholder: "Đề tài" }, { key: "tone", label: "Giọng", placeholder: "Giọng", defaultValue: "rõ ràng" }];
    expect(interpolatePrompt("{{topic}} / {{topic}} / {{tone}}", { topic: "$& $$ $1", tone: " " }, vars)).toBe("$& $$ $1 / $& $$ $1 / rõ ràng");
    expect(interpolatePrompt("{{topic}}", { topic: "  " }, vars)).toBe("[Đề tài]");
    expect(interpolatePrompt("{{unknown}}", {}, vars)).toBe("{{unknown}}");
    expect(interpolatePrompt("{{a.b}} {{axb}}", { "a.b": "x" }, [{ key: "a.b", label: "A", placeholder: "A" }])).toBe("x {{axb}}");
  });
  it("encodes direct launch URLs", () => {
    const prompt = "Xin chào & 100%";
    expect(buildAiLaunchUrl("chatgpt", prompt)).toBe(`https://chatgpt.com/?q=${encodeURIComponent(prompt)}`);
    expect(buildAiLaunchUrl("claude", prompt)).toBe(`https://claude.ai/new?q=${encodeURIComponent(prompt)}`);
    expect(buildAiLaunchUrl("gemini", prompt)).toBe("https://gemini.google.com/app");
  });
});

