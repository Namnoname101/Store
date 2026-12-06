import { describe, expect, it } from "vitest";
import { scanAiCliches } from "@/lib/tools/humanize-scanner";

describe("scanAiCliches", () => {
  it("finds Vietnamese and English phrases with accurate, non-overlapping spans", () => {
    const text = "Trong bối cảnh hiện nay, không thể phủ nhận rằng ta cần delve into dữ liệu. Tóm lại, có thể thấy điều này.";
    const result = scanAiCliches(text);
    expect(result.matches.length).toBeGreaterThanOrEqual(4);
    result.matches.forEach((match, i) => {
      expect(text.slice(match.start, match.end).toLowerCase()).toBe(match.phrase.toLowerCase());
      if (i) expect(match.start).toBeGreaterThanOrEqual(result.matches[i - 1].end);
      expect(match.suggestion).toBeTruthy();
    });
  });
  it("scores density and counts words", () => {
    expect(scanAiCliches("")).toMatchObject({ score: 0, level: "low", wordCount: 0 });
    expect(scanAiCliches("nhìn chung").level).toBe("high");
    const result = scanAiCliches("nhìn chung " + "từ ".repeat(35));
    expect(result.level).toBe("medium");
    expect(result.wordCount).toBe(37);
  });
  it("recognizes the two-part Vietnamese construction", () => {
    expect(scanAiCliches("Không chỉ học mà còn làm.").matches[0]?.phrase).toBe("Không chỉ học mà còn");
  });
});
