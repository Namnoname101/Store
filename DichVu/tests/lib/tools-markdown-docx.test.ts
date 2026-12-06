import { describe, expect, it } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import { parseMarkdownAst, parseLatexToMathNodes, generateWordBlobFromMarkdown } from "../../src/lib/tools/markdown-to-docx";
import { generateCoverPageDocxBlob, VN_UNIVERSITIES } from "../../src/lib/tools/cover-page-docx";

describe("student DOCX tools", () => {
  it("parses markdown blocks, inline styles and math", () => {
    const blocks = parseMarkdownAst('# Heading\n\n**bold** *italic* $E = mc^2$\n\n| A | B |\n|---|---|\n| x | y |\n\n- one\n- two\n\n1. first\n2) second\n\n$$\\frac{\\sqrt{x^2 + 1}}{n}$$');
    expect(blocks.map(b => b.type)).toEqual(["heading", "paragraph", "table", "bullet", "ordered", "mathBlock"]);
    const p = blocks[1];
    if (p.type !== "paragraph") throw new Error("missing paragraph");
    expect(p.segments.filter(s => s.type !== "text").map(s => s.type)).toEqual(["bold", "italic", "inlineMath"]);
    expect(parseLatexToMathNodes('\\frac{\\sqrt{x^2 + 1}}{n}')[0]).toMatchObject({type: "frac", num: [{type: "sqrt"}]});
  });
  it("guards currency and handles malformed math", () => {
    for (const text of ['Giá chỉ $100 và $200 mỗi tháng', '$50/tháng']) {
      const block = parseMarkdownAst(text)[0];
      expect(block.type).toBe("paragraph");
      if (block.type === "paragraph") expect(block.segments.every(s => s.type === "text")).toBe(true);
    }
    expect(() => parseLatexToMathNodes('\\frac{a')).not.toThrow();
    expect(() => parseMarkdownAst('$$\\frac{a')).not.toThrow();
  });
  it("handles nested scripts, roots, operators, display delimiters and fences", () => {
    expect(parseLatexToMathNodes('x_{i}^{2}')[0]).toMatchObject({type:'subsup'});
    expect(parseLatexToMathNodes('\\sqrt[3]{x}')[0]).toMatchObject({type:'sqrt',degree:[{type:'run',text:'3'}]});
    expect(parseLatexToMathNodes('\\sum_{i=1}^{n}')[0]).toMatchObject({type:'sum',sub:expect.any(Array),sup:expect.any(Array)});
    expect(parseLatexToMathNodes('\\int_{0}^{1}')[0]).toMatchObject({type:'int'});
    expect(parseMarkdownAst('\\[x^2\\]\n\n```ts\nconst x = 1;\n```\n\n---').map(b => b.type)).toEqual(['mathBlock','code','hr']);
  });
  it("writes valid DOCX with native Word equations", async () => {
    const blob = await generateWordBlobFromMarkdown('Formula $E = mc^2$\n\n$$\\frac{a}{b}$$');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(blob.size).toBeGreaterThan(1500);
    expect(Array.from(bytes.slice(0, 2))).toEqual([80, 75]);
    expect(strFromU8(unzipSync(bytes)['word/document.xml'])).toContain('<m:oMath');
  });
  it("writes a Vietnamese cover page", async () => {
    expect(VN_UNIVERSITIES.length).toBeGreaterThanOrEqual(11);
    const p = VN_UNIVERSITIES[0];
    const blob = await generateCoverPageDocxBlob({ ministry:p.ministry, university:p.university, faculty:'KHOA CÔNG NGHỆ', docType:'BÁO CÁO', topicTitle:'Đề tài', courseName:'Môn học', instructorName:'Giảng viên', students:[{name:'Nguyễn An',studentId:'123'}], className:'A1', location:p.defaultLocation, dateText:'2026', borderStyle:'double' });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(blob.size).toBeGreaterThan(1500);
    expect(Array.from(bytes.slice(0,2))).toEqual([80,75]);
    expect(strFromU8(unzipSync(bytes)['word/document.xml'])).toContain('pgBorders');
  });
});

