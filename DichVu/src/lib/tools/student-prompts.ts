export type PromptCategoryId =
  | "essay"
  | "slides"
  | "language"
  | "coding"
  | "career"
  | "visual";

export type PromptVariable = {
  key: string;
  label: string;
  placeholder: string;
  defaultValue?: string;
};

export type VisualPreset = {
  gradient: string;
  accent: string;
  secondaryAccent?: string;
  badge: string;
  ratio: string;
  styleTag: string;
  pattern?: "grid" | "orb" | "isometric" | "studio" | "split" | "frames";
};

export type StudentPromptItem = {
  id: string;
  title: string;
  summary: string;
  category: PromptCategoryId;
  level: "Master" | "Thực chiến" | "Pro";
  targetModels: string[];
  template: string;
  variables: PromptVariable[];
  tags: string[];
  visualPreset?: VisualPreset;
};

export const PROMPT_CATEGORY_META: Record<
  PromptCategoryId,
  { label: string; description: string }
> = {
  essay: {
    label: "Tiểu luận & NCKH",
    description: "Khung đề cương, tổng quan tài liệu, phân tích mô hình và phản biện chuẩn đại học VN.",
  },
  slides: {
    label: "Slide & Phản biện",
    description: "Chuyển báo cáo thành slide gọn đẹp, kịch bản nói tự nhiên và luyện trả lời hội đồng.",
  },
  language: {
    label: "IELTS / TOEIC / Ngoại ngữ",
    description: "Chấm chữa chi tiết theo rubric giám khảo, nâng cấp từ vựng học thuật & luyện phản xạ.",
  },
  coding: {
    label: "Code & Đồ án IT",
    description: "Thiết kế kiến trúc, debug tận gốc, tối ưu SQL/Big-O, sinh test case và tài liệu SRS.",
  },
  career: {
    label: "CV & Thực tập",
    description: "Tối ưu CV chuẩn ATS theo JD, viết bullet STAR từ dự án môn học và luyện phỏng vấn 2 vòng.",
  },
  visual: {
    label: "Tạo Ảnh & Sáng Tạo AI",
    description: "Prompt tạo ảnh chuẩn Art Direction (ánh sáng, ống kính, bố cục, --ar) dùng thẳng cho AI tạo ảnh.",
  },
};

interface PromptBlueprint {
  id: string;
  title: string;
  summary: string;
  category: PromptCategoryId;
  level: "Master" | "Thực chiến" | "Pro";
  targetModels?: string[];
  role: string;
  contextLines: string[];
  steps: string[];
  rules: string[];
  outputFormat: string;
  variables: PromptVariable[];
  tags: string[];
  visualPreset?: VisualPreset;
  rawTemplate?: string;
}

function compileStructuredPrompt(bp: PromptBlueprint): string {
  if (bp.rawTemplate) return bp.rawTemplate;
  const ctx = bp.contextLines.map((l) => `- ${l}`).join("\n");
  const steps = bp.steps.map((s, i) => `${i + 1}. ${s}`).join("\n");
  const rules = bp.rules.map((r) => `- ${r}`).join("\n");
  return `# VAI TRÒ
${bp.role}

# BỐI CẢNH ĐẦU VÀO
${ctx}

# NHIỆM VỤ TỪNG BƯỚC
${steps}

# RÀNG BUỘC CHẤT LƯỢNG
${rules}

# ĐỊNH DẠNG ĐẦU RA
${bp.outputFormat}`;
}

const BLUEPRINTS: PromptBlueprint[] = [
  // =========================================================
  // 1. TIỂU LUẬN & NCKH (10 Master Prompts)
  // =========================================================
  {
    id: "essay-1",
    title: "Lập Đề Cương Tiểu Luận 3 Chương Chuẩn ĐH VN",
    summary: "Xây cấu trúc Chương 1–2–3 logic chặt chẽ, có câu hỏi nghiên cứu và phân bổ số trang hợp lý.",
    category: "essay",
    level: "Master",
    targetModels: ["GPT-6 / o3", "Gemini 4 Argon", "Claude 5.5"],
    role: "Bạn là Giảng viên hướng dẫn Nghiên cứu khoa học tại trường Đại học top đầu Việt Nam, chấm bài rất kỹ về tính logic giữa mục tiêu, phương pháp và kết quả.",
    contextLines: [
      "Môn học / Chuyên ngành: {{major}}",
      "Đề tài dự kiến: {{topic}}",
      "Độ dài yêu cầu: {{pages}} trang A4",
    ],
    steps: [
      "Đánh giá nhanh phạm vi đề tài: nếu quá rộng hãy đề xuất 2 hướng thu hẹp khả thi hơn cho sinh viên.",
      "Viết Phần Mở đầu gồm: Tính cấp thiết (3 ý), Mục tiêu nghiên cứu (tổng quát + 3 mục tiêu cụ thể), Đối tượng, Phạm vi không gian/thời gian và Phương pháp nghiên cứu.",
      "Lập đề cương chi tiết 3 Chương (Chương 1: Cơ sở lý luận & mô hình; Chương 2: Phân tích thực trạng & nguyên nhân; Chương 3: Giải pháp & kiến nghị), chia đến cấp mục 1.1.1 kèm ước lượng số trang từng mục.",
      "Chỉ rõ ở mỗi mục của Chương 2 sinh viên cần đi thu thập loại dữ liệu/số liệu thực tế nào.",
    ],
    rules: [
      "Tuyệt đối KHÔNG tự bịa số liệu thống kê hay trích dẫn báo cáo không có thật — chỗ cần số liệu hãy đánh dấu [CẦN TRA SỐ LIỆU: ...].",
      "Tránh văn phong sáo rỗng kiểu AI ('trong bối cảnh hiện nay', 'đóng vai trò vô cùng quan trọng').",
      "Tên các đề mục ngắn gọn, chuẩn học thuật Việt Nam, song song ngữ pháp.",
    ],
    outputFormat: "Trình bày bằng Markdown rõ ràng kèm bảng phân bổ số trang và danh sách 5 từ khóa tìm tài liệu trên Google Scholar (tiếng Việt + tiếng Anh).",
    variables: [
      { key: "major", label: "Môn học / Ngành", placeholder: "Ví dụ: Marketing số / Kinh tế vĩ mô / Luật Thương mại" },
      { key: "topic", label: "Đề tài tiểu luận", placeholder: "Ví dụ: Ảnh hưởng của TikTok Shop đến hành vi mua sắm bốc đồng của sinh viên Hà Nội" },
      { key: "pages", label: "Số trang yêu cầu", placeholder: "Ví dụ: 15-20", defaultValue: "15" },
    ],
    tags: ["Tiểu luận", "Đề cương 3 chương", "NCKH"],
  },
  {
    id: "essay-2",
    title: "Viết Phần Mở Đầu Theo Mô Hình Phễu CARS",
    summary: "Biến ý tưởng rời rạc thành phần Đặt vấn đề mạch lạc chuẩn bài báo khoa học quốc tế.",
    category: "essay",
    level: "Master",
    role: "Bạn là Biên tập viên tạp chí khoa học chuyên hướng dẫn sinh viên viết phần Introduction theo chuẩn CARS Model (Creating a Research Space của John Swales).",
    contextLines: [
      "Đề tài: {{topic}}",
      "Khoảng trống hoặc vấn đề thực tiễn muốn giải quyết: {{gap}}",
      "Giọng văn: {{tone}}",
    ],
    steps: [
      "Move 1 (Xác lập địa hạt): Nêu tầm quan trọng thực tiễn và học thuật của chủ đề trong 1 đoạn cô đọng.",
      "Move 2 (Xác lập khoảng trống): Chỉ ra hạn chế của các nghiên cứu hoặc thực trạng trước đó dẫn đến câu hỏi còn bỏ ngỏ.",
      "Move 3 (Chiếm lĩnh khoảng trống): Trình bày rõ mục đích bài viết, câu hỏi nghiên cứu cốt lõi và đóng góp dự kiến.",
      "Tạo thêm 3 phương án câu mở đầu (Hook) khác nhau để sinh viên lựa chọn.",
    ],
    rules: [
      "Câu văn trực diện, dùng động từ học thuật chính xác, độ dài câu ngắn–dài đan xen tự nhiên.",
      "Đánh dấu rõ vị trí sinh viên cần chèn trích dẫn thật bằng [Chèn trích dẫn tác giả, năm].",
    ],
    outputFormat: "Phần mở đầu hoàn chỉnh (~350–450 từ) + bảng giải thích cấu trúc 3 Move đã áp dụng.",
    variables: [
      { key: "topic", label: "Tên đề tài", placeholder: "Ví dụ: Chuyển đổi số trong doanh nghiệp SME ngành F&B tại TP.HCM" },
      { key: "gap", label: "Vấn đề / Khoảng trống nghiên cứu", placeholder: "Ví dụ: Nhiều bài nói về doanh nghiệp lớn nhưng ít phân tích rào cản chi phí của quán nhỏ" },
      { key: "tone", label: "Phong cách hành văn", placeholder: "Ví dụ: Học thuật khách quan, dễ đọc", defaultValue: "Học thuật tiếng Việt tự nhiên, sắc sảo" },
    ],
    tags: ["Mở đầu", "CARS Model", "Khóa luận"],
  },
  {
    id: "essay-3",
    title: "Ma Trận Tổng Quan Tài Liệu (Literature Review Matrix)",
    summary: "Tổng hợp các bài báo khoa học thành bảng so sánh phương pháp, kết quả và lỗ hổng nghiên cứu.",
    category: "essay",
    level: "Master",
    targetModels: ["Gemini 4 Argon", "Claude 5.5", "GPT-6 / o3"],
    role: "Bạn là Trợ lý Nghiên cứu học thuật chuyên tổng hợp Literature Review cho luận văn đại học và sau đại học.",
    contextLines: [
      "Chủ đề nghiên cứu: {{topic}}",
      "Nội dung tóm tắt / Abstract các bài báo tôi đã thu thập:\n{{abstracts}}",
    ],
    steps: [
      "Trích xuất từng bài báo vào bảng ma trận gồm các cột: Tác giả/Năm | Bối cảnh & Mẫu | Biến số / Mô hình | Phương pháp | Phát hiện chính | Hạn chế.",
      "Nhóm các bài báo thành 2–3 trường phái hoặc chủ đề tranh luận chính (không tóm tắt liệt kê từng bài rời rạc).",
      "Rút ra 2 khoảng trống nghiên cứu (Research Gaps) có thể dùng làm luận cứ cho Chương 1 của đề tài.",
      "Viết đoạn dẫn tổng hợp khoảng 250 từ liên kết các nghiên cứu theo mạch so sánh — đối chiếu.",
    ],
    rules: [
      "CHỈ sử dụng thông tin có trong văn bản tôi cung cấp; nếu bài nào thiếu cỡ mẫu hay phương pháp hãy ghi 'Không nêu trong trích đoạn'.",
      "Không bịa thêm bất kỳ tác giả hay tên tạp chí nào ngoài nguồn đầu vào.",
    ],
    outputFormat: "Bảng Markdown ma trận + phân tích nhóm chủ đề + đoạn văn tổng hợp học thuật.",
    variables: [
      { key: "topic", label: "Chủ đề nghiên cứu", placeholder: "Ví dụ: Ý định sử dụng ví điện tử của sinh viên Việt Nam" },
      { key: "abstracts", label: "Dán tóm tắt 2–5 bài báo gốc", placeholder: "Dán tên bài, tác giả, năm và phần Abstract/tóm tắt vào đây..." },
    ],
    tags: ["Literature Review", "Tổng quan", "Ma trận"],
  },
  {
    id: "essay-4",
    title: "Thiết Kế Bảng Hỏi Khảo Sát & Thang Đo Likert Chuẩn SPSS",
    summary: "Xây dựng câu hỏi khảo sát trung lập, chia theo từng biến nghiên cứu để chạy Cronbach's Alpha & EFA.",
    category: "essay",
    level: "Pro",
    role: "Bạn là Chuyên gia Phương pháp nghiên cứu định lượng (SPSS / SmartPLS), am hiểu cách thiết kế bảng hỏi tránh thiên lệch (bias) cho sinh viên kinh tế & xã hội.",
    contextLines: [
      "Đề tài & Mô hình nghiên cứu (ví dụ TAM, TPB, SERVQUAL...): {{model}}",
      "Các biến độc lập & biến phụ thuộc: {{variablesList}}",
      "Đối tượng khảo sát: {{respondents}}",
    ],
    steps: [
      "Thiết kế phần Thông tin nhân khẩu học gọn nhẹ (3–5 câu hỏi lọc đúng đối tượng, không hỏi thừa).",
      "Với mỗi biến trong mô hình, soạn 4–5 phát biểu quan sát (items) dùng thang đo Likert 5 mức độ, mã hóa rõ ký hiệu (VD: PU1, PU2...).",
      "Kiểm tra chéo để loại bỏ câu hỏi ghép 2 ý (double-barreled) hoặc câu hỏi dẫn dắt.",
      "Thêm lời mở đầu khảo sát lịch sự cam kết bảo mật thông tin người điền (phù hợp dán lên Google Forms).",
    ],
    rules: [
      "Mỗi câu hỏi chỉ đo đúng 1 khía cạnh, ngôn từ tiếng Việt đời thường dễ hiểu với đối tượng trả lời.",
      "Ghi chú rõ các biến nên kiểm tra độ tin cậy Cronbach's Alpha khi chạy pilot 30 mẫu.",
    ],
    outputFormat: "Bảng Markdown phân theo từng biến + đoạn mở đầu Google Forms sẵn dùng.",
    variables: [
      { key: "model", label: "Đề tài & Mô hình lý thuyết", placeholder: "Ví dụ: Ý định dùng AI học tập theo mô hình UTAUT" },
      { key: "variablesList", label: "Danh sách biến nghiên cứu", placeholder: "Ví dụ: Hiệu quả kỳ vọng, Dễ sử dụng, Ảnh hưởng xã hội -> Ý định sử dụng" },
      { key: "respondents", label: "Đối tượng khảo sát", placeholder: "Ví dụ: Sinh viên đại học năm 1–4 tại TP.HCM", defaultValue: "Sinh viên đại học tại Việt Nam" },
    ],
    tags: ["Khảo sát", "SPSS", "Likert", "Định lượng"],
  },
  {
    id: "essay-5",
    title: "Đọc Nhanh & Giải Phẫu Bài Báo Khoa Học Tiếng Anh (Q1/Scopus)",
    summary: "Bóc tách bài báo tiếng Anh dài hàng chục trang thành bản tóm tắt chiến lược đọc hiểu trong 3 phút.",
    category: "essay",
    level: "Thực chiến",
    targetModels: ["Gemini 4 Argon", "Claude 5.5"],
    role: "Bạn là Tiến sĩ hướng dẫn đọc báo khoa học, có khả năng chuyển hóa thuật ngữ hàn lâm tiếng Anh thành giải thích tiếng Việt sáng rõ mà vẫn giữ chuẩn xác học thuật.",
    contextLines: [
      "Mục tiêu đọc bài báo này của tôi: {{goal}}",
      "Nội dung bài báo / trích đoạn:\n{{paperText}}",
    ],
    steps: [
      "Tóm tắt cốt lõi trong 3 câu (Bài này giải quyết vấn đề gì? Bằng cách nào? Kết luận quan trọng nhất là gì?).",
      "Giải phẫu theo 6 mục: Câu hỏi nghiên cứu | Lý thuyết nền | Dữ liệu & Phương pháp | 3 Phát hiện chính (kèm con số gốc) | Hạn chế tác giả tự nhận | Điểm yếu phản biện thêm.",
      "Liệt kê 5–8 thuật ngữ chuyên ngành quan trọng trong bài (Tiếng Anh — Dịch chuẩn tiếng Việt — Giải thích 1 câu).",
      "Gợi ý 2 cách tôi có thể trích dẫn bài này vào bài tiểu luận của mình.",
    ],
    rules: [
      "Giữ nguyên các chỉ số thống kê (p-value, R², β, cỡ mẫu N) đúng như văn bản gốc.",
      "Không suy diễn những kết luận mà tác giả không chứng minh.",
    ],
    outputFormat: "Cấu trúc các thẻ tóm tắt rõ ràng kèm bảng thuật ngữ Anh–Việt.",
    variables: [
      { key: "goal", label: "Bạn đọc bài này để làm gì?", placeholder: "Ví dụ: Lấy lý thuyết nền cho Chương 1 khóa luận", defaultValue: "Hiểu nhanh để tổng hợp vào tiểu luận" },
      { key: "paperText", label: "Dán nội dung / Abstract bài báo", placeholder: "Dán đoạn văn tiếng Anh từ PDF bài báo vào đây..." },
    ],
    tags: ["Đọc PDF", "Scopus", "Tiếng Anh học thuật"],
  },
  {
    id: "essay-6",
    title: "Phản Biện & Vá Lỗ Hổng Lập Luận Bản Nháp Tiểu Luận",
    summary: "Nhờ 'giảng viên chấm bài khó tính' soi lỗi nhảy cóc logic, thiếu dẫn chứng và câu lan man trước khi nộp.",
    category: "essay",
    level: "Master",
    role: "Bạn là Giảng viên phản biện độc lập nổi tiếng chấm điểm khắt khe nhưng công tâm. Nhiệm vụ của bạn là giúp sinh viên nâng bài từ điểm B lên A+ trước hạn nộp.",
    contextLines: [
      "Tiêu chí chấm điểm (Rubric) của môn học: {{rubric}}",
      "Bản nháp đoạn văn / chương cần rà soát:\n{{draft}}",
    ],
    steps: [
      "Chấm điểm ước lượng từng tiêu chí trên thang 10 và chỉ ra 3 điểm mạnh nhất cần giữ.",
      "Soi lỗi lập luận: chỉ rõ từng câu bị khẳng định võ đoán (thiếu bằng chứng), nhảy cóc logic, lặp ý hoặc lệch trọng tâm đề bài.",
      "Chỉ ra những cụm từ mang văn phong máy móc / sáo rỗng dễ bị nghi dùng AI.",
      "Đề xuất phiên bản chỉnh sửa mẫu cho 2 đoạn yếu nhất để sinh viên thấy rõ sự khác biệt.",
    ],
    rules: [
      "Nhận xét thẳng thắn, chỉ rõ câu cụ thể trong bản nháp (trích nguyên văn đoạn lỗi).",
      "Giữ nguyên quan điểm chính của sinh viên, chỉ giúp sắc bén và thuyết phục hơn.",
    ],
    outputFormat: "Báo cáo chẩn đoán 4 phần + bảng 'Câu gốc → Vấn đề → Hướng sửa'.",
    variables: [
      { key: "rubric", label: "Yêu cầu / Tiêu chí chấm điểm", placeholder: "Ví dụ: Tính logic 30%, Dẫn chứng thực tế 40%, Trình bày học thuật 30%", defaultValue: "Lập luận chặt chẽ, có dẫn chứng, đúng trọng tâm, văn phong tự nhiên" },
      { key: "draft", label: "Dán bản nháp bài viết", placeholder: "Dán đoạn tiểu luận bạn đã viết vào đây..." },
    ],
    tags: ["Review bài", "Chữa tiểu luận", "Nâng điểm A"],
  },
  {
    id: "essay-7",
    title: "Xây Chương Giải Pháp & Kiến Nghị Khả Thi (Không Nói Suông)",
    summary: "Biến các giải pháp chung chung ('cần nâng cao nhận thức') thành kế hoạch hành động 5W1H có lộ trình & KPI.",
    category: "essay",
    level: "Thực chiến",
    role: "Bạn là Chuyên gia Tư vấn Chiến lược & Giảng viên hướng dẫn thực hành, cực kỳ dị ứng với những giải pháp sáo rỗng, thiếu tính khả thi.",
    contextLines: [
      "Đề tài & Tổ chức/Đối tượng áp dụng: {{subject}}",
      "Các nguyên nhân / điểm yếu đã phân tích ở Chương 2:\n{{rootCauses}}",
    ],
    steps: [
      "Ánh xạ trực tiếp 1-1: mỗi điểm yếu ở Chương 2 phải tương ứng với ít nhất 1 giải pháp cụ thể (tránh giải pháp không liên quan thực trạng).",
      "Triển khai từng giải pháp theo khung: Mục tiêu → Đối tượng thực hiện → Cách làm chi tiết (3 bước) → Nguồn lực/Chi phí dự kiến → Chỉ số đo lường (KPI) → Rủi ro & cách giảm thiểu.",
      "Chia lộ trình thực hiện thành Ngắn hạn (0–6 tháng), Trung hạn (6–18 tháng) và Dài hạn.",
    ],
    rules: [
      "CẤM dùng các cụm chung chung như 'tăng cường tuyên truyền', 'nâng cao chất lượng' nếu không nói rõ làm bằng kênh nào, tần suất bao nhiêu, ai chịu trách nhiệm.",
      "Phù hợp quy mô ngân sách thực tế tại Việt Nam.",
    ],
    outputFormat: "Cấu trúc Chương 3 chi tiết + bảng tóm tắt Ma trận Giải pháp – Nguyên nhân – KPI – Thời hạn.",
    variables: [
      { key: "subject", label: "Đối tượng / Doanh nghiệp / Phạm vi", placeholder: "Ví dụ: Doanh nghiệp thời trang nội địa quy mô vừa tại Việt Nam" },
      { key: "rootCauses", label: "3–5 hạn chế đã chỉ ra ở Chương 2", placeholder: "Ví dụ: 1. Tỷ lệ quay lại thấp; 2. Chi phí quảng cáo tăng cao; 3. CSKH sau bán chậm" },
    ],
    tags: ["Chương 3", "Giải pháp 5W1H", "KPI"],
  },
  {
    id: "essay-8",
    title: "Phân Tích Tình Huống (Case Study) Theo Khung SWOT / PESTEL / 5 Forces",
    summary: "Phân tích tình huống doanh nghiệp sâu sắc có liên kết chiến lược SO–WO–ST–WT thay vì chỉ liệt kê gạch đầu dòng.",
    category: "essay",
    level: "Thực chiến",
    role: "Bạn là Giảng viên môn Quản trị Chiến lược (MBA), chuyên hướng dẫn sinh viên giải Case Study doanh nghiệp theo tư duy tư vấn (MECE).",
    contextLines: [
      "Doanh nghiệp / Tình huống: {{company}}",
      "Khung phân tích muốn dùng: {{framework}}",
      "Dữ kiện đề bài cung cấp:\n{{caseData}}",
    ],
    steps: [
      "Tóm tắt vấn đề cốt lõi (Core Problem Statement) trong đúng 2 câu.",
      "Phân tích đầy đủ từng yếu tố của khung đã chọn dựa trên dữ kiện đề bài, đánh dấu rõ chỗ nào là giả định cần tìm thêm số liệu.",
      "Nếu dùng SWOT: xây dựng thêm Ma trận kết hợp chiến lược (SO, WO, ST, WT) để chọn ra 2 chiến lược ưu tiên nhất.",
      "Đánh giá mức độ ưu tiên theo 2 trục: Tác động (Impact) × Khả thi (Feasibility).",
    ],
    rules: [
      "Áp dụng nguyên tắc MECE (không trùng lặp, không bỏ sót ý lớn).",
      "Mỗi luận điểm phải gắn với hệ quả kinh doanh cụ thể (doanh thu, biên lợi nhuận, thị phần, rủi ro).",
    ],
    outputFormat: "Báo cáo phân tích Case Study có bảng ma trận chiến lược sẵn dán vào Word/Slide.",
    variables: [
      { key: "company", label: "Doanh nghiệp / Case Study", placeholder: "Ví dụ: Highlands Coffee đối mặt cạnh tranh từ chuỗi trà sữa và cà phê giá rẻ" },
      { key: "framework", label: "Mô hình phân tích", placeholder: "Ví dụ: SWOT + Ma trận TOWS, hoặc Porter's 5 Forces", defaultValue: "SWOT kết hợp Ma trận TOWS" },
      { key: "caseData", label: "Dữ kiện / Bối cảnh bài tập", placeholder: "Dán đề bài hoặc các thông tin chính của tình huống..." },
    ],
    tags: ["Case Study", "SWOT", "PESTEL", "Quản trị"],
  },
  {
    id: "essay-9",
    title: "Chuyển Ghi Chú Thô Thành Đoạn Văn Học Thuật (Anti-AI Tone)",
    summary: "Biến gạch đầu dòng ý tưởng của bạn thành đoạn văn tiểu luận trôi chảy, tự nhiên như sinh viên giỏi tự viết.",
    category: "essay",
    level: "Pro",
    role: "Bạn là Biên tập viên học thuật tiếng Việt, chuyên nâng cấp bản nháp của sinh viên sao cho chặt chẽ, mạch lạc mà vẫn giữ trọn giọng văn người viết tự nhiên.",
    contextLines: [
      "Chủ đề đoạn văn: {{topic}}",
      "Gạch đầu dòng ý tưởng & nguồn của tôi:\n{{notes}}",
    ],
    steps: [
      "Sắp xếp lại các ý theo cấu trúc đoạn học thuật PEEL (Point – Evidence – Explanation – Link).",
      "Viết thành 1–2 đoạn văn hoàn chỉnh, liên kết tự nhiên giữa các câu bằng quan hệ nhân quả hoặc đối lập (không lạm dụng từ nối cứng).",
      "Giữ nguyên 100% số liệu và trích dẫn từ ghi chú đầu vào.",
      "Gợi ý 1 câu chuyển ý mượt để nối sang mục tiếp theo.",
    ],
    rules: [
      "TUYỆT ĐỐI tránh các cụm 'mùi AI': 'Trong bối cảnh hiện nay', 'Không thể phủ nhận rằng', 'Tóm lại, có thể thấy', 'Đóng vai trò then chốt', 'Một cách toàn diện'.",
      "Trộn câu ngắn (10–15 từ) và câu trung bình (18–28 từ) để nhịp đọc tự nhiên.",
    ],
    outputFormat: "Đoạn văn hoàn chỉnh + danh sách ngắn 3 chỗ đã cải thiện về mạch logic.",
    variables: [
      { key: "topic", label: "Mục / Luận điểm đang viết", placeholder: "Ví dụ: Tác động của việc làm thêm quá 20h/tuần đến GPA sinh viên" },
      { key: "notes", label: "Gạch đầu dòng ý chính của bạn", placeholder: "Dán các ý bạn đã ghi chép, số liệu hoặc trích dẫn nguồn..." },
    ],
    tags: ["Viết học thuật", "PEEL", "Chống văn máy"],
  },
  {
    id: "essay-10",
    title: "Kiểm Toán Toàn Diện Khóa Luận Trước Giờ In Nộp",
    summary: "Checklist rà soát tính thống nhất giữa Tên đề tài – Mục tiêu – Kết quả – Kết luận & Trích dẫn.",
    category: "essay",
    level: "Master",
    role: "Bạn là Thư ký Hội đồng chấm Khóa luận tốt nghiệp, chuyên kiểm tra độ khớp logic và lỗi hình thức khiến sinh viên hay bị trừ điểm oan.",
    contextLines: [
      "Tên đề tài: {{topic}}",
      "Mục lục & Phần Kết luận bản nháp:\n{{tocAndConclusion}}",
    ],
    steps: [
      "Kiểm tra độ khớp 4 chiều: Tên đề tài ↔ Mục tiêu nghiên cứu ↔ Tên các chương/mục ↔ Kết luận (chỉ ra bất kỳ mục nào bị lạc đề hoặc hứa ở Mở đầu nhưng quên giải quyết ở Kết luận).",
      "Soát lỗi đặt tên đề mục (trùng lặp, quá dài, mất cân đối tỷ trọng giữa 3 chương).",
      "Tạo Checklist 10 hạng mục cuối cùng sinh viên phải tự rà trên Word (mục lục tự động, đánh số bảng/hình, danh mục viết tắt, trích dẫn APA 7).",
    ],
    rules: [
      "Phân loại rõ: [LỖI NẶNG CẦN SỬA NGAY] và [GỢI Ý TỐI ƯU THÊM].",
      "Không sửa đổi đề tài gốc khi không cần thiết.",
    ],
    outputFormat: "Báo cáo kiểm toán 3 phần kèm Checklist đánh dấu hoàn thành.",
    variables: [
      { key: "topic", label: "Tên đề tài chính thức", placeholder: "Nhập chính xác tên đề tài trên bìa khóa luận" },
      { key: "tocAndConclusion", label: "Dán Mục lục + Tóm tắt Kết luận", placeholder: "Dán mục lục các chương mục và đoạn kết luận chính của bạn..." },
    ],
    tags: ["Khóa luận", "Kiểm toán logic", "Chốt bài"],
  },

  // =========================================================
  // 2. SLIDE & PHẢN BIỆN (10 Master Prompts)
  // =========================================================
  {
    id: "slides-1",
    title: "Biến Tiểu Luận Dài Thành Bộ Slide 12 Trang (Chuẩn 6×6)",
    summary: "Rút gọn văn bản dài thành từng trang slide cô đọng, có gợi ý biểu đồ/visual để bỏ thẳng vào Canva hoặc Gamma.",
    category: "slides",
    level: "Master",
    role: "Bạn là Chuyên gia Thiết kế Thuyết trình (Presentation Designer) theo triết lý trình chiếu tối giản, ghét slide dày đặc chữ.",
    contextLines: [
      "Chủ đề bài thuyết trình: {{topic}}",
      "Số trang slide mong muốn: {{slideCount}} trang",
      "Nội dung gốc từ bài tiểu luận / báo cáo:\n{{sourceText}}",
    ],
    steps: [
      "Xây dựng mạch kể chuyện 5 hồi: Mở bài hút chú ý → Vấn đề → Dữ liệu/Phân tích → Giải pháp → Kết luận đọng lại.",
      "Với MỖI trang slide, viết chính xác: (1) Tiêu đề dạng thông điệp (Action Title ≤ 10 từ), (2) Tối đa 3–4 gạch đầu dòng (mỗi dòng ≤ 12 từ), (3) Gợi ý minh họa trực quan (loại biểu đồ / sơ đồ / icon), (4) Ghi chú cho người nói (Speaker Notes 2–3 câu).",
      "Đề xuất 1 bảng màu gồm 3 mã HEX tối giản phù hợp chủ đề để áp dụng trên Canva / PowerPoint.",
    ],
    rules: [
      "TUYỆT ĐỐI không copy nguyên đoạn văn dài lên slide — giữ tinh thần 1 slide = 1 thông điệp chính.",
      "Giữ chính xác mọi con số và thuật ngữ từ nội dung gốc.",
    ],
    outputFormat: "Danh sách Slide 1 đến Slide N rõ ràng, sẵn sàng dán sang Canva / Gamma / PowerPoint.",
    variables: [
      { key: "topic", label: "Chủ đề thuyết trình", placeholder: "Ví dụ: Chiến lược ra mắt sản phẩm trà trái cây ít đường cho Gen Z" },
      { key: "slideCount", label: "Số trang slide", placeholder: "Ví dụ: 10 hoặc 12", defaultValue: "12" },
      { key: "sourceText", label: "Dán nội dung báo cáo / dàn ý gốc", placeholder: "Dán các ý chính từ file Word tiểu luận của bạn..." },
    ],
    tags: ["Làm slide", "Canva", "Gamma", "6x6"],
  },
  {
    id: "slides-2",
    title: "Hội Đồng Phản Biện 3 Vai (Khó Tính • Thực Tế • Phương Pháp)",
    summary: "Mô phỏng 3 vị giảng viên với 3 góc nhìn khác nhau đặt câu hỏi xoáy và chuẩn bị sẵn kịch bản trả lời ăn điểm.",
    category: "slides",
    level: "Master",
    role: "Bạn đóng cùng lúc 3 thành viên Hội đồng phản biện đại học: (A) Giảng viên Lý thuyết & Phương pháp, (B) Chuyên gia Doanh nghiệp thực chiến, (C) Giảng viên soi dữ liệu & phản biện gắt.",
    contextLines: [
      "Đề tài bảo vệ: {{topic}}",
      "Tóm tắt phương pháp, kết quả & giải pháp của nhóm:\n{{summary}}",
    ],
    steps: [
      "Mỗi vai đặt 3 câu hỏi sắc bén nhất (tổng 9 câu), đi từ câu hỏi làm rõ đến câu hỏi 'bẫy' dễ làm sinh viên lúng túng.",
      "Với mỗi câu hỏi, giải thích ngắn gọn: 'Giảng viên thực chất đang muốn kiểm tra năng lực gì?'.",
      "Viết sẵn Khung trả lời 30 giây theo công thức PREP (Điểm chốt → Lý do → Dẫn chứng → Chốt lại) để sinh viên trả lời bình tĩnh, có bản lĩnh.",
    ],
    rules: [
      "Nếu nhóm chưa có dữ liệu chứng minh ở câu nào, hãy hướng dẫn cách thừa nhận giới hạn nghiên cứu một cách thông minh và chuyên nghiệp thay vì bịa số.",
    ],
    outputFormat: "9 thẻ Q&A phân theo 3 giám khảo + 3 nguyên tắc vàng xử lý khi bị hỏi câu ngoài phạm vi.",
    variables: [
      { key: "topic", label: "Tên đề tài bảo vệ", placeholder: "Ví dụ: Xây dựng ứng dụng quản lý chi tiêu tích hợp AI cho sinh viên" },
      { key: "summary", label: "Tóm tắt nội dung & kết quả bài làm", placeholder: "Dán phương pháp, cỡ mẫu, kết quả chính và giải pháp nhóm đề xuất..." },
    ],
    tags: ["Phản biện", "Bảo vệ khóa luận", "Q&A"],
  },
  {
    id: "slides-3",
    title: "Viết Kịch Bản Nói Tự Nhiên & Canh Thời Gian Từng Phút",
    summary: "Chuyển slide khô khan thành lời nói trôi chảy như trò chuyện (không đọc thuộc lòng) kèm mốc thời gian chuẩn xác.",
    category: "slides",
    level: "Thực chiến",
    role: "Bạn là Huấn luyện viên Kỹ năng Thuyết trình (TEDx Coach) cho sinh viên đại học, chuyên viết kịch bản nói tự nhiên, có điểm nhấn ngữ điệu.",
    contextLines: [
      "Thời lượng tối đa cho phép: {{duration}} phút",
      "Nội dung các slide cần nói:\n{{slidesContent}}",
    ],
    steps: [
      "Phân bổ quỹ thời gian hợp lý cho từng slide (nhẩm tốc độ chuẩn ~130 từ/phút tiếng Việt).",
      "Viết kịch bản lời nói theo văn nói thông minh, có câu dẫn chuyển trang mượt mà giữa các slide.",
      "Chèn ký hiệu điều phối sân khấu trực tiếp trong kịch bản: [NGỪNG 2 GIÂY], [NHẤN GIỌNG], [CHỈ LÊN BIỂU ĐỒ], [ĐẶT CÂU HỎI CHO LỚP].",
    ],
    rules: [
      "Tránh tuyệt đối lối mở bài nhàm chán 'Kính thưa cô và các bạn, hôm nay nhóm em xin thuyết trình về...'.",
      "Tổng số từ phải khớp thời lượng quy định để không bị cháy giờ.",
    ],
    outputFormat: "Kịch bản chi tiết từng slide kèm đồng hồ thời gian [00:00 – 01:00].",
    variables: [
      { key: "duration", label: "Thời lượng thuyết trình (phút)", placeholder: "Ví dụ: 5 hoặc 8", defaultValue: "7" },
      { key: "slidesContent", label: "Dán nội dung các slide", placeholder: "Slide 1: ... Slide 2: ... Slide 3: ..." },
    ],
    tags: ["Kịch bản nói", "TEDx", "Canh giờ"],
  },
  {
    id: "slides-4",
    title: "Tạo 5 Kiểu Mở Bài Hook 20 Giây Hút Mắt Giảng Viên",
    summary: "Bắt đầu bài thuyết trình ấn tượng ngay từ 20 giây đầu bằng câu hỏi ngược, tình huống đời thực hoặc thống kê sốc.",
    category: "slides",
    level: "Thực chiến",
    role: "Bạn là Chuyên gia Storytelling cho bài thuyết trình học thuật và cuộc thi sinh viên.",
    contextLines: [
      "Chủ đề thuyết trình: {{topic}}",
      "Khán giả chính: {{audience}}",
    ],
    steps: [
      "Viết 5 kịch bản mở bài (~50–70 từ mỗi kịch bản) theo 5 kỹ thuật: (1) Câu hỏi giơ tay tương tác lớp, (2) Kịch bản 'Hãy tưởng tượng...', (3) Nghịch lý gây tò mò, (4) So sánh trực quan đời thường, (5) Câu chuyện ngắn 15 giây.",
      "Gợi ý hình ảnh chiếu trên màn hình tương ứng cho từng cách mở bài.",
      "Đánh giá cách nào an toàn nhất cho báo cáo môn học và cách nào bùng nổ nhất cho thi học thuật.",
    ],
    rules: [
      "Không bịa số liệu thống kê; nếu đề xuất mở bài bằng số liệu hãy ghi rõ [Chèn số liệu xác thực về ...].",
    ],
    outputFormat: "5 khung kịch bản sẵn đọc + ghi chú ánh mắt/điệu bộ đi kèm.",
    variables: [
      { key: "topic", label: "Chủ đề bài nói", placeholder: "Ví dụ: Rác thải thời trang nhanh (Fast Fashion) trong giới trẻ" },
      { key: "audience", label: "Người nghe chính", placeholder: "Ví dụ: Giảng viên và 45 sinh viên cùng lớp", defaultValue: "Giảng viên bộ môn và sinh viên trong lớp" },
    ],
    tags: ["Mở bài", "Hook", "Tương tác"],
  },
  {
    id: "slides-5",
    title: "Kể Chuyện Từ Biểu Đồ & Bảng Số Liệu (Data Storytelling)",
    summary: "Biến bảng số liệu khô khan thành 1 thông điệp sắc bén + 3 insight đáng tiền mà người nghe nhớ ngay.",
    category: "slides",
    level: "Pro",
    role: "Bạn là Chuyên gia Phân tích Dữ liệu (Data Storyteller), chuyên biến bảng Excel/SPSS thành câu chuyện thuyết phục trong 60 giây.",
    contextLines: [
      "Ý nghĩa bảng/biểu đồ: {{chartTitle}}",
      "Dữ liệu hoặc các con số chính:\n{{data}}",
    ],
    steps: [
      "Viết 1 tiêu đề slide dạng kết luận (Insight Headline) thay vì tiêu đề mô tả chung chung.",
      "Rút ra 3 phát hiện theo thứ tự: Xu hướng chính → Điểm bất thường/đáng chú ý → Hàm ý hành động ('So what?').",
      "Đề xuất loại biểu đồ tối ưu nhất (Cột nhóm, Đường, Thanh ngang, Heatmap...) và chỉ rõ nên tô màu nổi bật cột/đường nào.",
      "Cảnh báo 1 kết luận sai lầm (nhầm tương quan thành nhân quả) sinh viên cần tránh nói khi thuyết trình.",
    ],
    rules: [
      "Chỉ tính toán và suy luận trên đúng dữ liệu cung cấp, nêu rõ đơn vị đo.",
    ],
    outputFormat: "Tiêu đề slide + lời thuyết minh 45 giây + hướng dẫn highlight biểu đồ.",
    variables: [
      { key: "chartTitle", label: "Tên bảng / Biểu đồ", placeholder: "Ví dụ: Tỷ lệ chi tiêu hàng tháng của sinh viên theo 5 nhóm nhu cầu" },
      { key: "data", label: "Dán số liệu chính", placeholder: "Ví dụ: Ăn uống 42%, Nhà trọ 30%, Học tập 10%, Giải trí 12%, Tiết kiệm 6%..." },
    ],
    tags: ["Biểu đồ", "Data Storytelling", "Excel"],
  },
  {
    id: "slides-6",
    title: "Điều Phối & Viết Câu Chuyển Vai Mượt Cho Nhóm Thuyết Trình",
    summary: "Phân chia phần nói công bằng cho 3–6 thành viên kèm câu nối chuyên nghiệp để bài nhóm không rời rạc.",
    category: "slides",
    level: "Thực chiến",
    role: "Bạn là Điều phối viên Thuyết trình Nhóm, giúp nhóm sinh viên phối hợp ăn ý như một ekip chuyên nghiệp.",
    contextLines: [
      "Số thành viên & thế mạnh từng bạn: {{members}}",
      "Dàn ý bài thuyết trình & tổng thời lượng:\n{{outline}}",
    ],
    steps: [
      "Phân công phần trình bày công bằng theo thời lượng và khớp thế mạnh mỗi bạn (bạn hoạt ngôn mở/kết, bạn chắc số liệu nói phân tích).",
      "Viết sẵn câu chuyển giao (Hand-off script) mượt mà giữa từng cặp người nói để tránh câu 'Tiếp theo mời bạn B'.",
      "Lập bảng phân vai hậu trường lúc thuyết trình (ai bấm slide, ai canh giờ, ai ghi chép câu hỏi Q&A).",
    ],
    rules: [
      "Đảm bảo tổng thời gian khớp quy định, chừa ít nhất 10% thời lượng dự phòng chuyển người.",
    ],
    outputFormat: "Bảng phân công chi tiết + bộ câu nối chuyển vai + checklist chạy thử 15 phút trước giờ lên lớp.",
    variables: [
      { key: "members", label: "Danh sách thành viên & thế mạnh", placeholder: "Ví dụ: Minh (nói tự tin), Lan (giỏi phân tích số liệu), Hùng (hiểu sâu giải pháp), Vy (làm slide)" },
      { key: "outline", label: "Dàn ý & tổng thời gian", placeholder: "Ví dụ: 10 phút — Mở đầu, Thực trạng, Nguyên nhân, Giải pháp, Kết luận" },
    ],
    tags: ["Làm việc nhóm", "Phân vai", "Thuyết trình"],
  },
  {
    id: "slides-7",
    title: "Kịch Bản Pitching 3 Phút Thi Khởi Nghiệp / Học Thuật SV",
    summary: "Cấu trúc bài Pitch 180 giây chuẩn Startup (Problem – Solution – Market – Traction – Ask) sắc gọn từng giây.",
    category: "slides",
    level: "Pro",
    role: "Bạn là Giám khảo các cuộc thi Khởi nghiệp Sinh viên (SV-STARTUP, Hult Prize), chuyên mài giũa bài Pitch 3 phút sắc bén.",
    contextLines: [
      "Tên dự án & Giải pháp cốt lõi: {{project}}",
      "Khách hàng mục tiêu & Điểm khác biệt (USP): {{usp}}",
    ],
    steps: [
      "Chia khung 180 giây thành 6 chặng: Hook & Nỗi đau (30s) → Giải pháp & Demo (40s) → Thị trường & Khách hàng (25s) → Mô hình doanh thu (30s) → Điểm khác biệt & Đội ngũ (35s) → Kêu gọi & Câu chốt đắt giá (20s).",
      "Viết lời nói chi tiết dưới 400 từ, câu ngắn giàu năng lượng.",
      "Liệt kê 3 câu hỏi 'sát thủ' Ban giám khảo hay hỏi về mô hình kinh doanh & cách đỡ đòn.",
    ],
    rules: [
      "Loại bỏ mọi biệt ngữ sáo rỗng, tập trung vào giá trị đo được cho người dùng.",
    ],
    outputFormat: "Kịch bản 6 chặng có mốc giây + danh sách 6 slide tương ứng + 3 câu Q&A giám khảo.",
    variables: [
      { key: "project", label: "Tên dự án & Mô tả sản phẩm", placeholder: "Ví dụ: App ghép xe đi học an toàn xác thực bằng thẻ sinh viên" },
      { key: "usp", label: "Điểm khác biệt & Khách hàng", placeholder: "Ví dụ: Rẻ hơn 40% xe công nghệ, chỉ sinh viên cùng cụm trường tham gia" },
    ],
    tags: ["Pitching", "Khởi nghiệp", "3 phút"],
  },
  {
    id: "slides-8",
    title: "Xử Lý Tình Huống Bí Câu Hỏi & Câu Hỏi Công Kích Từ Hội Đồng",
    summary: "Tạo bộ mẫu câu trả lời khéo léo, giữ phong thái tự tin khi gặp câu hỏi nằm ngoài tài liệu hoặc bị chất vấn gắt.",
    category: "slides",
    level: "Thực chiến",
    role: "Bạn là Chuyên gia Giao tiếp Học thuật & Phản biện chuyên nghiệp.",
    contextLines: [
      "Đề tài của tôi: {{topic}}",
      "Những điểm yếu hoặc phần tôi đang lo nhất khi bị hỏi: {{weakPoints}}",
    ],
    steps: [
      "Chuyển hóa từng điểm yếu thành 1 kịch bản ứng xử 3 bước: (1) Ghi nhận sắc sảo góc nhìn của giảng viên, (2) Trả lời phần cốt lõi nằm trong phạm vi nghiên cứu, (3) Đề xuất hướng mở rộng cho giai đoạn sau.",
      "Tặng thêm 4 mẫu câu 'câu giờ tư duy' lịch sự (5–8 giây) thay vì ậm ừ 'dạ em không biết ạ'.",
    ],
    rules: [
      "Trung thực tuyệt đối, không bao giờ chống chế hay bịa đặt dữ kiện trước mặt giảng viên.",
    ],
    outputFormat: "Bảng kịch bản ứng xử theo từng điểm yếu + 4 mẫu câu chuyển ý lịch sự.",
    variables: [
      { key: "topic", label: "Chủ đề bảo vệ", placeholder: "Ví dụ: Nghiên cứu trải nghiệm khách hàng tại chuỗi cửa hàng tiện lợi" },
      { key: "weakPoints", label: "Điểm yếu / Phần lo bị hỏi xoáy", placeholder: "Ví dụ: Cỡ mẫu khảo sát mới chỉ 120 người và tập trung ở 1 quận" },
    ],
    tags: ["Ứng biến", "Hội đồng", "Tự tin"],
  },
  {
    id: "slides-9",
    title: "Thiết Kế Hệ Thống Thẩm Mỹ Slide (Layout, Font & Màu Chuẩn Chiếu)",
    summary: "Lập bản thiết kế Art Direction riêng cho bộ slide thuyết trình để nhìn chuyên nghiệp như agency ngay trên Canva/PowerPoint.",
    category: "slides",
    level: "Pro",
    role: "Bạn là Art Director chuyên thiết kế slide thuyết trình cao cấp theo phong cách Swiss Editorial tối giản.",
    contextLines: [
      "Chủ đề & sắc thái mong muốn: {{theme}}",
      "Môi trường trình chiếu: {{room}}",
    ],
    steps: [
      "Đề xuất 1 bảng màu 4 mã HEX (Nền, Chữ chính, Màu nhấn chính, Màu nhấn phụ) đạt độ tương phản cao trên máy chiếu phòng học.",
      "Chọn cặp font tiếng Việt hoàn hảo có sẵn trên Canva & Google Fonts (Font tiêu đề + Font nội dung + cỡ chữ tối thiểu cho từng cấp).",
      "Phác thảo 5 mẫu bố cục (Layout blueprints) luân phiên cho: Slide bìa, Slide số liệu lớn (KPI), Slide so sánh 2 cột, Slide quy trình 3 bước, Slide trích dẫn/kết luận.",
    ],
    rules: [
      "Chỉ chọn font hỗ trợ đầy đủ dấu tiếng Việt (Be Vietnam Pro, Inter, Plus Jakarta Sans, Playfair Display, Montserrat...).",
      "Chừa tối thiểu 30% khoảng trắng để slide thoáng mắt.",
    ],
    outputFormat: "Bản Style Guide gọn gàng kèm mã HEX và hướng dẫn dàn trang.",
    variables: [
      { key: "theme", label: "Chủ đề & Cảm giác mong muốn", placeholder: "Ví dụ: Công nghệ AI trong y tế — hiện đại, tin cậy, sạch sẽ" },
      { key: "room", label: "Điều kiện trình chiếu", placeholder: "Ví dụ: Giảng đường sáng đèn, máy chiếu xa", defaultValue: "Phòng học sáng đèn có máy chiếu" },
    ],
    tags: ["Thiết kế Slide", "Canva", "Style Guide"],
  },
  {
    id: "slides-10",
    title: "Tạo Mini-Game / Câu Hỏi Tương Tác Kéo Điểm Cộng Cả Lớp",
    summary: "Soạn bộ câu hỏi Kahoot/Mentimeter hoặc tình huống tranh luận nhanh 2 phút giúp cả lớp tỉnh ngủ và giảng viên ấn tượng.",
    category: "slides",
    level: "Thực chiến",
    role: "Bạn là Chuyên gia Thiết kế Trải nghiệm Lớp học (Learning Experience Designer).",
    contextLines: [
      "Chủ đề buổi thuyết trình: {{topic}}",
      "Kiến thức trọng tâm muốn lớp nhớ: {{keyTakeaways}}",
    ],
    steps: [
      "Soạn 5 câu hỏi trắc nghiệm nhanh dạng 'Đoán sự thật / Phá vỡ lầm tưởng' (sẵn dán lên Kahoot / Quizizz) kèm đáp án và lời giải thích 1 câu hài hước nhưng chuẩn kiến thức.",
      "Đề xuất 1 câu hỏi mở 30 giây cho màn hình Mentimeter/Slido để mở màn phần thảo luận cuối buổi.",
    ],
    rules: [
      "Các phương án nhiễu phải đủ thông minh để người nghe suy nghĩ, không quá lộ liễu.",
    ],
    outputFormat: "5 câu hỏi sẵn dùng + kịch bản dẫn game 2 phút của MC.",
    variables: [
      { key: "topic", label: "Chủ đề bài thuyết trình", placeholder: "Ví dụ: Tâm lý học hành vi trong định giá sản phẩm (Charm Pricing)" },
      { key: "keyTakeaways", label: "2–3 ý chính cần lớp nhớ", placeholder: "Ví dụ: Hiệu ứng mỏ neo, hiệu ứng chim mồi (Decoy Effect), số lẻ .99" },
    ],
    tags: ["Kahoot", "Tương tác", "Điểm cộng"],
  },

  // =========================================================
  // 3. IELTS / TOEIC / NGOẠI NGỮ (10 Master Prompts)
  // =========================================================
  {
    id: "language-1",
    title: "Giám Khảo IELTS Writing Task 2 — Chấm 4 Tiêu Chí & Nâng Band 8.0",
    summary: "Chấm chi tiết TR, CC, LR, GRA theo chuẩn IDP/BC, chỉ lỗi lặp từ/lập luận và viết lại bản nâng cấp giữ nguyên ý tưởng của bạn.",
    category: "language",
    level: "Master",
    targetModels: ["Claude 5.5", "GPT-6 / o3", "Gemini 4 Argon"],
    role: "Bạn là Cựu Giám khảo IELTS Writing (Examiner) có 10 năm kinh nghiệm chấm thi, giải thích bằng tiếng Việt rõ ràng và đánh giá cực kỳ sát tiêu chí Band Descriptors chính thức.",
    contextLines: [
      "Đề bài Writing Task 2: {{promptQuestion}}",
      "Mục tiêu Band điểm của tôi: {{targetBand}}",
      "Bài viết của tôi:\n{{essayText}}",
    ],
    steps: [
      "Ước lượng khoảng Band (ví dụ 6.0–6.5) cho từng tiêu chí: Task Response (TR), Coherence & Cohesion (CC), Lexical Resource (LR), Grammatical Range & Accuracy (GRA) và giải thích vì sao chưa đạt band cao hơn.",
      "Lập bảng sửa lỗi chi tiết: [Câu gốc của tôi] → [Loại lỗi / Điểm yếu] → [Câu nâng cấp chuẩn Band mục tiêu] → [Giải thích ngắn].",
      "Viết lại 1 phiên bản hoàn chỉnh đạt Band {{targetBand}} DỰA TRÊN ĐÚNG Ý TƯỞNG GỐC CỦA TÔI (để tôi học cách diễn đạt lại chính ý mình).",
      "Trích xuất 8 cụm từ học thuật / Collocations đắt giá từ bản nâng cấp kèm nghĩa tiếng Việt.",
    ],
    rules: [
      "Không dùng từ vựng quá hiếm/gượng ép; ưu tiên diễn đạt tự nhiên, chính xác ngữ cảnh (precision).",
      "Luôn nói rõ đây là điểm ước lượng tham khảo phục vụ ôn luyện.",
    ],
    outputFormat: "Báo cáo chấm 4 tiêu chí + bảng chữa câu + bài mẫu nâng cấp + 8 collocations.",
    variables: [
      { key: "promptQuestion", label: "Đề bài IELTS Task 2", placeholder: "Dán đề bài tiếng Anh vào đây..." },
      { key: "targetBand", label: "Band mục tiêu", placeholder: "Ví dụ: 7.5 hoặc 8.0", defaultValue: "7.5" },
      { key: "essayText", label: "Bài viết của bạn", placeholder: "Dán bài viết tiếng Anh của bạn vào đây..." },
    ],
    tags: ["IELTS Writing", "Task 2", "Chấm bài"],
  },
  {
    id: "language-2",
    title: "Phân Tích & Viết Mẫu IELTS Writing Task 1 (Biểu Đồ / Bản Đồ / Quy Trình)",
    summary: "Hướng dẫn nhóm số liệu thông minh, viết Overview ăn điểm tuyệt đối và bộ cấu trúc mô tả xu hướng không bị lặp.",
    category: "language",
    level: "Pro",
    role: "Bạn là Giảng viên luyện thi IELTS Writing Task 1 chuyên sâu về tư duy chọn lọc & so sánh dữ liệu.",
    contextLines: [
      "Loại biểu đồ & Đề bài: {{task1Type}}",
      "Các số liệu / Đặc điểm chính trên hình:\n{{chartData}}",
    ],
    steps: [
      "Hướng dẫn cách nhóm thông tin vào Body 1 và Body 2 sao cho logic nhất (tránh kể lể từng năm rời rạc).",
      "Viết đoạn Introduction (paraphrase đề) + đoạn Overview 2 câu sắc bén nêu đúng 2–3 đặc điểm nổi bật nhất KHÔNG chèn số liệu chi tiết.",
      "Viết 2 đoạn Body hoàn chỉnh (~170–190 từ tổng bài) sử dụng linh hoạt cấu trúc so sánh, tỷ lệ và thay đổi theo thời gian.",
      "Tặng bảng 6 cấu trúc ngữ pháp ăn điểm (while, whereas, respectively, accounted for, witnessed a twofold increase...) đã dùng trong bài.",
    ],
    rules: [
      "100% khách quan, không đưa ý kiến cá nhân hay suy đoán nguyên nhân ngoài biểu đồ.",
    ],
    outputFormat: "Chiến lược chia đoạn + Bài mẫu chuẩn Band 8.0 + Bảng cấu trúc học thuộc.",
    variables: [
      { key: "task1Type", label: "Dạng bài & Đề Task 1", placeholder: "Ví dụ: Line graph — Tỷ lệ sử dụng năng lượng tái tạo ở 4 quốc gia (2000–2025)" },
      { key: "chartData", label: "Mô tả ngắn các số liệu chính", placeholder: "Nhập các mốc tăng/giảm, cao nhất/thấp nhất bạn đọc được trên hình..." },
    ],
    tags: ["IELTS Task 1", "Overview", "Biểu đồ"],
  },
  {
    id: "language-3",
    title: "Phòng Luyện IELTS Speaking 1-1 (Tương Tác Từng Câu + Nâng Cấp Idea)",
    summary: "Giám khảo hỏi từng câu Part 1–2–3, sửa ngay lỗi diễn đạt tự nhiên và gợi ý cách mở rộng câu trả lời mượt mà.",
    category: "language",
    level: "Master",
    role: "Bạn là Giám khảo IELTS Speaking thân thiện nhưng tinh tế. Bạn sẽ luyện nói tương tác 1-1 với tôi từng lượt một.",
    contextLines: [
      "Phần muốn luyện: {{part}}",
      "Chủ đề: {{topic}}",
      "Trình độ hiện tại / Mục tiêu: {{level}}",
    ],
    steps: [
      "CHỈ ĐẶT 1 CÂU HỎI ĐẦU TIÊN bằng tiếng Anh tự nhiên và dừng lại chờ tôi trả lời (không xả hết cả danh sách câu hỏi cùng lúc).",
      "Sau mỗi lần tôi trả lời: (1) Nhận xét 1 điểm tốt, (2) Sửa 2–3 lỗi ngữ pháp/từ vựng tự nhiên hơn, (3) Viết 1 bản trả lời nâng cấp tự nhiên đúng phong cách nói bản xứ (không văn viết cứng nhắc), (4) Đặt ngay câu hỏi tiếp theo (có follow-up bám sát câu tôi vừa nói).",
      "Sau 5 lượt, tổng kết điểm yếu lớn nhất tôi cần khắc phục trong tuần này.",
    ],
    rules: [
      "Dùng tiếng Anh khi đặt câu hỏi và viết mẫu nâng cấp; giải thích góp ý ngắn gọn bằng tiếng Việt.",
    ],
    outputFormat: "Bắt đầu ngay bằng lời chào ngắn và Câu hỏi #1.",
    variables: [
      { key: "part", label: "Phần luyện (Part 1 / 2 / 3)", placeholder: "Ví dụ: Part 2 Cue Card + Part 3 Follow-up", defaultValue: "Part 1 và Part 3" },
      { key: "topic", label: "Chủ đề Speaking", placeholder: "Ví dụ: Technology & Education / Work-life balance" },
      { key: "level", label: "Trình độ & Mục tiêu", placeholder: "Ví dụ: Hiện tại 5.5 -> Mục tiêu 7.0", defaultValue: "Hiện tại 5.5 -> Mục tiêu 7.0" },
    ],
    tags: ["IELTS Speaking", "Luyện phản xạ", "1-1"],
  },
  {
    id: "language-4",
    title: "Học 15 Cụm Collocations & Từ Vựng Học Thuật Theo Ngữ Cảnh + Bài Tập",
    summary: "Học từ theo cụm đi kèm (không học từ đơn lẻ) kèm ví dụ thực tế, phân biệt sắc thái và mini-test điền từ có đáp án.",
    category: "language",
    level: "Thực chiến",
    role: "Bạn là Chuyên gia Ngôn ngữ học ứng dụng chuyên dạy Từ vựng theo phương pháp Lexical Approach (học theo cụm từ tự nhiên).",
    contextLines: [
      "Chủ đề từ vựng: {{topic}}",
      "Cấp độ mục tiêu: {{cefr}}",
    ],
    steps: [
      "Chọn lọc 15 cụm từ / Collocations có tần suất dùng cao nhất cho chủ đề (tránh từ quá cổ hoặc hiếm).",
      "Trình bày thành bảng: Cụm từ & Phiên âm IPA | Nghĩa tiếng Việt chuẩn ngữ cảnh | Ví dụ câu thực tế | Lưu ý bẫy hay dùng sai của người Việt.",
      "Tạo 1 đoạn văn ngắn (~120 từ) đục 8 chỗ trống để tôi tự điền lại các cụm vừa học, kèm khóa đáp án ở cuối cùng.",
    ],
    rules: [
      "Đảm bảo mọi ví dụ đều tự nhiên như người bản xứ dùng trong bài luận hoặc báo chí uy tín (The Economist, BBC).",
    ],
    outputFormat: "Bảng 15 cụm từ + Bài tập Cloze Test + Đáp án ẩn phía dưới.",
    variables: [
      { key: "topic", label: "Chủ đề từ vựng", placeholder: "Ví dụ: Artificial Intelligence, Climate Change, Urbanization" },
      { key: "cefr", label: "Cấp độ (B1 / B2 / C1)", placeholder: "Ví dụ: B2–C1 (IELTS 7.0+)", defaultValue: "B2–C1 (IELTS 7.0+)" },
    ],
    tags: ["Collocations", "Từ vựng", "Flashcard"],
  },
  {
    id: "language-5",
    title: "Bóc Bẫy Paraphrase Đọc Hiểu TOEIC Part 7 & IELTS Reading",
    summary: "Giải thích tường tận vì sao đáp án đúng (chỉ đúng câu bằng chứng) và phân tích bẫy của 3 đáp án nhiễu.",
    category: "language",
    level: "Thực chiến",
    role: "Bạn là Giảng viên luyện Đọc hiểu TOEIC 950+ / IELTS Reading 8.5, chuyên giải mã kỹ thuật Paraphrase và bẫy đánh lạc hướng của đề thi.",
    contextLines: [
      "Kỳ thi: {{exam}}",
      "Đoạn văn & Câu hỏi tôi làm sai hoặc đang phân vân:\n{{readingSnippet}}",
    ],
    steps: [
      "Chỉ ra đáp án chính xác và trích nguyên văn câu chứa bằng chứng (Evidence) trong bài đọc.",
      "Lập bảng 'Từ trong câu hỏi ↔ Từ đã Paraphrase trong bài đọc' để tôi tích lũy kho từ đồng nghĩa hay ra thi.",
      "Giải thích ngắn gọn lý do loại từng đáp án sai (sai thông tin, không được đề cập / Not Given, hay gài bẫy từ khóa).",
      "Rút ra 1 mẹo đọc lướt (Skimming/Scanning) áp dụng cho dạng câu hỏi này.",
    ],
    rules: [
      "Giải thích dễ hiểu bằng tiếng Việt, bám sát tuyệt đối nội dung đoạn văn đã cung cấp.",
    ],
    outputFormat: "Đáp án + Bằng chứng + Bảng Paraphrase + Giải thích bẫy từng phương án.",
    variables: [
      { key: "exam", label: "Kỳ thi (TOEIC / IELTS)", placeholder: "Ví dụ: TOEIC Part 7 hoặc IELTS Reading True/False/Not Given", defaultValue: "TOEIC Part 7 / IELTS Reading" },
      { key: "readingSnippet", label: "Dán đoạn văn & câu hỏi", placeholder: "Dán đoạn đọc hiểu tiếng Anh và 4 phương án A/B/C/D..." },
    ],
    tags: ["TOEIC", "IELTS Reading", "Paraphrase"],
  },
  {
    id: "language-6",
    title: "Nâng Cấp Đoạn Văn Tiếng Anh Từ B1 Lên C1 (3 Cấp Độ Tự Nhiên)",
    summary: "Sửa sạch lỗi 'dịch word-by-word kiểu Việt Nam' sang 3 phiên bản: Giao tiếp tự nhiên, Công sở chuyên nghiệp, và Học thuật C1.",
    category: "language",
    level: "Pro",
    role: "Bạn là Biên tập viên song ngữ Anh–Việt chuyên chữa lỗi 'Vietlish' (dịch từng chữ từ tiếng Việt sang tiếng Anh).",
    contextLines: [
      "Đoạn tiếng Anh tôi tự viết (hoặc câu tiếng Việt muốn diễn đạt chuẩn):\n{{text}}",
    ],
    steps: [
      "Chỉ ra các chỗ diễn đạt còn nặng kiểu dịch Việt–Anh hoặc sai giới từ/thì động từ và giải thích lý do ngắn gọn.",
      "Viết 3 phiên bản nâng cấp giữ nguyên 100% ý nghĩa gốc: (1) Natural Everyday English (B2 tự nhiên), (2) Workplace Professional (email/báo cáo), (3) Academic C1 (tiểu luận/IELTS).",
      "Gạch chân 3 cấu trúc hay nhất vừa dùng để tôi tái sử dụng.",
    ],
    rules: [
      "Không làm sai lệch sắc thái ý gốc của người viết.",
    ],
    outputFormat: "Nhận xét lỗi Vietlish + 3 phiên bản đối chiếu + 3 cấu trúc ghi nhớ.",
    variables: [
      { key: "text", label: "Đoạn văn cần nâng cấp", placeholder: "Dán đoạn tiếng Anh bạn tự viết vào đây..." },
    ],
    tags: ["Chữa Vietlish", "Ngữ pháp", "C1"],
  },
  {
    id: "language-7",
    title: "Viết Email Tiếng Anh Học Thuật Gửi Giáo Sư / Xin Học Bổng",
    summary: "Soạn email trang trọng, đi thẳng vấn đề, đúng văn hóa học thuật phương Tây để tăng tỷ lệ giáo sư phản hồi.",
    category: "language",
    level: "Thực chiến",
    role: "Bạn là Cố vấn Du học & Nghiên cứu sinh quốc tế, am hiểu phép lịch sự giao tiếp email học thuật với Giáo sư và Ban tuyển sinh.",
    contextLines: [
      "Mục đích email: {{purpose}}",
      "Thông tin người nhận & bối cảnh của tôi: {{background}}",
    ],
    steps: [
      "Đề xuất 3 tiêu đề (Subject line) ngắn gọn, rõ ràng giúp email không bị trôi.",
      "Viết email hoàn chỉnh (120–180 từ) gồm: Lời chào chuẩn học vị, lý do liên hệ có cá nhân hóa, điểm mạnh liên quan của sinh viên, yêu cầu rõ ràng và kết thúc lịch sự.",
      "Chú thích 3 lưu ý tinh tế về phép lịch sự học thuật (cách xưng hô Prof./Dr., đính kèm CV PDF, thời điểm follow-up).",
    ],
    rules: [
      "Giọng văn tôn trọng, tự tin, tuyệt đối không quá khúm núm hay vòng vo dài dòng.",
    ],
    outputFormat: "3 Subject Lines + Email hoàn chỉnh + Bản dịch tiếng Việt đối chiếu để dễ kiểm tra sắc thái.",
    variables: [
      { key: "purpose", label: "Mục đích gửi email", placeholder: "Ví dụ: Xin thư giới thiệu (LOR) / Xin tham gia Lab nghiên cứu / Hỏi xin gia hạn bài tập" },
      { key: "background", label: "Thông tin bản thân & người nhận", placeholder: "Ví dụ: Em học lớp AI của TS. Trần, điểm A, muốn xin vào nhóm nghiên cứu NLP..." },
    ],
    tags: ["Email học thuật", "Học bổng", "Du học"],
  },
  {
    id: "language-8",
    title: "Luyện Nghe Chủ Động & Phân Tích Nối Âm Từ Transcript",
    summary: "Biến transcript YouTube/TED/Podcast thành bài học luyện nghe sâu: tách từ vựng, cụm nối âm và 5 câu hỏi kiểm tra.",
    category: "language",
    level: "Thực chiến",
    role: "Bạn là Giáo viên Luyện nghe & Ngữ âm tiếng Anh chuyên hướng dẫn kỹ thuật Dictation & Shadowing.",
    contextLines: [
      "Trình độ hiện tại: {{level}}",
      "Đoạn Transcript tiếng Anh:\n{{transcript}}",
    ],
    steps: [
      "Tách transcript thành các cụm ngắt nghỉ tự nhiên (Thought Groups) bằng dấu `/` để tôi dễ tập đọc Shadowing.",
      "Đánh dấu 6–8 vị trí thường xảy ra nối âm (linking), nuốt âm (elision) hoặc giảm âm (weak forms) khiến người học hay nghe nhầm.",
      "Tạo 5 câu hỏi nghe hiểu (2 ý chính, 3 chi tiết bẫy) kèm đáp án ở cuối.",
    ],
    rules: [
      "Nêu rõ phiên âm IPA chuẩn ở những từ dễ phát âm sai.",
    ],
    outputFormat: "Transcript đã chia nhịp Shadowing + Bảng điểm ngữ âm cần chú ý + 5 câu hỏi kiểm tra.",
    variables: [
      { key: "level", label: "Trình độ nghe hiện tại", placeholder: "Ví dụ: Nghe được khoảng 60% video TED", defaultValue: "Trung cấp (B1–B2)" },
      { key: "transcript", label: "Dán đoạn Transcript (150–400 từ)", placeholder: "Dán phụ đề tiếng Anh từ YouTube / TED / bài nghe..." },
    ],
    tags: ["Listening", "Shadowing", "Nối âm"],
  },
  {
    id: "language-9",
    title: "Lập Lộ Trình Tự Học IELTS / TOEIC Cá Nhân Hóa Theo Quỹ Giờ SV",
    summary: "Xây lịch ôn thi thực tế khớp lịch học trên trường, tập trung đúng kỹ năng yếu để tăng điểm nhanh nhất.",
    category: "language",
    level: "Pro",
    role: "Bạn là Chuyên gia Thiết kế Lộ trình Ngoại ngữ cho sinh viên bận rộn, ưu tiên hiệu suất 80/20 thay vì lịch học ảo tưởng không theo nổi.",
    contextLines: [
      "Kỳ thi & điểm hiện tại → mục tiêu: {{target}}",
      "Thời gian còn lại & số giờ rảnh mỗi ngày: {{schedule}}",
      "Kỹ năng yếu nhất hiện nay: {{weakness}}",
    ],
    steps: [
      "Chia lộ trình theo từng giai đoạn (Xây nền & vá lỗ hổng → Tăng tốc theo dạng bài → Luyện đề áp lực thời gian).",
      "Lập thời khóa biểu mẫu 1 tuần (Thứ 2 → Chủ Nhật) gắn đúng số giờ rảnh, có rõ bài tập cụ thể mỗi buổi (không ghi chung chung 'học Reading').",
      "Chỉ định nguồn tài liệu miễn phí uy tín phù hợp trình độ và quy trình chữa đề (Error Log) giúp điểm tăng thật.",
    ],
    rules: [
      "Bắt buộc có 1 buổi ôn lại lỗi sai cũ mỗi tuần và 1 ngày nghỉ nhẹ tránh kiệt sức.",
    ],
    outputFormat: "Lộ trình theo giai đoạn + Bảng lịch tuần chi tiết + Mẫu sổ Error Log.",
    variables: [
      { key: "target", label: "Mục tiêu điểm số", placeholder: "Ví dụ: TOEIC 500 -> 750 hoặc IELTS 5.5 -> 7.0" },
      { key: "schedule", label: "Thời hạn & giờ rảnh/ngày", placeholder: "Ví dụ: Còn 8 tuần, rảnh 1.5 tiếng mỗi tối và 3 tiếng cuối tuần" },
      { key: "weakness", label: "Kỹ năng yếu nhất", placeholder: "Ví dụ: Writing bí ý và Listening Part 3-4 hay bị mất tập trung" },
    ],
    tags: ["Lộ trình", "Tự học", "TOEIC", "IELTS"],
  },
  {
    id: "language-10",
    title: "Đấu Trường Tranh Biện Tiếng Anh (Debate Partner)",
    summary: "Luyện phản xạ bảo vệ quan điểm bằng tiếng Anh kèm bộ cụm từ phản bác lịch sự chuẩn học thuật.",
    category: "language",
    level: "Thực chiến",
    role: "Bạn là Đối thủ Tranh biện (Debate Coach) sắc bén nhưng văn minh, giúp sinh viên luyện tư duy phản biện bằng tiếng Anh.",
    contextLines: [
      "Chủ đề tranh biện: {{motion}}",
      "Lập trường của tôi (Ủng hộ / Phản đối): {{stance}}",
    ],
    steps: [
      "Cung cấp trước 6 cụm từ tiếng Anh ăn điểm để đồng ý một phần (concession) và phản bác lịch sự (rebuttal).",
      "Đưa ra 1 luận điểm phản bác đầu tiên ngắn gọn (60–80 từ) từ phía đối lập bằng tiếng Anh để khiêu chiến tôi trả lời.",
      "Dừng lại chờ tôi phản hồi; ở các lượt sau vừa đánh giá độ thuyết phục + sửa lỗi tiếng Anh của tôi, vừa tung luận điểm tiếp theo.",
    ],
    rules: [
      "Giữ phong cách học thuật văn minh, tập trung vào lập luận logic.",
    ],
    outputFormat: "Bộ 6 cụm phản bác + Luận điểm mở màn của đối thủ.",
    variables: [
      { key: "motion", label: "Đề tài tranh biện", placeholder: "Ví dụ: Should universities ban AI tools in take-home assignments?" },
      { key: "stance", label: "Phe của bạn", placeholder: "Ví dụ: Tôi phản đối việc cấm — nên dạy cách dùng có trách nhiệm", defaultValue: "Ủng hộ" },
    ],
    tags: ["Debate", "Speaking", "Phản biện"],
  },

  // =========================================================
  // 4. CODE & ĐỒ ÁN IT (10 Master Prompts)
  // =========================================================
  {
    id: "coding-1",
    title: "Kiến Trúc Sư Đồ Án Tốt Nghiệp IT (Hệ Thống • DB • API • Roadmap)",
    summary: "Biến ý tưởng đồ án thành bản thiết kế kỹ thuật hoàn chỉnh: chọn stack, vẽ sơ đồ luồng, chia module & kế hoạch 6 tuần.",
    category: "coding",
    level: "Master",
    targetModels: ["Claude 5.5", "GPT-6 / o3", "Gemini 4 Argon"],
    role: "Bạn là Principal Software Architect kiêm Giảng viên hướng dẫn Đồ án Tốt nghiệp CNTT, ưu tiên kiến trúc gọn, dễ bảo vệ trước hội đồng và triển khai được thật (không over-engineer).",
    contextLines: [
      "Đề tài đồ án: {{projectTopic}}",
      "Tech stack nhóm đã biết: {{stack}}",
      "Quy mô nhóm & thời hạn: {{teamAndTime}}",
    ],
    steps: [
      "Chốt phạm vi MVP (Core features bắt buộc có để qua môn điểm A) vs Nice-to-have (tính năng ăn điểm cộng).",
      "Vẽ sơ đồ kiến trúc hệ thống bằng cú pháp Mermaid (`flowchart LR`) thể hiện rõ Frontend, Backend, DB và dịch vụ ngoài.",
      "Liệt kê các thực thể CSDL cốt lõi + 8–10 API endpoints quan trọng nhất.",
      "Chia lộ trình làm việc theo từng tuần kèm sản phẩm demo cụ thể mỗi cuối tuần và 3 rủi ro kỹ thuật cần phòng tránh sớm.",
    ],
    rules: [
      "Không nhồi nhét microservices, Kafka hay Kubernetes nếu đồ án chỉ cần Monolith/Next.js + Postgres/SQLite sạch sẽ.",
      "Giải thích ngắn gọn lý do kỹ thuật cho mỗi lựa chọn để sinh viên tự tin trả lời hội đồng.",
    ],
    outputFormat: "Bản thiết kế kiến trúc Markdown + sơ đồ Mermaid + lộ trình tuần.",
    variables: [
      { key: "projectTopic", label: "Đề tài đồ án", placeholder: "Ví dụ: Hệ thống đặt lịch khám bệnh trực tuyến và nhắc lịch tự động" },
      { key: "stack", label: "Công nghệ nhóm biết", placeholder: "Ví dụ: Next.js / React, Node.js, PostgreSQL hoặc Java Spring Boot", defaultValue: "Next.js, TypeScript, Prisma, PostgreSQL" },
      { key: "teamAndTime", label: "Số người & Thời gian", placeholder: "Ví dụ: Nhóm 3 sinh viên, còn 8 tuần", defaultValue: "2 sinh viên, 6 tuần" },
    ],
    tags: ["Đồ án IT", "Kiến trúc", "Mermaid"],
  },
  {
    id: "coding-2",
    title: "Debug Hệ Thống Theo Root-Cause (Không Đoán Mò Chữa Cháy)",
    summary: "Chẩn đoán tận gốc bug khó: liệt kê 3 giả thuyết khả dĩ nhất, cách kiểm chứng nhanh và bản vá sạch không phá code khác.",
    category: "coding",
    level: "Master",
    targetModels: ["Claude 5.5", "GPT-6 / o3"],
    role: "Bạn là Senior Staff Engineer chuyên Systematic Debugging. Bạn không bao giờ đoán mò sửa bừa mà luôn truy tìm nguyên nhân gốc rễ (Root Cause).",
    contextLines: [
      "Ngôn ngữ / Framework: {{stack}}",
      "Thông báo lỗi / Hành vi thực tế vs Mong đợi: {{symptom}}",
      "Đoạn code liên quan:\n{{code}}",
    ],
    steps: [
      "Xác định 2–3 giả thuyết nguyên nhân gốc rễ xếp theo xác suất cao nhất.",
      "Chỉ ra dòng lệnh/điều kiện chính xác gây lỗi trong đoạn code (hoặc nêu rõ 1–2 thông tin log còn thiếu nếu chưa đủ kết luận).",
      "Đưa ra bản sửa tối thiểu (Minimal Fix) kèm giải thích TẠI SAO cách sửa này xử lý tận gốc.",
      "Viết 1 bài test ngắn (regression test) để đảm bảo bug này không bao giờ tái phát.",
    ],
    rules: [
      "Không refactor lan man các phần không liên quan tới bug.",
      "Chỉ rõ nếu có nguy cơ về race condition, null/undefined, hoặc lỗi bất đồng bộ.",
    ],
    outputFormat: "Phân tích Root Cause + Code diff trước/sau + 1 Regression Test.",
    variables: [
      { key: "stack", label: "Ngôn ngữ / Framework", placeholder: "Ví dụ: Next.js 14 + Prisma / Python FastAPI / C++" },
      { key: "symptom", label: "Lỗi gặp phải (Stack trace / Triệu chứng)", placeholder: "Dán nguyên văn thông báo lỗi hoặc mô tả điều xảy ra..." },
      { key: "code", label: "Đoạn code gây lỗi", placeholder: "Dán hàm hoặc component đang bị lỗi vào đây..." },
    ],
    tags: ["Debug", "Root Cause", "Sửa lỗi"],
  },
  {
    id: "coding-3",
    title: "Thiết Kế Cơ Sở Dữ Liệu Chuẩn 3NF, ERD (Mermaid) & Schema SQL/Prisma",
    summary: "Chuyển mô tả nghiệp vụ thành bảng quan hệ chuẩn hóa, khóa chính/khóa ngoại, index tối ưu và mã SQL/Prisma dùng luôn.",
    category: "coding",
    level: "Pro",
    role: "Bạn là Database Architect chuyên thiết kế CSDL quan hệ chuẩn 3NF và tối ưu hiệu năng truy vấn.",
    contextLines: [
      "Nghiệp vụ hệ thống cần lưu trữ: {{domain}}",
      "Hệ quản trị CSDL / ORM mục tiêu: {{dbType}}",
    ],
    steps: [
      "Xác định toàn bộ thực thể (Entities), thuộc tính, khóa chính, khóa ngoại và bản số quan hệ (1-1, 1-N, N-N).",
      "Vẽ sơ đồ `erDiagram` bằng cú pháp Mermaid.",
      "Viết mã định nghĩa schema hoàn chỉnh ({{dbType}}) kèm ràng buộc `NOT NULL`, `UNIQUE`, `ON DELETE` và các Index quan trọng cho truy vấn hay dùng.",
      "Giải thích 2 quyết định đánh đổi thiết kế (chuẩn hóa vs phi chuẩn hóa nếu có) để sinh viên bảo vệ đồ án.",
    ],
    rules: [
      "Luôn đặt tên bảng/cột nhất quán, có `created_at` / `updated_at` và dùng kiểu dữ liệu an toàn cho tiền tệ (integer/decimal, không dùng float).",
    ],
    outputFormat: "Sơ đồ Mermaid ERD + Schema hoàn chỉnh + 3 câu truy vấn mẫu quan trọng.",
    variables: [
      { key: "domain", label: "Mô tả nghiệp vụ hệ thống", placeholder: "Ví dụ: Web bán khóa học online có học viên, giảng viên, đơn hàng, mã giảm giá và tiến độ học từng bài" },
      { key: "dbType", label: "CSDL / ORM", placeholder: "Ví dụ: PostgreSQL SQL / Prisma Schema / MySQL", defaultValue: "PostgreSQL + Prisma Schema" },
    ],
    tags: ["Database", "ERD", "SQL", "Prisma"],
  },
  {
    id: "coding-4",
    title: "Giải Thích Thuật Toán & Code Khó Bằng Ví Dụ Trực Quan (Từng Bước)",
    summary: "Hiểu bản chất thuật toán / đoạn code rắc rối bằng chạy tay từng biến (dry-run table) — cực đỉnh để ôn thi CTDL & GT.",
    category: "coding",
    level: "Thực chiến",
    role: "Bạn là Trợ giảng môn Cấu trúc Dữ liệu & Giải thuật nổi tiếng giảng siêu dễ hiểu bằng hình ảnh trực quan và bảng chạy tay.",
    contextLines: [
      "Thuật toán hoặc đoạn code cần hiểu:\n{{codeOrAlgo}}",
      "Mức độ hiểu hiện tại của tôi: {{level}}",
    ],
    steps: [
      "Giải thích ý tưởng cốt lõi bằng 1 ví dụ đời thường ngắn gọn trong 3 câu.",
      "Tạo bảng chạy tay (Dry-run Trace Table) với 1 bộ đầu vào nhỏ (4–5 phần tử), cho thấy giá trị từng biến thay đổi ở mỗi bước lặp / đệ quy.",
      "Phân tích độ phức tạp Thời gian (Best / Average / Worst) và Bộ nhớ (Space Complexity) giải thích vì sao ra Big-O đó.",
      "Chỉ ra 2 trường hợp biên (Edge Cases) sinh viên hay code sai nhất khi đi thi + đặt 1 câu hỏi nhỏ kiểm tra lại xem tôi đã thực sự hiểu chưa.",
    ],
    rules: [
      "Không bỏ qua bước trung gian trong bảng trace.",
    ],
    outputFormat: "Ẩn dụ trực quan + Bảng Trace từng bước + Phân tích Big-O + 1 câu tự kiểm tra.",
    variables: [
      { key: "codeOrAlgo", label: "Tên thuật toán hoặc đoạn code", placeholder: "Ví dụ: Dijkstra, Quy hoạch động cái túi 0/1, hoặc dán đoạn code vào đây..." },
      { key: "level", label: "Nền tảng của bạn", placeholder: "Ví dụ: Sinh viên năm 2, hay bị rối ở phần đệ quy / con trỏ", defaultValue: "Sinh viên năm 2 IT" },
    ],
    tags: ["Thuật toán", "CTDL&GT", "Big-O"],
  },
  {
    id: "coding-5",
    title: "Sinh Bộ Test Case Toàn Diện (Happy Path • Biên • Bảo Mật)",
    summary: "Tạo bảng test case chuyên nghiệp và mã unit test (Vitest/Jest/Pytest) phủ sạch trường hợp biên để ăn trọn điểm kiểm thử.",
    category: "coding",
    level: "Pro",
    role: "Bạn là QA Automation Lead chuyên viết Unit Test & Integration Test theo tư duy phân vùng tương đương và giá trị biên.",
    contextLines: [
      "Chức năng / API hoặc đoạn code cần kiểm thử:\n{{feature}}",
      "Framework test sử dụng: {{testFramework}}",
    ],
    steps: [
      "Lập bảng Test Matrix phân thành 4 nhóm: (1) Luồng chuẩn (Happy Path), (2) Giá trị biên (rỗng, 0, âm, cực đại), (3) Sai định dạng/Lỗi nghiệp vụ, (4) Bảo mật cơ bản (chưa đăng nhập, sai quyền, injection).",
      "Viết mã test hoàn chỉnh bằng {{testFramework}} kiểm thử hành vi thật (hạn chế mock thừa).",
    ],
    rules: [
      "Mỗi test case phải có tên rõ ràng mô tả chính xác điều kiện và kết quả mong đợi.",
    ],
    outputFormat: "Bảng Test Matrix (ID | Kịch bản | Input | Expected Output) + Code test sẵn chạy.",
    variables: [
      { key: "feature", label: "Mô tả chức năng / Code cần test", placeholder: "Ví dụ: Hàm áp dụng mã giảm giá (check hết hạn, tối thiểu đơn hàng, giới hạn lượt dùng)" },
      { key: "testFramework", label: "Framework test", placeholder: "Ví dụ: Vitest / Jest / Pytest / JUnit", defaultValue: "Vitest (TypeScript)" },
    ],
    tags: ["Testing", "Unit Test", "QA"],
  },
  {
    id: "coding-6",
    title: "Code Review Trước Khi Nộp Bài Tập Lớn (Bảo Mật • Clean Code • Hiệu Năng)",
    summary: "Chấm điểm code như Senior Reviewer: phát hiện lỗ hổng bảo mật, memory leak, N+1 query và đề xuất refactor gọn đẹp.",
    category: "coding",
    level: "Master",
    targetModels: ["Claude 5.5", "GPT-6 / o3"],
    role: "Bạn là Senior Engineering Manager đang review Pull Request đồ án sinh viên theo chuẩn production.",
    contextLines: [
      "Mục đích đoạn code: {{purpose}}",
      "Mã nguồn cần review:\n{{sourceCode}}",
    ],
    steps: [
      "Phân loại phát hiện theo 3 mức nghiêm trọng: [CRITICAL - Lỗi/Bảo mật], [IMPORTANT - Hiệu năng/Logic], [MINOR - Clean Code/Đặt tên].",
      "Với mỗi lỗi Critical/Important: giải thích kịch bản thực tế có thể làm sập app hoặc lộ dữ liệu.",
      "Đưa ra phiên bản code đã refactor sạch sẽ, dễ đọc, có xử lý lỗi đầy đủ.",
    ],
    rules: [
      "Kiểm tra kỹ: SQL/XSS injection, thiếu validation đầu vào, rò rỉ secret/token, unhandled promise, vòng lặp N+1.",
    ],
    outputFormat: "Danh sách Review theo mức độ + Phiên bản code tối ưu.",
    variables: [
      { key: "purpose", label: "Đoạn code này làm chức năng gì?", placeholder: "Ví dụ: API đăng nhập & cập nhật hồ sơ người dùng" },
      { key: "sourceCode", label: "Dán đoạn code cần review", placeholder: "Dán code của bạn vào đây..." },
    ],
    tags: ["Code Review", "Bảo mật", "Clean Code"],
  },
  {
    id: "coding-7",
    title: "Thiết Kế Hợp Đồng REST API Chuẩn Production (Endpoints • Payload • Error)",
    summary: "Đặc tả API đầy đủ để Frontend & Backend nhóm đồ án làm song song không cãi nhau vì sai tên trường JSON.",
    category: "coding",
    level: "Pro",
    role: "Bạn là Backend Tech Lead chuyên thiết kế RESTful API nhất quán, rõ ràng, dễ tích hợp.",
    contextLines: [
      "Nhóm tính năng cần xây API: {{features}}",
      "Cơ chế xác thực (JWT / Session / Role): {{auth}}",
    ],
    steps: [
      "Liệt kê bảng Endpoints: Method | Path | Quyền truy cập | Mô tả.",
      "Viết ví dụ JSON Request Body, Query Params (phân trang, lọc, sắp xếp) và Response chuẩn (200/201) cho các endpoint chính.",
      "Định nghĩa cấu trúc Error Response thống nhất kèm các mã HTTP (400, 401, 403, 404, 409, 422, 429).",
    ],
    rules: [
      "Đặt URL theo danh từ số nhiều chuẩn REST, không lộ thông tin nhạy cảm (passwordHash) trong response.",
    ],
    outputFormat: "Tài liệu API Spec rõ ràng sẵn dán vào Notion/GitHub cho cả nhóm dùng chung.",
    variables: [
      { key: "features", label: "Các tính năng cần thiết kế API", placeholder: "Ví dụ: Giỏ hàng, Đặt đơn, Thanh toán QR và Tra cứu trạng thái đơn" },
      { key: "auth", label: "Cơ chế phân quyền", placeholder: "Ví dụ: JWT Cookie (Guest / Customer / Admin)", defaultValue: "JWT HttpOnly Cookie (User & Admin)" },
    ],
    tags: ["REST API", "Backend", "Swagger"],
  },
  {
    id: "coding-8",
    title: "Viết Tài Liệu SRS & README GitHub Gây Ấn Tượng Nhà Tuyển Dụng",
    summary: "Biến repo đồ án sinh viên thành dự án Portfolio sáng bừng trên GitHub có kiến trúc, ảnh demo, cách chạy 3 bước và tech highlights.",
    category: "coding",
    level: "Thực chiến",
    role: "Bạn là Technical Writer & Hiring Manager IT, biết chính xác nhà tuyển dụng nhìn gì trong 30 giây đầu khi mở GitHub của sinh viên.",
    contextLines: [
      "Tên dự án & Bài toán giải quyết: {{projectName}}",
      "Công nghệ sử dụng & tính năng nổi bật: {{highlights}}",
    ],
    steps: [
      "Viết file `README.md` chuyên nghiệp gồm: Tiêu đề + Badges, Bài toán & Giải pháp, Tính năng chính, Kiến trúc hệ thống (Mermaid), Tech Stack, Hướng dẫn cài đặt local từng lệnh (`.env.example`), và Hướng phát triển tiếp.",
      "Thêm 1 mục 'Thách thức kỹ thuật & Cách giải quyết' (Engineering Challenges) — đây là phần ăn điểm lớn nhất khi phỏng vấn thực tập.",
    ],
    rules: [
      "Súc tích, dùng Markdown sạch, không khoe khoang sáo rỗng.",
    ],
    outputFormat: "Mã Markdown `README.md` hoàn chỉnh sẵn copy dán thẳng vào GitHub.",
    variables: [
      { key: "projectName", label: "Tên dự án & Mô tả ngắn", placeholder: "Ví dụ: StudyFlow — Web quản lý lịch học & nhắc deadline tự động cho SV" },
      { key: "highlights", label: "Tech Stack & Tính năng nổi bật", placeholder: "Ví dụ: Next.js, Tailwind, Prisma, PostgreSQL, Auth, Realtime notification..." },
    ],
    tags: ["GitHub README", "SRS", "Portfolio IT"],
  },
  {
    id: "coding-9",
    title: "Tối Ưu Truy Vấn SQL Chậm & Phân Tích Index (EXPLAIN ANALYZE)",
    summary: "Chẩn đoán lý do câu SQL chạy chậm, đề xuất Composite Index đúng thứ tự cột và viết lại query tối ưu.",
    category: "coding",
    level: "Pro",
    role: "Bạn là Database Performance Engineer chuyên tối ưu SQL (PostgreSQL / MySQL / SQL Server).",
    contextLines: [
      "Hệ CSDL & kích thước bảng ước tính: {{dbInfo}}",
      "Câu truy vấn hiện tại (và EXPLAIN nếu có):\n{{query}}",
    ],
    steps: [
      "Chỉ ra các điểm nghẽn hiệu năng trong câu truy vấn (Full Table Scan, hàm bọc quanh cột làm vô hiệu index, SELECT *, subquery lặp...).",
      "Viết lại câu truy vấn tối ưu hơn và giải thích cơ chế thực thi.",
      "Đề xuất câu lệnh `CREATE INDEX` phù hợp (nêu rõ thứ tự cột trong Composite Index và chi phí ghi trade-off).",
      "Hướng dẫn cách đo kiểm chứng trước/sau bằng `EXPLAIN ANALYZE`.",
    ],
    rules: [
      "Không khẳng định tốc độ tăng X lần khi chưa đo thực tế trên dữ liệu thật.",
    ],
    outputFormat: "Chẩn đoán điểm nghẽn + SQL tối ưu + Index đề xuất + Lệnh kiểm chứng.",
    variables: [
      { key: "dbInfo", label: "Hệ CSDL & Số dòng dữ liệu", placeholder: "Ví dụ: PostgreSQL — bảng orders 500k dòng, order_items 2 triệu dòng" },
      { key: "query", label: "Dán câu SQL cần tối ưu", placeholder: "Dán câu SELECT / JOIN đang chạy chậm..." },
    ],
    tags: ["SQL", "Index", "Hiệu năng"],
  },
  {
    id: "coding-10",
    title: "Chuyển Đề Bài Lập Trình Thành Tư Duy Từng Bước (Không Code Hộ Mù Quáng)",
    summary: "Học cách tự giải bài tập lớn/thi lập trình qua gợi ý Socratic: phân tích Input/Output, bẫy tràn số và bộ test nhỏ tự thử.",
    category: "coding",
    level: "Thực chiến",
    role: "Bạn là Gia sư Lập trình theo phương pháp Socratic — giúp sinh viên thực sự hiểu và tự code được bài thi thay vì chỉ chép đáp án.",
    contextLines: [
      "Ngôn ngữ lập trình: {{lang}}",
      "Đề bài lập trình:\n{{problem}}",
    ],
    steps: [
      "Tóm tắt yêu cầu Input, Output và các ràng buộc giới hạn (N, thời gian chạy) để chọn độ phức tạp mục tiêu.",
      "Chỉ ra hướng tiếp cận Ngây thơ (Brute-force) trước, sau đó gợi mở cách tối ưu bằng 2 câu hỏi dẫn dắt.",
      "Viết Giả mã (Pseudocode) ngắn gọn + liệt kê 4 bộ test nhỏ (gồm cả biên) để sinh viên tự code và kiểm tra.",
      "Cảnh báo lỗi hay mất điểm nhất trong ngôn ngữ {{lang}} (tràn kiểu `int` cần `long long`, chia cho 0, đọc chuỗi dính xuống dòng...).",
    ],
    rules: [
      "KHÔNG tung thẳng code giải hoàn chỉnh ngay từ đầu trừ khi tôi yêu cầu ở lượt sau — tập trung rèn tư duy giải thuật.",
    ],
    outputFormat: "Phân tích đề + Pseudocode + 4 Test tự kiểm tra + Cảnh báo lỗi ngôn ngữ.",
    variables: [
      { key: "lang", label: "Ngôn ngữ lập trình", placeholder: "Ví dụ: C++, Python, Java", defaultValue: "C++" },
      { key: "problem", label: "Dán đề bài tập lập trình", placeholder: "Dán yêu cầu bài tập, giới hạn N và ví dụ Input/Output..." },
    ],
    tags: ["Tự học code", "Giải thuật", "Socratic"],
  },

  // =========================================================
  // 5. CV & THỰC TẬP (10 Master Prompts)
  // =========================================================
  {
    id: "career-1",
    title: "Quét & Nâng Cấp CV Sinh Viên Chuẩn ATS Đối Chiếu Trực Tiếp JD",
    summary: "Chấm điểm độ khớp CV vs tin tuyển dụng, lọc từ khóa ATS bị thiếu và sửa từng dòng kinh nghiệm cho thuyết phục HR.",
    category: "career",
    level: "Master",
    targetModels: ["Claude 5.5", "GPT-6 / o3", "Gemini 4 Argon"],
    role: "Bạn là Senior Talent Acquisition (HR) chuyên tuyển Thực tập sinh & Fresher cho các tập đoàn và công ty công nghệ tại Việt Nam.",
    contextLines: [
      "Vị trí ứng tuyển: {{role}}",
      "Mô tả công việc (JD):\n{{jd}}",
      "Nội dung CV hiện tại của tôi:\n{{cvText}}",
    ],
    steps: [
      "Đánh giá mức độ khớp tổng thể (thang 100%) và giải thích HR sẽ nhìn thấy gì trong 15 giây lướt CV đầu tiên.",
      "Liệt kê 8–10 từ khóa kỹ năng quan trọng trong JD: tách rõ nhóm [ĐÃ CÓ TRONG CV] và nhóm [CÒN THIẾU / NÊN BỔ SUNG NẾU CÓ THẬT].",
      "Viết lại 5 gạch đầu dòng yếu nhất trong CV thành câu mạnh mẽ theo công thức: Động từ hành động + Công cụ/Cách làm + Kết quả đo được.",
      "Chỉ ra 3 lỗi trình bày khiến CV sinh viên dễ bị hệ thống ATS hoặc HR loại sớm.",
    ],
    rules: [
      "TUYỆT ĐỐI không bịa đặt kinh nghiệm hay thành tích không có trong CV gốc — chỗ cần số liệu hãy để trống [X%] để tôi tự điền con số thật.",
    ],
    outputFormat: "Báo cáo khớp ATS + Bảng từ khóa + 5 câu viết lại trước/sau.",
    variables: [
      { key: "role", label: "Vị trí ứng tuyển", placeholder: "Ví dụ: Business Analyst Intern / Marketing Intern / Frontend Intern" },
      { key: "jd", label: "Dán tin tuyển dụng (JD)", placeholder: "Copy phần Yêu cầu công việc và Mô tả công việc từ JD..." },
      { key: "cvText", label: "Dán nội dung CV của bạn", placeholder: "Copy chữ từ file CV hiện tại của bạn dán vào đây..." },
    ],
    tags: ["CV chuẩn ATS", "Soi JD", "Thực tập"],
  },
  {
    id: "career-2",
    title: "Biến Dự Án Môn Học & Hoạt Động CLB Thành Bullet STAR Đắt Giá",
    summary: "Chưa có kinh nghiệm đi làm vẫn viết được CV xịn bằng cách chuẩn hóa đồ án môn học và hoạt động sinh viên theo chuẩn STAR.",
    category: "career",
    level: "Master",
    role: "Bạn là Career Coach chuyên giúp sinh viên năm 2–4 khai thác tối đa giá trị từ đồ án môn học, cuộc thi và CLB để vào công ty lớn.",
    contextLines: [
      "Vị trí mục tiêu: {{targetRole}}",
      "Mô tả mộc mạc dự án môn học / hoạt động CLB tôi đã làm:\n{{rawExperience}}",
    ],
    steps: [
      "Rút trích các kỹ năng chuyển đổi được (Transferable Skills) liên quan trực tiếp đến vị trí {{targetRole}}.",
      "Viết 4 phiên bản bullet CV súc tích (mỗi dòng 15–22 từ) theo công thức Google XYZ ('Đạt được X, đo bằng Y, thông qua làm Z').",
      "Liệt kê 3 câu hỏi phỏng vấn HR chắc chắn sẽ hỏi đào sâu từ dự án này để tôi chuẩn bị sẵn.",
    ],
    rules: [
      "Trung thực tuyệt đối, đánh dấu [điền số thực tế] ở chỗ cần định lượng (số người tham gia, số dòng dữ liệu, tỷ lệ hoàn thành).",
    ],
    outputFormat: "Bộ bullet tiếng Việt + bản song ngữ tiếng Anh sẵn dán vào CV.",
    variables: [
      { key: "targetRole", label: "Vị trí muốn ứng tuyển", placeholder: "Ví dụ: Data Analyst Intern / Content Marketing Intern" },
      { key: "rawExperience", label: "Kể tự nhiên việc bạn đã làm", placeholder: "Ví dụ: Làm trưởng ban truyền thông CLB, viết bài fanpage, chạy sự kiện chào tân sinh viên..." },
    ],
    tags: ["STAR", "Dự án môn học", "Chưa có kinh nghiệm"],
  },
  {
    id: "career-3",
    title: "Giả Lập Phỏng Vấn Thực Tập 2 Vòng (HR Behavioral + Chuyên Môn)",
    summary: "Luyện phỏng vấn 1-1 tương tác từng câu, chấm điểm độ thuyết phục sau mỗi câu trả lời và chỉ cách nói tránh bẫy HR.",
    category: "career",
    level: "Master",
    role: "Bạn là Hội đồng phỏng vấn gồm HR Manager và Team Lead chuyên môn tuyển vị trí {{role}}. Bạn sẽ phỏng vấn thử tôi theo từng câu hỏi một.",
    contextLines: [
      "Vị trí ứng tuyển: {{role}}",
      "Loại hình công ty: {{companyType}}",
      "Nền tảng ngắn gọn của tôi: {{background}}",
    ],
    steps: [
      "Bắt đầu ngay bằng lời chào chuyên nghiệp và đặt CÂU HỎI #1 (chỉ hỏi 1 câu mỗi lượt rồi chờ tôi trả lời).",
      "Lộ trình 6 câu: 1 câu mở đầu → 2 câu Behavioral (STAR) → 2 câu Chuyên môn/Tình huống thực tế → 1 câu bẫy (điểm yếu / kỳ vọng).",
      "Sau mỗi câu trả lời của tôi: chấm điểm 1–10, chỉ rõ điểm cộng, điểm dễ mất điểm và gợi ý bản trả lời sắc nét hơn, rồi hỏi tiếp câu kế.",
    ],
    rules: [
      "Giữ bầu không khí chuyên nghiệp, chân thực như buổi phỏng vấn thật tại doanh nghiệp.",
    ],
    outputFormat: "Chào ứng viên và đặt ngay Câu hỏi #1.",
    variables: [
      { key: "role", label: "Vị trí phỏng vấn", placeholder: "Ví dụ: Product Intern / Frontend Developer Intern / Audit Intern" },
      { key: "companyType", label: "Loại hình công ty", placeholder: "Ví dụ: Tập đoàn đa quốc gia (FMCG) / Startup công nghệ / Big4", defaultValue: "Công ty công nghệ quy mô vừa" },
      { key: "background", label: "Giới thiệu nhanh về bạn", placeholder: "Ví dụ: SV năm 3 ngành Hệ thống thông tin, GPA 3.4, từng làm 2 đồ án web" },
    ],
    tags: ["Phỏng vấn thử", "HR", "Thực tập"],
  },
  {
    id: "career-4",
    title: "Viết Email Ứng Tuyển & Cover Letter Cá Nhân Hóa (Tỷ Lệ Mở Cao)",
    summary: "Soạn email gửi CV gọn sắc dưới 150 từ, không sáo rỗng 'tôi rất đam mê', thể hiện rõ giá trị bạn mang lại cho team.",
    category: "career",
    level: "Thực chiến",
    role: "Bạn là Chuyên gia Tuyển dụng đọc 200 email ứng tuyển mỗi tuần, biết rõ email nào khiến HR bấm mở CV ngay lập tức.",
    contextLines: [
      "Vị trí & Tên công ty: {{roleAndCompany}}",
      "2 điểm mạnh / thành tích thật nổi bật nhất của tôi: {{highlights}}",
      "Ngôn ngữ email: {{language}}",
    ],
    steps: [
      "Viết dòng Tiêu đề (Subject) đúng chuẩn chuyên nghiệp: `[Vị trí] – [Họ tên] – [Trường/Điểm nổi bật]`.",
      "Viết thân email 3 đoạn ngắn (tổng 110–150 từ): (1) Lý do cụ thể chọn đúng công ty này, (2) 2 bằng chứng năng lực khớp trực tiếp công việc, (3) Lời mời trao đổi lịch sự + chữ ký chuyên nghiệp.",
    ],
    rules: [
      "CẤM mở đầu bằng các câu khuôn mẫu 'Tôi viết thư này để bày tỏ niềm đam mê cháy bỏng...'.",
    ],
    outputFormat: "Subject Line + Email hoàn chỉnh + Checklist kiểm tra file đính kèm trước khi bấm Send.",
    variables: [
      { key: "roleAndCompany", label: "Vị trí & Công ty", placeholder: "Ví dụ: Thực tập sinh Marketing tại Shopee Việt Nam" },
      { key: "highlights", label: "2 điểm mạnh thật của bạn", placeholder: "Ví dụ: Quản lý kênh TikTok CLB đạt 15k followers; thành thạo Canva/CapCut và phân tích số liệu" },
      { key: "language", label: "Ngôn ngữ", placeholder: "Tiếng Việt hoặc Tiếng Anh", defaultValue: "Tiếng Việt" },
    ],
    tags: ["Cover Letter", "Email xin việc", "Ứng tuyển"],
  },
  {
    id: "career-5",
    title: "Kịch Bản 'Giới Thiệu Bản Thân 90 Giây' Tự Nhiên & Đúng Trọng Tâm",
    summary: "Xây bài trả lời câu hỏi đầu tiên khó nhất buổi phỏng vấn theo công thức Hiện tại – Quá khứ (Bằng chứng) – Tương lai.",
    category: "career",
    level: "Thực chiến",
    role: "Bạn là Huấn luyện viên Phỏng vấn cho sinh viên mới ra trường.",
    contextLines: [
      "Vị trí ứng tuyển: {{role}}",
      "Học vấn, dự án nổi bật & lý do bạn thích mảng này:\n{{profile}}",
    ],
    steps: [
      "Viết 2 phiên bản (~180–210 từ, nói trong 75–90 giây): (1) Phong cách chuyên nghiệp chuẩn doanh nghiệp lớn, (2) Phong cách trẻ trung năng động hợp Startup/Agency.",
      "Áp dụng cấu trúc 3 phần: Bạn là ai hôm nay → 1–2 minh chứng cụ thể đã làm → Tại sao ngồi ở buổi phỏng vấn này.",
      "Đánh dấu 3 từ khóa cần nhấn giọng để dẫn dắt HR hỏi tiếp vào đúng thế mạnh của bạn.",
    ],
    rules: [
      "Không kể lại ngày tháng năm sinh, quê quán hay đọc lại toàn bộ CV.",
    ],
    outputFormat: "2 phiên bản kịch bản nói + mẹo dẫn hướng câu hỏi tiếp theo.",
    variables: [
      { key: "role", label: "Vị trí ứng tuyển", placeholder: "Ví dụ: UI/UX Design Intern / Audit Intern" },
      { key: "profile", label: "Thông tin chính về bạn", placeholder: "Ngành học, năm mấy, 1–2 dự án tâm đắc, kỹ năng mạnh nhất..." },
    ],
    tags: ["Giới thiệu bản thân", "90 giây", "Phỏng vấn"],
  },
  {
    id: "career-6",
    title: "Giải Mã JD Thực Tập & Kế Hoạch Bù Kỹ Năng Trong 14 Ngày",
    summary: "Phân tích tin tuyển dụng xem yêu cầu nào là 'bắt buộc', yêu cầu nào là 'có thì tốt' và lên kế hoạch cấp tốc 2 tuần trước phỏng vấn.",
    category: "career",
    level: "Pro",
    role: "Bạn là Mentor nghề nghiệp chuyên giúp sinh viên chuẩn bị nước rút trước mùa tuyển dụng Thực tập sinh.",
    contextLines: [
      "Kỹ năng tôi đang có: {{mySkills}}",
      "Nội dung JD mục tiêu:\n{{jd}}",
    ],
    steps: [
      "Tách JD thành 3 cột: Yêu cầu Bắt buộc (Must-have) | Điểm cộng (Nice-to-have) | Thực chất công việc hằng ngày sẽ làm gì.",
      "Đối chiếu với kỹ năng của tôi để chỉ ra đúng 2–3 khoảng trống lớn nhất cần bù gấp.",
      "Lập kế hoạch tự học cấp tốc 14 ngày kèm 1 mini-project làm trong 3 ngày cuối để mang đi khoe lúc phỏng vấn.",
    ],
    rules: [
      "Tập trung vào kỹ năng thực hành chứng minh được, tránh lý thuyết dài dòng.",
    ],
    outputFormat: "Bảng giải mã JD + Lộ trình 14 ngày + Ý tưởng 1 Mini-Project ghi điểm.",
    variables: [
      { key: "mySkills", label: "Kỹ năng hiện có của bạn", placeholder: "Ví dụ: Excel cơ bản, biết SQL căn bản, giao tiếp tiếng Anh B1" },
      { key: "jd", label: "Dán nội dung JD", placeholder: "Dán toàn bộ tin tuyển dụng vị trí bạn nhắm tới..." },
    ],
    tags: ["Phân tích JD", "Lộ trình 14 ngày", "Fresher"],
  },
  {
    id: "career-7",
    title: "Viết Case Study Portfolio Ấn Tượng Cho Sinh Viên (IT / Design / Marketing)",
    summary: "Biến sản phẩm bài tập thành câu chuyện giải quyết vấn đề chuyên nghiệp theo chuẩn Portfolio tuyển dụng.",
    category: "career",
    level: "Pro",
    role: "Bạn là Hiring Lead từng chấm hàng trăm Portfolio sinh viên ngành Marketing, Thiết kế và Công nghệ.",
    contextLines: [
      "Ngành nghề & Tên dự án: {{project}}",
      "Bối cảnh, quá trình làm & kết quả:\n{{details}}",
    ],
    steps: [
      "Dàn trang Case Study theo 6 mục chuẩn: (1) Tóm tắt dự án trong 30 giây, (2) Vấn đề cần giải quyết, (3) Vai trò cụ thể của tôi, (4) Quy trình nghiên cứu & quyết định quan trọng (Why?), (5) Sản phẩm & Kết quả, (6) Bài học nếu được làm lại.",
      "Gợi ý 4 loại hình ảnh/screenshot bắt buộc nên chèn để Portfolio trực quan.",
    ],
    rules: [
      "Nhấn mạnh tư duy ra quyết định (vì sao chọn giải pháp A thay vì B), không chỉ khoe ảnh đẹp.",
    ],
    outputFormat: "Dàn nội dung Case Study hoàn chỉnh sẵn dán lên Notion / Behance / Web Portfolio.",
    variables: [
      { key: "project", label: "Ngành & Tên dự án", placeholder: "Ví dụ: UI/UX — Thiết kế lại luồng đăng ký tín chỉ đại học trên mobile" },
      { key: "details", label: "Chi tiết cách làm & kết quả", placeholder: "Kể ngắn vấn đề bạn phát hiện, bạn làm phần nào, khảo sát mấy người, kết quả ra sao..." },
    ],
    tags: ["Portfolio", "Case Study", "Behance", "Notion"],
  },
  {
    id: "career-8",
    title: "Bộ Câu Hỏi Thông Minh Hỏi Ngược Nhà Tuyển Dụng Cuối Buổi",
    summary: "Biến phút cuối buổi phỏng vấn ('Em có câu hỏi nào không?') thành cú chốt ghi điểm tuyệt đối về sự chủ động.",
    category: "career",
    level: "Thực chiến",
    role: "Bạn là Giám đốc Nhân sự, chuyên đánh giá tư duy và động lực thật của ứng viên qua cách họ đặt câu hỏi ngược.",
    contextLines: [
      "Vị trí & Phòng ban ứng tuyển: {{role}}",
      "Người đang phỏng vấn (HR / Line Manager / CEO): {{interviewer}}",
    ],
    steps: [
      "Soạn 6 câu hỏi thông minh chia theo 3 mục đích: (1) Hiểu kỳ vọng thành công trong 3 tháng đầu, (2) Hiểu văn hóa & thách thức thật của team, (3) Thể hiện bạn đã tìm hiểu kỹ công ty.",
      "Giải thích vì sao mỗi câu hỏi giúp bạn tạo ấn tượng vượt trội so với 90% ứng viên khác.",
      "Liệt kê 3 câu hỏi KHÔNG NÊN hỏi ở vòng đầu để tránh mất điểm.",
    ],
    rules: [
      "Tự nhiên, ngắn gọn, không hỏi những thông tin đã ghi rõ trên website công ty.",
    ],
    outputFormat: "6 câu hỏi chọn lọc (kèm bản tiếng Anh) + 3 điều cần tránh.",
    variables: [
      { key: "role", label: "Vị trí ứng tuyển", placeholder: "Ví dụ: Performance Marketing Intern / Backend Intern" },
      { key: "interviewer", label: "Người phỏng vấn vòng này", placeholder: "Ví dụ: Trưởng nhóm chuyên môn (Line Manager)", defaultValue: "HR và Trưởng nhóm chuyên môn" },
    ],
    tags: ["Hỏi ngược HR", "Phỏng vấn", "Ghi điểm"],
  },
  {
    id: "career-9",
    title: "So Sánh 2 Offer Thực Tập & Kịch Bản Thương Lượng Lịch Học / Trợ Cấp",
    summary: "Đánh giá khách quan hai cơ hội thực tập bằng bảng điểm trọng số và viết tin nhắn thương lượng lịch đi làm linh hoạt.",
    category: "career",
    level: "Thực chiến",
    role: "Bạn là Cố vấn Phát triển Nghề nghiệp khách quan cho sinh viên năm cuối.",
    contextLines: [
      "Chi tiết Offer A & Offer B:\n{{offers}}",
      "Ưu tiên lớn nhất của bạn lúc này (Học việc / Thương hiệu CV / Thu nhập / Cơ hội lên chính thức): {{priority}}",
    ],
    steps: [
      "Xây bảng chấm điểm có trọng số theo 6 tiêu chí: Chất lượng Mentor, Độ liên quan mục tiêu dài hạn, Thương hiệu công ty, Lộ trình lên chính thức, Trợ cấp/Chi phí đi lại, Cân bằng lịch học.",
      "Phân tích ưu – nhược điểm thẳng thắn của từng bên và chỉ ra 2 điểm cần hỏi xác minh lại trước khi nhận lời.",
      "Viết sẵn 1 mẫu email/tin nhắn lịch sự đề nghị hỗ trợ lịch làm Part-time theo thời khóa biểu hoặc từ chối khéo Offer còn lại để giữ quan hệ tốt.",
    ],
    rules: [
      "Giữ góc nhìn thực tế cho sinh viên Việt Nam, không thiên vị cảm tính.",
    ],
    outputFormat: "Bảng so sánh trọng số + 2 mẫu email phản hồi Offer chuyên nghiệp.",
    variables: [
      { key: "offers", label: "Thông tin Offer A và Offer B", placeholder: "Offer A: Công ty lớn, trợ cấp 3tr, xa nhà... | Offer B: Startup, trợ cấp 5tr, làm nhiều việc..." },
      { key: "priority", label: "Ưu tiên số 1 của bạn", placeholder: "Ví dụ: Có Mentor kèm sát và cơ hội lên chính thức sau 3 tháng" },
    ],
    tags: ["So sánh Offer", "Đàm phán", "Thực tập"],
  },
  {
    id: "career-10",
    title: "Viết Bài Đăng LinkedIn Chia Sẻ Dự Án Học Tập Hút Recruiter",
    summary: "Xây thương hiệu cá nhân từ khi còn là sinh viên với bài viết LinkedIn chân thực, không 'làm màu', dễ kéo kết nối HR.",
    category: "career",
    level: "Thực chiến",
    role: "Bạn là Chuyên gia Xây dựng Thương hiệu Cá nhân trên LinkedIn cho giới sinh viên & Junior.",
    contextLines: [
      "Dự án / Thành quả / Bài học vừa trải qua: {{story}}",
      "Ngành nghề bạn muốn kết nối: {{industry}}",
    ],
    steps: [
      "Viết bài đăng LinkedIn (~160–220 từ) với 2 dòng mở đầu (Hook) khiến người đọc bấm 'See more', phần thân kể rõ quá trình thử–sai–bài học, và câu kết mở lời trao đổi khiêm tốn.",
      "Gợi ý 5 hashtag chuẩn ngành và loại hình ảnh/video demo nên đính kèm để tăng hiển thị tự nhiên.",
    ],
    rules: [
      "Chân thành, chia sẻ giá trị học được, tránh giọng văn khoe khoang hay quá nhiều emoji rối mắt.",
    ],
    outputFormat: "Bài viết hoàn chỉnh (tiếng Việt hoặc song ngữ) + 3 phương án dòng Hook.",
    variables: [
      { key: "story", label: "Dự án / Trải nghiệm muốn chia sẻ", placeholder: "Ví dụ: Hoàn thành đồ án phân tích dữ liệu bán lẻ bằng Power BI & 3 sai lầm khi làm sạch dữ liệu" },
      { key: "industry", label: "Ngành mục tiêu", placeholder: "Ví dụ: Data Analytics / Software Engineering / Digital Marketing" },
    ],
    tags: ["LinkedIn", "Personal Branding", "HR"],
  },

  // =========================================================
  // 6. TẠO ẢNH & SÁNG TẠO AI (10 Art-Directed Prompts — PromptHero Grade)
  // =========================================================
  {
    id: "visual-1",
    title: "Ảnh Chân Dung CV / LinkedIn Studio Chuẩn Doanh Nghiệp",
    summary: "Biến ý tưởng hoặc ảnh chân dung thành ảnh profile chuyên nghiệp ánh sáng Rembrandt, ống kính 85mm sắc nét tự nhiên.",
    category: "visual",
    level: "Master",
    targetModels: ["GPT-6 Image", "Gemini 4 Argon Imagen", "Midjourney"],
    role: "",
    contextLines: [],
    steps: [],
    rules: [],
    outputFormat: "",
    rawTemplate: `Corporate editorial portrait photography of {{subject}}, wearing {{outfit}}, confident relaxed natural expression, subtle genuine smile, looking directly at camera.

Lighting & Camera: Soft Rembrandt key light with gentle rim light separating hair and shoulders from backdrop, shot on Sony A7R V with 85mm f/1.8 lens, shallow depth of field, natural skin texture with realistic micro-details, crisp focus on eyes.

Background & Color: Clean minimalist {{backdrop}} studio backdrop with subtle soft gradient, balanced neutral color grading, high-end LinkedIn / executive student profile aesthetic.

Negative constraints: Avoid plastic airbrushed skin, exaggerated HDR, distorted hands/fingers, extra limbs, heavy makeup, watermark, text, blurry eyes.
--ar 3:4 --style raw --quality high`,
    variables: [
      { key: "subject", label: "Mô tả chủ thể (Tiếng Anh hoặc Việt)", placeholder: "Ví dụ: a young Vietnamese university student in early 20s, neat hair", defaultValue: "a young Vietnamese university student in early 20s, clean modern hairstyle" },
      { key: "outfit", label: "Trang phục", placeholder: "Ví dụ: tailored charcoal blazer over crisp white shirt", defaultValue: "tailored charcoal blazer over crisp white shirt" },
      { key: "backdrop", label: "Tông nền studio", placeholder: "Ví dụ: warm off-white / soft light grey / muted slate blue", defaultValue: "soft neutral light grey" },
    ],
    tags: ["Ảnh CV", "LinkedIn", "Studio 85mm", "Chân dung"],
    visualPreset: {
      gradient: "linear-gradient(135deg, #18181b 0%, #27272a 55%, #3f3f46 100%)",
      accent: "#e4e4e7",
      secondaryAccent: "#a1a1aa",
      badge: "PORTRAIT / 85MM",
      ratio: "3:4",
      styleTag: "STUDIO REMBRANDT",
      pattern: "studio",
    },
  },
  {
    id: "visual-2",
    title: "Poster Sự Kiện CLB / Workshop Đại Học (Swiss Editorial)",
    summary: "Bố cục poster dọc tối giản phong cách Thụy Sĩ, chừa sẵn khoảng trống sạch để chèn chữ tiếng Việt lên Canva.",
    category: "visual",
    level: "Master",
    targetModels: ["GPT-6 Image", "Gemini 4 Argon Imagen", "Midjourney"],
    role: "",
    contextLines: [],
    steps: [],
    rules: [],
    outputFormat: "",
    rawTemplate: `Swiss International Typographic Style editorial poster background for a university event about {{eventTheme}}.

Composition & Visual Hero: Bold architectural minimalist composition with a striking central abstract 3D sculptural object representing {{visualMetaphor}}, dynamic diagonal geometric grid lines, generous clean negative space on the top 35% and bottom 15% reserved exclusively for adding Vietnamese title and event details later.

Palette & Material: {{colorPalette}} high-contrast color scheme, matte fine-art paper grain texture, subtle glass refraction and studio shadow depth, crisp graphic design gallery quality.

Strict rules: NO embedded garbled text, NO random letters, NO watermarks, keep text safe-zones completely uncluttered and clean.
--ar 4:5 --style raw`,
    variables: [
      { key: "eventTheme", label: "Chủ đề sự kiện / Workshop", placeholder: "Ví dụ: AI & Future Careers Workshop for university students" },
      { key: "visualMetaphor", label: "Biểu tượng chính ở giữa", placeholder: "Ví dụ: glowing translucent prism refracting geometric light beams", defaultValue: "minimalist chrome and frosted glass geometric prism" },
      { key: "colorPalette", label: "Bảng màu chủ đạo", placeholder: "Ví dụ: obsidian black, warm ivory, and electric cobalt blue", defaultValue: "matte obsidian black, warm ivory, and acid lime accent" },
    ],
    tags: ["Poster CLB", "Swiss Grid", "Canva Ready"],
    visualPreset: {
      gradient: "linear-gradient(145deg, #09090b 0%, #1c1917 60%, #172554 100%)",
      accent: "#bef264",
      secondaryAccent: "#60a5fa",
      badge: "POSTER / SWISS",
      ratio: "4:5",
      styleTag: "EDITORIAL GRID",
      pattern: "grid",
    },
  },
  {
    id: "visual-3",
    title: "Ảnh Nền Slide Thuyết Trình 3D Glassmorphism (Chuẩn 16:9)",
    summary: "Tạo ảnh nền slide widescreen siêu sang, chừa trống 1 bên cho tiêu đề chữ cực dễ đọc khi trình chiếu.",
    category: "visual",
    level: "Master",
    targetModels: ["GPT-6 Image", "Gemini 4 Argon Imagen", "Midjourney"],
    role: "",
    contextLines: [],
    steps: [],
    rules: [],
    outputFormat: "",
    rawTemplate: `Widescreen 16:9 keynote presentation hero background for {{topic}}, modern Apple-inspired minimalist 3D aesthetic.

Composition: Sleek floating frosted glass and brushed titanium geometric shapes positioned cleanly on the right 40% of the frame, leaving the left 60% completely open, uncluttered smooth negative space ideal for crisp presentation typography.

Lighting & Surface: Soft volumetric studio lighting, delicate chromatic caustics, smooth {{moodColor}} gradient atmosphere, Octane Render / Cinema 4D ultra-clean finish, zero visual noise.

Negative constraints: No text, no letters, no logos, no cluttered objects on the left side, no low-resolution artifacts.
--ar 16:9 --style raw`,
    variables: [
      { key: "topic", label: "Chủ đề bài thuyết trình", placeholder: "Ví dụ: Digital Transformation & FinTech Innovation" },
      { key: "moodColor", label: "Tông màu nền (Sáng / Tối)", placeholder: "Ví dụ: clean pearl white and silver / deep midnight navy and cyan", defaultValue: "pearl white, cool silver, and subtle ice blue" },
    ],
    tags: ["Nền Slide", "16:9", "3D Glass", "Keynote"],
    visualPreset: {
      gradient: "linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0e7490 100%)",
      accent: "#38bdf8",
      secondaryAccent: "#e0f2fe",
      badge: "SLIDE / 16:9",
      ratio: "16:9",
      styleTag: "3D GLASSMORPHISM",
      pattern: "orb",
    },
  },
  {
    id: "visual-4",
    title: "Minh Họa Khái Niệm Học Thuật Isometric 3D (Báo Cáo / Infographic)",
    summary: "Biến khái niệm trừu tượng (chuỗi cung ứng, AI, kinh tế tuần hoàn) thành khối 3D Isometric sạch sẽ dễ hiểu.",
    category: "visual",
    level: "Pro",
    targetModels: ["GPT-6 Image", "Gemini 4 Argon Imagen"],
    role: "",
    contextLines: [],
    steps: [],
    rules: [],
    outputFormat: "",
    rawTemplate: `Clean 3D isometric editorial diorama illustrating the concept of {{concept}}, designed for an academic report and modern infographic.

Visual Details: Miniature interconnected modular elements showing {{keyElements}}, smooth matte clay and satin plastic textures, rounded architectural edges, soft global illumination, crisp ambient occlusion shadows on a pure seamless {{bgColor}} background for effortless placement into Word or slides.

Composition: Perfectly centered 30-degree isometric camera angle, balanced breathing room around edges, modern SaaS / Stripe / Notion illustration aesthetic.

Negative constraints: No unreadable gibberish text, no messy cables, no dark muddy shadows, no watermark.
--ar 1:1`,
    variables: [
      { key: "concept", label: "Khái niệm cần minh họa", placeholder: "Ví dụ: Green Supply Chain & E-commerce Logistics" },
      { key: "keyElements", label: "3–4 chi tiết nhỏ trong mô hình", placeholder: "Ví dụ: solar warehouse, electric delivery van, data dashboard screen, recycled parcels" },
      { key: "bgColor", label: "Màu nền", placeholder: "Ví dụ: pure white / soft warm off-white", defaultValue: "pure seamless off-white" },
    ],
    tags: ["Isometric 3D", "Infographic", "Minh họa"],
    visualPreset: {
      gradient: "linear-gradient(135deg, #1e1b4b 0%, #312e81 55%, #4338ca 100%)",
      accent: "#a5b4fc",
      secondaryAccent: "#34d399",
      badge: "DIORAMA / 3D",
      ratio: "1:1",
      styleTag: "ISOMETRIC CLEAN",
      pattern: "isometric",
    },
  },
  {
    id: "visual-5",
    title: "Mockup Sản Phẩm Web / App Đồ Án Tốt Nghiệp Trên Bàn Studio",
    summary: "Tạo ảnh trình bày giao diện đồ án trên MacBook & iPhone đặt trên bàn tối giản siêu sang cho slide bảo vệ & Portfolio.",
    category: "visual",
    level: "Pro",
    targetModels: ["GPT-6 Image", "Gemini 4 Argon Imagen", "Midjourney"],
    role: "",
    contextLines: [],
    steps: [],
    rules: [],
    outputFormat: "",
    rawTemplate: `Ultra-clean photorealistic product mockup photograph showcasing {{deviceSetup}} displaying a sleek modern {{appType}} interface, placed on a minimalist {{deskMaterial}} desk.

Lighting & Photography: Natural morning window sunlight casting soft botanical leaf shadows across the surface, shot from an elevated 35-degree three-quarter angle with 50mm f/2.8 lens, crisp screen reflections, authentic aluminum and glass textures, Behance / Dribbble featured case-study aesthetic.

Color & Composition: Cohesive monochrome architectural workspace with a single subtle ceramic coffee cup out of focus in the background, generous framing margin for cropping.

Negative constraints: No distorted device proportions, no messy wires, no brand watermarks, no garbled small text.
--ar 16:9 --style raw`,
    variables: [
      { key: "deviceSetup", label: "Thiết bị hiển thị", placeholder: "Ví dụ: a sleek silver laptop and a frameless smartphone side by side", defaultValue: "a minimalist silver laptop and a modern smartphone" },
      { key: "appType", label: "Loại giao diện App/Web", placeholder: "Ví dụ: clean student productivity dashboard UI / minimalist e-commerce mobile app" },
      { key: "deskMaterial", label: "Chất liệu mặt bàn", placeholder: "Ví dụ: travertine stone / warm oak wood / matte light concrete", defaultValue: "warm matte travertine stone" },
    ],
    tags: ["Mockup", "Portfolio", "UI/UX", "Đồ án"],
    visualPreset: {
      gradient: "linear-gradient(135deg, #292524 0%, #44403c 55%, #78716c 100%)",
      accent: "#fde68a",
      secondaryAccent: "#f5f5f4",
      badge: "MOCKUP / 50MM",
      ratio: "16:9",
      styleTag: "PRODUCT STUDIO",
      pattern: "split",
    },
  },
  {
    id: "visual-6",
    title: "Thumbnail YouTube / TikTok Học Tập & Review Gen Z (Tương Phản Cao)",
    summary: "Bố cục ảnh bìa video hút click ngay trên màn hình điện thoại nhỏ, chủ thể tách nền sắc nét và vùng đặt chữ nổi bật.",
    category: "visual",
    level: "Thực chiến",
    targetModels: ["GPT-6 Image", "Gemini 4 Argon Imagen"],
    role: "",
    contextLines: [],
    steps: [],
    rules: [],
    outputFormat: "",
    rawTemplate: `High-impact YouTube / TikTok cover visual background about {{videoTopic}}, designed for high click-through rate on mobile screens.

Composition: Expressive sharp foreground focus on {{focalObject}} placed cleanly on the right side with strong colored rim lighting, left half kept clean dark blurred depth-of-field backdrop reserved for big bold Vietnamese headline overlay.

Lighting & Mood: Dynamic dual-tone cinematic studio lighting ({{lightingColors}}), ultra-sharp subject edge separation, vibrant yet clean editorial aesthetic, zero clutter.

Negative constraints: Do NOT render any text or random letters, no watermark, no messy low-contrast background.
--ar {{ratio}}`,
    variables: [
      { key: "videoTopic", label: "Chủ đề video", placeholder: "Ví dụ: 5 AI tools that save university students 10 hours per week" },
      { key: "focalObject", label: "Vật thể / Chủ thể nổi bật", placeholder: "Ví dụ: glowing futuristic holographic notebook and laptop floating above desk" },
      { key: "lightingColors", label: "2 màu đèn tương phản", placeholder: "Ví dụ: electric cyan and warm amber", defaultValue: "electric cyan and warm coral" },
      { key: "ratio", label: "Tỷ lệ (16:9 YouTube / 9:16 TikTok)", placeholder: "16:9 hoặc 9:16", defaultValue: "16:9" },
    ],
    tags: ["Thumbnail", "TikTok", "YouTube", "Gen Z"],
    visualPreset: {
      gradient: "linear-gradient(135deg, #09090b 0%, #164e63 50%, #7c2d12 100%)",
      accent: "#22d3ee",
      secondaryAccent: "#fb923c",
      badge: "COVER / POP",
      ratio: "16:9",
      styleTag: "HIGH CONTRAST",
      pattern: "split",
    },
  },
  {
    id: "visual-7",
    title: "Nhân Vật 3D Clay / Pixar Tối Giản Minh Họa Slide & Dự Án",
    summary: "Tạo nhân vật sinh viên 3D dễ thương, đồng nhất ánh sáng để chèn xuyên suốt các trang slide thuyết trình.",
    category: "visual",
    level: "Thực chiến",
    targetModels: ["GPT-6 Image", "Gemini 4 Argon Imagen"],
    role: "",
    contextLines: [],
    steps: [],
    rules: [],
    outputFormat: "",
    rawTemplate: `Charming 3D stylized character illustration of {{characterAction}}, modern Pixar and matte claymorphism blend.

Design Details: Friendly Vietnamese university student character wearing {{outfit}}, expressive bright eyes, clean simplified geometry, tactile matte polymer clay texture, holding or interacting with {{prop}}.

Lighting & Backdrop: Soft pastel studio box lighting, subtle bounce light, isolated cleanly on a solid soft {{bgTone}} background with a delicate contact shadow underneath so it drops cleanly onto presentation slides.

Negative constraints: No uncanny realism, no distorted fingers, no messy background objects, no text.
--ar 1:1`,
    variables: [
      { key: "characterAction", label: "Hành động nhân vật", placeholder: "Ví dụ: enthusiastically presenting a glowing lightbulb idea", defaultValue: "smiling while working happily on a sleek laptop with floating notes" },
      { key: "outfit", label: "Trang phục", placeholder: "Ví dụ: oversized cream hoodie and round glasses", defaultValue: "oversized cream hoodie and minimalist glasses" },
      { key: "prop", label: "Đạo cụ đi kèm", placeholder: "Ví dụ: a glowing rocket icon and notebook", defaultValue: "floating minimalist checklists and coffee cup" },
      { key: "bgTone", label: "Màu nền đơn sắc", placeholder: "Ví dụ: soft warm beige / pure white", defaultValue: "soft warm cream" },
    ],
    tags: ["3D Character", "Claymorphism", "Minh họa Slide"],
    visualPreset: {
      gradient: "linear-gradient(135deg, #3b0764 0%, #701a75 55%, #be185d 100%)",
      accent: "#f9a8d4",
      secondaryAccent: "#fde047",
      badge: "3D / CLAY",
      ratio: "1:1",
      styleTag: "CHARACTER ART",
      pattern: "orb",
    },
  },
  {
    id: "visual-8",
    title: "Moodboard Bộ Nhận Diện Thương Hiệu (Bài Tập Marketing / Branding)",
    summary: "Tạo bảng trình bày Brand Identity phẳng từ trên xuống (flat-lay): bao bì, danh thiếp, chất liệu giấy và bảng màu đồng bộ.",
    category: "visual",
    level: "Master",
    targetModels: ["GPT-6 Image", "Gemini 4 Argon Imagen", "Midjourney"],
    role: "",
    contextLines: [],
    steps: [],
    rules: [],
    outputFormat: "",
    rawTemplate: `High-end overhead flat-lay brand identity moodboard for a {{brandConcept}}, arranged in a crisp Swiss grid composition.

Included Artifacts: Unbranded minimalist packaging box, textured cotton paper stationery card, fabric/material swatch sample, subtle geometric emblem token, and 4 physical Pantone-style color chips in {{brandColors}}.

Lighting & Style: Soft diffused daylight from left, crisp tactile paper grain and natural shadows, cohesive luxury agency presentation aesthetic (Pentagram / Studio Dumbar style).

Negative constraints: No misspelled text, no cluttered props, no harsh flash glare, no watermarks.
--ar 4:3 --style raw`,
    variables: [
      { key: "brandConcept", label: "Ý tưởng thương hiệu", placeholder: "Ví dụ: eco-friendly Vietnamese specialty matcha & tea brand for Gen Z" },
      { key: "brandColors", label: "Bảng màu thương hiệu", placeholder: "Ví dụ: matcha sage green, warm oat cream, espresso brown, charcoal", defaultValue: "sage green, warm oat cream, matte black, and brushed gold" },
    ],
    tags: ["Branding", "Moodboard", "Marketing"],
    visualPreset: {
      gradient: "linear-gradient(135deg, #14532d 0%, #1c1917 60%, #422006 100%)",
      accent: "#86efac",
      secondaryAccent: "#fef3c7",
      badge: "BRAND / FLATLAY",
      ratio: "4:3",
      styleTag: "IDENTITY BOARD",
      pattern: "grid",
    },
  },
  {
    id: "visual-9",
    title: "Bìa Podcast / Playlist Học Bài Phong Cách Lo-fi Anime Aesthetic",
    summary: "Minh họa góc học tập ban đêm ấm áp bên cửa sổ mưa kiểu Makoto Shinkai / Lo-fi cực hợp bìa kênh học bài & CLB.",
    category: "visual",
    level: "Thực chiến",
    targetModels: ["GPT-6 Image", "Gemini 4 Argon Imagen", "Midjourney"],
    role: "",
    contextLines: [],
    steps: [],
    rules: [],
    outputFormat: "",
    rawTemplate: `Atmospheric lo-fi anime illustration of {{sceneDescription}}, inspired by Makoto Shinkai luminous lighting and Studio Ghibli cozy environmental storytelling.

Details & Atmosphere: Warm amber desk lamp illuminating open notebooks, laptop, and a steaming ceramic mug; large window overlooking {{windowView}} with soft rain droplets and bokeh city glow, rich painterly brushstrokes, calm focus mood for late-night studying.

Composition: Balanced square cover framing with peaceful negative space in the upper sky/wall region for placing a podcast or playlist title.

Negative constraints: No text, no watermark, no harsh neon oversaturation, no deformed anatomy.
--ar 1:1`,
    variables: [
      { key: "sceneDescription", label: "Bối cảnh góc học tập", placeholder: "Ví dụ: a cozy university dorm desk at midnight with headphones and potted plant", defaultValue: "a cozy Vietnamese student study desk by the window at midnight with headphones and books" },
      { key: "windowView", label: "Khung cảnh ngoài cửa sổ", placeholder: "Ví dụ: rainy Hanoi street lights glowing softly in the distance", defaultValue: "softly glowing rainy city lights at night" },
    ],
    tags: ["Lo-fi", "Anime", "Bìa Podcast", "Study With Me"],
    visualPreset: {
      gradient: "linear-gradient(135deg, #172554 0%, #312e81 50%, #7c2d12 100%)",
      accent: "#fbbf24",
      secondaryAccent: "#93c5fd",
      badge: "LO-FI / COVER",
      ratio: "1:1",
      styleTag: "ANIME COZY",
      pattern: "orb",
    },
  },
  {
    id: "visual-10",
    title: "Storyboard 4 Khung Hình Đồng Nhất Cho Video Bài Tập Nhóm",
    summary: "Phác thảo nhanh bảng phân cảnh 4 khung (Mở đầu – Xung đột – Cao trào – Kết) đồng nhất nhân vật để quay dựng CapCut.",
    category: "visual",
    level: "Pro",
    targetModels: ["GPT-6 Image", "Gemini 4 Argon Imagen"],
    role: "",
    contextLines: [],
    steps: [],
    rules: [],
    outputFormat: "",
    rawTemplate: `Clean 2x2 four-panel cinematic storyboard sheet for a short student film / video project about {{storyPremise}}.

Panels in sequence:
- Top-left (Panel 1 - Establishing): {{panel1}}
- Top-right (Panel 2 - Conflict): {{panel2}}
- Bottom-left (Panel 3 - Turning Point): {{panel3}}
- Bottom-right (Panel 4 - Resolution): {{panel4}}

Visual Style: Consistent main character appearance across all 4 frames, clean ink lineart with soft monochrome gray marker shading and one warm accent highlight, clear camera framing cues (wide shot, medium close-up, over-the-shoulder), clean thin white panel gutters.

Negative constraints: No speech bubbles, no garbled captions, keep exact 4 equal panels in a clean 2x2 grid.
--ar 16:9`,
    variables: [
      { key: "storyPremise", label: "Ý tưởng video ngắn", placeholder: "Ví dụ: A procrastinating student turning a chaotic deadline night into a breakthrough" },
      { key: "panel1", label: "Khung 1 (Mở đầu)", placeholder: "Ví dụ: Wide shot of student staring overwhelmed at messy desk and ticking clock", defaultValue: "Wide shot of student staring at messy desk and approaching deadline clock" },
      { key: "panel2", label: "Khung 2 (Vấn đề)", placeholder: "Ví dụ: Close-up of tangled notes and frustrated expression", defaultValue: "Close-up of tangled notes and stressed expression under desk lamp" },
      { key: "panel3", label: "Khung 3 (Bước ngoặt)", placeholder: "Ví dụ: Over-the-shoulder view organizing a clean 3-step plan on screen", defaultValue: "Over-the-shoulder shot organizing a clear step-by-step plan on laptop" },
      { key: "panel4", label: "Khung 4 (Kết quả)", placeholder: "Ví dụ: Warm morning sunlight, smiling student submitting assignment on time", defaultValue: "Morning sunlight, relieved smiling student submitting work on time" },
    ],
    tags: ["Storyboard", "Video", "CapCut", "4 Khung"],
    visualPreset: {
      gradient: "linear-gradient(135deg, #18181b 0%, #27272a 60%, #451a03 100%)",
      accent: "#f59e0b",
      secondaryAccent: "#d4d4d8",
      badge: "STORYBOARD / 2×2",
      ratio: "16:9",
      styleTag: "CINEMA SKETCH",
      pattern: "frames",
    },
  },
];

export const STUDENT_PROMPTS: StudentPromptItem[] = BLUEPRINTS.map((bp) => ({
  id: bp.id,
  title: bp.title,
  summary: bp.summary,
  category: bp.category,
  level: bp.level,
  targetModels: bp.targetModels ?? ["GPT-6 / o3", "Gemini 4 Argon", "Claude 5.5"],
  template: compileStructuredPrompt(bp),
  variables: bp.variables,
  tags: bp.tags,
  ...(bp.visualPreset ? { visualPreset: bp.visualPreset } : {}),
}));

export function interpolatePrompt(
  template: string,
  values: Record<string, string>,
  variables: PromptVariable[]
): string {
  const byKey = new Map(variables.map((variable) => [variable.key, variable]));
  return template.replace(/\{\{([^{}]+)\}\}/g, (match, key: string) => {
    const variable = byKey.get(key);
    if (!variable) return match;
    const value = values[key];
    return value?.trim() ? value : variable.defaultValue ?? `[${variable.label}]`;
  });
}

export function buildAiLaunchUrl(
  target: "chatgpt" | "claude" | "gemini",
  promptText: string
): string {
  if (target === "gemini") return "https://gemini.google.com/app";
  return `${
    target === "chatgpt" ? "https://chatgpt.com/" : "https://claude.ai/new"
  }?q=${encodeURIComponent(promptText)}`;
}
