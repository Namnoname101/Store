export type AiClicheMatch = { phrase: string; start: number; end: number; suggestion: string };
export type HumanizeScanResult = { score: number; level: "low" | "medium" | "high"; wordCount: number; matches: AiClicheMatch[] };

const phrases: [string, string][] = [
  ["trong bối cảnh hiện nay", "Nêu thời gian hoặc hoàn cảnh cụ thể"],
  ["không thể phủ nhận rằng", "Nêu trực tiếp luận điểm"],
  ["tóm lại, có thể thấy", "Tóm tắt kết quả cụ thể"],
  ["đóng vai trò vô cùng quan trọng", "Giải thích tác động cụ thể"],
  ["một cách toàn diện", "Nêu các khía cạnh được xem xét"],
  ["mở ra nhiều cơ hội", "Chỉ rõ cơ hội nào"], ["mang lại nhiều lợi ích", "Nêu lợi ích cụ thể"],
  ["nhìn chung", "Đi thẳng vào nhận xét"], ["có thể nói rằng", "Nêu trực tiếp ý kiến"],
  ["đóng vai trò quan trọng", "Nêu vai trò cụ thể"], ["trong thời đại công nghệ", "Nêu bối cảnh cụ thể"],
  ["ngày càng trở nên quan trọng", "Giải thích điều gì thay đổi"], ["đáng chú ý là", "Nêu điều đáng chú ý"],
  ["điều này cho thấy rằng", "Nêu kết luận trực tiếp"], ["bên cạnh đó", "Dùng liên từ phù hợp"],
  ["hơn thế nữa", "Thêm dẫn chứng cụ thể"], ["tóm lại", "Tóm tắt kết quả"],
  ["trong thế giới hiện đại", "Nêu bối cảnh cụ thể"], ["không ngừng phát triển", "Mô tả thay đổi cụ thể"],
  ["đáp ứng nhu cầu ngày càng cao", "Nêu nhu cầu cụ thể"], ["tận dụng tối đa", "Nêu cách sử dụng"],
  ["một bước tiến vượt bậc", "Mô tả kết quả đo được"], ["góp phần nâng cao", "Nêu tác động cụ thể"],
  ["có ý nghĩa quan trọng", "Giải thích ý nghĩa"], ["trong bối cảnh đó", "Gọi tên hoàn cảnh"],
  ["delve into", "Dùng explore hoặc nêu hành động cụ thể"], ["in today's fast-paced world", "Nêu bối cảnh cụ thể"],
  ["tapestry", "Dùng từ mô tả trực tiếp"], ["in conclusion", "Tóm tắt kết quả"],
  ["it is worth noting that", "Nêu trực tiếp thông tin"], ["testament to", "Nêu bằng chứng"],
  ["moreover", "Dùng liên từ phù hợp"], ["furthermore", "Dùng liên từ phù hợp"],
  ["game-changer", "Mô tả thay đổi cụ thể"], ["landscape", "Gọi tên lĩnh vực"],
  ["in the realm of", "Dùng in hoặc gọi tên lĩnh vực"], ["a pivotal role", "Nêu vai trò cụ thể"],
  ["unlock the potential", "Nêu kết quả cụ thể"], ["in the ever-evolving", "Mô tả thay đổi cụ thể"],
  ["it is important to note", "Nêu trực tiếp thông tin"], ["a wide range of", "Nêu số lượng hoặc ví dụ"],
];

export function scanAiCliches(text: string): HumanizeScanResult {
  const candidates: AiClicheMatch[] = [];
  const patterns = phrases.map(([phrase, suggestion]) => ({ regex: new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "giu"), suggestion }));
  patterns.push({ regex: /không chỉ\s+[^.\n]{0,100}?mà còn/giu, suggestion: "Diễn đạt hai ý trực tiếp" });
  for (const { regex, suggestion } of patterns) {
    for (const match of text.matchAll(regex)) candidates.push({ phrase: match[0], start: match.index!, end: match.index! + match[0].length, suggestion });
  }
  candidates.sort((a, b) => a.start - b.start || b.end - a.end);
  const matches: AiClicheMatch[] = [];
  for (const candidate of candidates) if (!matches.length || candidate.start >= matches[matches.length - 1].end) matches.push(candidate);
  const wordCount = text.trim() ? text.trim().split(/\s+/u).length : 0;
  const score = wordCount ? Math.min(100, Math.round(matches.length * 1000 / wordCount)) : 0;
  return { score, level: score < 25 ? "low" : score < 60 ? "medium" : "high", wordCount, matches };
}
