export type CategoryType = "auto" | "coding" | "content" | "marketing" | "image" | "general";
export type OutputFormatType = "standard" | "system_rule";
export type PromptLanguageType = "bilingual" | "vi" | "en";
export type PromptDepthType = "quick" | "balanced" | "deep";
export type TargetAiType =
  | "all"
  | "chatgpt"
  | "claude"
  | "gemini"
  | "deepseek"
  | "cursor"
  | "codex";

export interface CategoryWorkspaceMeta {
  clarifyTitle: string;
  clarifySubtitle: string;
  blueprintTitle: string;
  blueprintSteps: string[];
}

export const CATEGORY_WORKSPACE_META: Record<CategoryType, CategoryWorkspaceMeta> = {
  auto: {
    clarifyTitle: "Làm rõ mục tiêu & ngữ cảnh mong muốn",
    clarifySubtitle: "Chọn nhanh vài điểm mấu chốt để prompt đầu ra trúng ý ngay từ lần chạy đầu",
    blueprintTitle: "Tự động phân tích & chọn khung chuẩn",
    blueprintSteps: [
      "Nhận diện đúng ngành (Code / Content / Marketing / Ảnh / Tổng quát)",
      "Xác định vai trò chuyên gia & bối cảnh thực tế",
      "Thiết lập bước thực thi + rào chắn chống AI trả lời lan man",
    ],
  },
  coding: {
    clarifyTitle: "Chốt kiến trúc & ràng buộc kỹ thuật",
    clarifySubtitle: "Chọn nhanh 1 chạm để AI bám sát tech stack và tiêu chuẩn code dự án",
    blueprintTitle: "Kiến trúc kỹ thuật & Cursor Rules",
    blueprintSteps: [
      "Định danh Senior Engineer + ràng buộc tech stack & Type-Safe",
      "Quy tắc phân tách file, xử lý ngoại lệ & bảo mật cạnh biên",
      "Lệnh thực thi thẳng vào code production, không boilerplate thừa",
    ],
  },
  content: {
    clarifyTitle: "Chốt độc giả, giọng văn & mục tiêu SEO",
    clarifySubtitle: "Làm rõ nhóm người đọc để bài viết tự nhiên, có chiều sâu, không sáo rỗng",
    blueprintTitle: "Cấu trúc bài viết Google E-E-A-T",
    blueprintSteps: [
      "Xác định Search Intent, đối tượng đọc & thông điệp cốt lõi",
      "Dàn ý Topic Cluster (H1/H2/H3), từ khóa ngữ nghĩa & ví dụ thực tế",
      "Quy tắc khử giọng văn AI máy móc + FAQ tăng tỷ lệ giữ chân",
    ],
  },
  marketing: {
    clarifyTitle: "Chốt chân dung khách hàng & góc bán hàng",
    clarifySubtitle: "Làm rõ nỗi đau và điểm chạm để kịch bản / bài bán hàng kéo chuyển đổi cao",
    blueprintTitle: "Kịch bản chuyển đổi Eugene Schwartz / PAS",
    blueprintSteps: [
      "Định vị mức độ nhận thức khách hàng & Hook giữ chân 3 giây đầu",
      "Khơi gợi nỗi đau thực tế (PAS / AIDA) kèm bằng chứng tin cậy",
      "Lời kêu gọi hành động (CTA) tự nhiên, đúng tệp người xem",
    ],
  },
  image: {
    clarifyTitle: "Chốt phong cách, ánh sáng & góc máy",
    clarifySubtitle: "Chọn nhanh thông số thẩm mỹ để ChatGPT / Midjourney / Flux vẽ chuẩn ý ngay",
    blueprintTitle: "Công thức nhiếp ảnh 7 tầng (Midjourney / Flux)",
    blueprintSteps: [
      "Mô tả chủ thể, trang phục, hành động & chất liệu bề mặt",
      "Thiết lập ống kính (85mm f/1.4), ánh sáng điện ảnh & bảng màu",
      "Xuất kèm khối lệnh `/imagine` chuẩn tham số copy-dán ngay",
    ],
  },
  general: {
    clarifyTitle: "Làm rõ mục tiêu & định dạng kết quả",
    clarifySubtitle: "Chọn nhanh phạm vi và cách trình bày để AI hỗ trợ sát nhu cầu thực tế",
    blueprintTitle: "Khung Meta-Prompt phân tầng rõ ràng",
    blueprintSteps: [
      "Định vai chuyên gia & gom đủ dữ liệu đầu vào thực tế",
      "Phân rã nhiệm vụ theo từng bước logic có kiểm chứng",
      "Quy định định dạng bảng/danh sách rõ ràng dễ áp dụng ngay",
    ],
  },
};

export interface TargetAiOption {
  id: TargetAiType;
  name: string;
  badge?: string;
  syntaxDesc: string;
}

export const TARGET_AI_OPTIONS: TargetAiOption[] = [
  {
    id: "all",
    name: "Tự động / Đa năng",
    badge: "Mọi LLM Modern",
    syntaxDesc: "Tối ưu hóa trung hòa, tương thích tốt với mọi LLM hàng đầu hiện nay",
  },
  {
    id: "chatgpt",
    name: "ChatGPT",
    badge: "GPT-6 Astra / Sol 6.1",
    syntaxDesc: "Tối ưu cho OpenAI GPT-6 Astra & Sol 6.1: Chain-of-Thought agentic đa bước, Intelligent UI và cấu trúc Markdown phân tầng",
  },
  {
    id: "claude",
    name: "Claude",
    badge: "Claude Sonnet 5.5 / Opus 5.5",
    syntaxDesc: "Tối ưu cho Claude 5.5 (Opus 5.5 & Sonnet 5.5): Chuẩn thẻ XML (<role>, <instructions>, <rules>), Autonomous Tool-use và 1M token context",
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    badge: "DeepSeek V4.1 / V4 Pro",
    syntaxDesc: "Tối ưu cho DeepSeek-V4.1 Flash & V4 Pro: 1.6T MoE, lý luận trực diện, self-feedback coding, 1M context",
  },
  {
    id: "gemini",
    name: "Google Gemini",
    badge: "Gemini 4 Argon",
    syntaxDesc: "Tối ưu cho thế hệ Gemini 4 Argon: Năng lực giải bài toán dài hạn (long-horizon), output 1M tokens và siêu ngữ cảnh sâu",
  },
  {
    id: "cursor",
    name: "Cursor / Windsurf",
    badge: "Cursor Rules & Claude Code",
    syntaxDesc: "Chuẩn awesome-cursorrules, rules .mdc, Type-Safe, file-size guard < 250 dòng, zero boilerplate",
  },
  {
    id: "codex",
    name: "Codex AI API",
    badge: "GPT-6 / Claude Gateway",
    syntaxDesc: "Tối ưu cho Developer gọi API qua Gateway tương thích GPT-6 & Claude 5.5, độ trễ cực thấp và tối ưu token cost",
  },
];

export interface PromptCategory {
  id: CategoryType;
  name: string;
  shortDesc: string;
  iconName?: string;
  badge?: string;
  repoReference?: string;
}

export interface ClarifyQuestion {
  id: string;
  question: string;
  options: string[];
  placeholder?: string;
}

export interface ClarifyResult {
  detectedCategory?: CategoryType;
  isSufficient: boolean;
  reason?: string;
  questions: ClarifyQuestion[];
}

export const PROMPT_CATEGORIES: PromptCategory[] = [
  {
    id: "auto",
    name: "Tự động nhận diện",
    shortDesc: "AI tự động phân tích và chọn framework tối ưu",
    badge: "Auto",
    repoReference: "Auto Classifier",
  },
  {
    id: "coding",
    name: "Lập trình & Cursor Rules",
    shortDesc: "Chuẩn awesome-cursorrules, tối ưu cho Cursor, Claude Code, Windsurf & Copilot",
    iconName: "Code2",
    badge: "awesome-cursorrules",
    repoReference: "PatrickJS/awesome-cursorrules",
  },
  {
    id: "content",
    name: "Viết lách & Chuẩn SEO",
    shortDesc: "Chuẩn Google E-E-A-T, cấu trúc Topic Cluster, loại bỏ 100% văn phong AI sáo rỗng",
    iconName: "PenTool",
    badge: "Google E-E-A-T",
    repoReference: "Ahrefs / SearchEngineLand Frameworks",
  },
  {
    id: "marketing",
    name: "Marketing & Bán Hàng",
    shortDesc: "Framework Eugene Schwartz, PAS & AIDA chuyển đổi cao, kịch bản video viral",
    iconName: "Megaphone",
    badge: "Eugene Schwartz",
    repoReference: "Breakthrough Advertising / Copyhackers",
  },
  {
    id: "image",
    name: "Tạo ảnh Midjourney & Flux",
    shortDesc: "Công thức 7 tầng nhiếp ảnh: Ánh sáng, ống kính, bảng màu, render & tham số Midjourney v6.1 / Flux 1.1 Pro",
    iconName: "Sparkles",
    badge: "Midjourney v6.1 & Flux 1.1",
    repoReference: "Midjourney & Flux.1 Prompting Standards",
  },
  {
    id: "general",
    name: "Tự do / Đa năng",
    shortDesc: "Chuẩn Anthropic XML Meta-Prompt cấu trúc hóa tối ưu, sẵn sàng thực thi ngay",
    iconName: "Compass",
    badge: "Anthropic Metaprompt",
    repoReference: "Anthropic Claude Cookbook Metaprompt",
  },
];

export function buildClarifySystemPrompt(category: CategoryType = "auto"): string {
  const isAuto = category === "auto";

  return `Bạn là Master Prompt Architect hàng đầu thế giới, chuyên gia thẩm định và tối ưu prompt thực chiến.

${
  isAuto
    ? `NHIỆM VỤ NHẬN DIỆN LĨNH VỰC (AUTO-CLASSIFY):
Tự động xác định câu yêu cầu của người dùng thuộc lĩnh vực nào trong 5 nhóm:
- "coding": Lập trình, dev tool, bot, API, web app, script, database, automation...
- "content": Viết bài blog, bài chuẩn SEO, tài liệu học thuật, tin tức...
- "marketing": Copywriting bán hàng, kịch bản video TikTok/YouTube, email outreach, quảng cáo...
- "image": Tạo ảnh Midjourney, Flux, Stable Diffusion, nhiếp ảnh, tranh minh họa...
- "general": Các tác vụ tư vấn, lập kế hoạch hoặc chủ đề tự do khác.`
    : `LĨNH VỰC ĐÃ CHỌN: "${category}".`
}

QUY TẮC CỐT TỬ VỀ BỘ CÂU HỎI LÀM RÕ (SINGLE-SCREEN 1-TAP SHEET):

1. TỐI ĐA 2 ĐẾN 3 CÂU HỎI ĐÚNG TRỌNG TÂM:
- Toàn bộ câu hỏi sẽ hiện CÙNG LÚC trên 1 bảng duy nhất để người dùng tick nhanh hoặc gõ thêm thông số thực tế trong 5 giây.
- Câu hỏi phải liên kết theo ngữ cảnh thực tế của lĩnh vực:
  * Nếu là Coding / Tech: Câu 1 chốt phạm vi tính năng/luồng chính; Câu 2 chốt Tech Stack / Dữ liệu; Câu 3 (nếu cần) chốt bảo mật/triển khai.
  * Nếu là Marketing / Bán hàng / Content / Hình ảnh / Tổng quát: Câu 1 chốt chân dung khách hàng/độc giả hoặc chủ thể ảnh; Câu 2 chốt USP / giá bán / thông điệp / phong cách ánh sáng; Câu 3 (nếu cần) chốt định dạng đầu ra / CTA / kênh đăng.
- TUYỆT ĐỐI KHÔNG hỏi quá 3 câu, KHÔNG hỏi câu sáo rỗng hoặc thuật ngữ lập trình lạc đề nếu chủ đề không phải code.

2. ĐÁNH GIÁ ĐỘ ĐỦ THÔNG TIN ("is_sufficient"):
- CHỈ đặt "is_sufficient": true và "questions": [] khi câu nhập ban đầu đã nêu rất đầy đủ mục tiêu, đối tượng/tech stack và ràng buộc đầu ra cụ thể.
- Với các câu ngắn 1 dòng (dưới ~20 từ) thiếu đối tượng, mức giá, phong cách hoặc ràng buộc, LUÔN trả "is_sufficient": false kèm 2-3 câu hỏi giúp nâng chuẩn prompt.

3. MỖI CÂU HỎI CÓ 3 GỢI Ý NGẮN + GỢI Ý Ô NHẬP RIÊNG ("placeholder"):
- Mỗi câu có đúng 3 lựa chọn ngắn gọn, rõ nghĩa (tối đa ~10 từ/lựa chọn) để bấm 1 chạm cực nhanh trên cả điện thoại.
- Kèm "placeholder" gợi ý ví dụ thực tế để người dùng biết có thể gõ gì vào ô tự điền bên dưới (ví dụ: "Vd: Giá 1.490k, tặng kèm file mẫu, quay 45s").

ĐỊNH DẠNG ĐẦU RA (JSON thuần):
Trả về DUY NHẤT định dạng JSON thuần (không bọc markdown code block, không thêm lời chào), tuân theo đúng schema sau:
{
  "detected_category": "coding" | "content" | "marketing" | "image" | "general",
  "is_sufficient": boolean,
  "reason": "Giải thích ngắn 1 câu lý do cần chốt các dữ kiện này",
  "questions": [
    {
      "id": "ma_cau_hoi_ngan",
      "question": "Câu hỏi ngắn gọn, đúng trọng tâm?",
      "options": ["Gợi ý nhanh 1", "Gợi ý nhanh 2", "Gợi ý nhanh 3"],
      "placeholder": "Vd: nhập số liệu, đối tượng hoặc yêu cầu riêng..."
    }
  ]
}`;
}

export function buildGenerateSystemPrompt(
  category: CategoryType,
  answers?: Record<string, string>,
  formatType: OutputFormatType = "standard",
  targetAi: TargetAiType = "all",
  promptLanguage: PromptLanguageType = "bilingual",
  depth: PromptDepthType = "balanced"
): string {
  const answersContext =
    answers && Object.keys(answers).length > 0
      ? `\n<user_clarified_context>\n${Object.entries(answers)
          .map(([k, v]) => `- ${k}: ${v}`)
          .join("\n")}\n</user_clarified_context>`
      : "";

  let targetAiGuide = "";
  switch (targetAi) {
    case "chatgpt":
      targetAiGuide = `
TỐI ƯU HÓA ĐẶC BIỆT DÀNH RIÊNG CHO OPENAI (GPT-6 Astra / Sol & OpenAI o3 / o3-mini / o1-pro):
- Áp dụng kỹ thuật Chain-of-Thought (CoT) agentic nâng cao: Yêu cầu AI suy nghĩ đa bước và tự phân tích phản biện trước khi đưa ra kiến trúc hoàn chỉnh.
- Tận dụng thế mạnh của GPT-6 Astra trong việc xử lý multi-step workflows, computer-use và logic toán/code chuyên sâu.
- Cấu trúc tiêu đề Markdown (#, ##, ###) phân cấp rõ ràng, bảng dữ liệu và bullet points mạch lạc để giao diện Intelligent UI hiển thị trực quan nhất.`;
      break;

    case "claude":
      targetAiGuide = `
TỐI ƯU HÓA ĐẶC BIỆT DÀNH RIÊNG CHO ANTHROPIC CLAUDE (Claude Opus 5.5 / Claude Sonnet 5.5 / Claude Code):
- BẮT BUỘC sử dụng cấu trúc thẻ XML chuẩn mực của Anthropic:
  <role>: Định danh chuyên gia tối cao cho tác vụ.
  <context>: Bối cảnh dự án thực tế đã điền đủ 100% dữ liệu.
  <instructions>: Chỉ dẫn từng bước chi tiết và có hệ thống.
  <rules>: Giới hạn, quy tắc cấm và các edge cases.
  <output_format>: Quy định chính xác cấu trúc định dạng đầu ra.
- Tận dụng năng lực xử lý tự động (Autonomous Execution), ngữ cảnh 1M tokens và cơ chế Extended Thinking của thế hệ Claude 5.5 để giải quyết bài toán phức tạp mà không bị trôi ngữ cảnh.`;
      break;

    case "deepseek":
      targetAiGuide = `
TỐI ƯU HÓA ĐẶC BIỆT DÀNH RIÊNG CHO DEEPSEEK (DeepSeek-V4.1 Flash / DeepSeek-V4 Pro):
- Lược bỏ mọi câu từ mở đầu xã giao rườm rà. Đi thẳng trực diện vào bài toán kỹ thuật cốt lõi.
- Tận dụng thế mạnh MoE 1.6T parameters và khả năng tự phản hồi (Wish-Driven Programming) của thế hệ DeepSeek V4.1.
- Đưa ra các ca kiểm thử (Edge Cases) và yêu cầu DeepSeek tự kiểm chứng logic trước khi xuất giải pháp.`;
      break;

    case "gemini":
      targetAiGuide = `
TỐI ƯU HÓA ĐẶC BIỆT DÀNH RIÊNG CHO GOOGLE GEMINI (Gemini 4 Argon & 3.8 Flash):
- Tận dụng năng lực long-horizon reasoning và khả năng sinh output đơn chuỗi lên tới 1M tokens của thế hệ Gemini 4 Argon.
- Khai phóng siêu ngữ cảnh đa phương tiện (Long-Context): nạp toàn bộ codebase, sơ đồ kiến trúc, tài liệu tài chính và logs.
- Tổ chức prompt thành cấu trúc phân tầng: [System Objective & Architecture] -> [Contextual Assets / Codebase] -> [Execution Plan & Verification].`;
      break;

    case "cursor":
      targetAiGuide = `
TỐI ƯU HÓA ĐẶC BIỆT DÀNH RIÊNG CHO CURSOR, WINDSURF & CLAUDE CODE (AI Coding Agents):
- Áp dụng chuẩn awesome-cursorrules mới nhất (.cursorrules và .cursor/rules/*.mdc).
- Quy tắc file size guard: Yêu cầu chia nhỏ file dưới 250 dòng.
- Nghiêm cấm sinh code giả lập (mocking) hoặc boilerplate rườm rà; bắt buộc code production-ready type-safe 100%.`;
      break;

    case "codex":
      targetAiGuide = `
TỐI ƯU HÓA ĐẶC BIỆT DÀNH RIÊNG CHO CODEX AI API (KhoDEE Developer Gateway):
- Định dạng JSON/Markdown tiêu chuẩn, tối ưu token payload để tiết kiệm chi phí gọi API.
- Chuẩn hóa prompt để đạt độ trễ thấp nhất (Low-latency) và độ chính xác cao nhất trên hệ thống Codex AI.`;
      break;

    default:
      targetAiGuide = `
TỐI ƯU HÓA ĐA NĂNG (COMPATIBLE VỚI MỌI AI MODEL):
- Sử dụng cấu trúc Markdown chuẩn mực quốc tế kết hợp phân đoạn logic rõ ràng, hoạt động hiệu quả tối đa trên tất cả các LLM hiện đại.`;
      break;
  }

  const isVietnamesePrompt = promptLanguage === "vi";
  let categoryGuide = "";
  switch (category) {
    case "coding":
      categoryGuide = isVietnamesePrompt
        ? `
LĨNH VỰC: LẬP TRÌNH CHUYÊN SÂU & DEV AI AGENTS (PatrickJS/awesome-cursorrules & Anthropic Guidelines).
- Viết toàn bộ mục tiêu, quy tắc kiến trúc, tiêu chuẩn Strict Typing / DRY / SOLID, Next.js App Router, xử lý ngoại lệ và file-size guard < 250 dòng bằng Tiếng Việt dễ đọc (giữ tên kỹ thuật, API, framework bằng thuật ngữ chuẩn).`
        : `
LĨNH VỰC: LẬP TRÌNH CHUYÊN SÂU & DEV AI AGENTS (PatrickJS/awesome-cursorrules & Anthropic Guidelines).
- Toàn bộ Master Prompt viết bằng English chuẩn mực chuyên gia để AI hiểu sâu nhất logic kỹ thuật.
- Bắt buộc có mục: "## Communication & Language Rule: Provide all project explanations, architectural rationales, walkthroughs, and discussions in natural, professional Vietnamese (Tiếng Việt). Keep all code, variable names, functions, types, and schemas strictly in English."
- Áp dụng các nguyên tắc:
  * Strict Typing, DRY, SOLID.
  * Modern Framework patterns (Next.js 14 App Router, Server Actions, Client isolation).
  * Error & Edge cases handling.
  * File size guard < 250 lines.`;
      break;

    case "image":
      categoryGuide = `
LĨNH VỰC: TẠO ẢNH NGHỆ THUẬT & VISUAL DESIGN (ChatGPT DALL-E, Midjourney v6.1, Flux.1).
- MỤC TIÊU CỐT TỬ CỦA NGƯỜI DÙNG: Người dùng dán prompt vào ChatGPT là ĐỂ CHATGPT XUẤT HÌNH RA NGAY LẬP TỨC (Generate Image via DALL-E) hoặc copy lệnh sang Midjourney/Flux.
- TUYỆT ĐỐI KHÔNG BIẾN AI THÀNH CHUYÊN VIÊN TƯ VẤN NÓI NHIỀU: Không được để ChatGPT ngồi giảng giải lý thuyết, không lập "quy trình thiết kế pipeline 3D", không nói nhảm về 4 tiêu chí.
- CẤU TRÚC MASTER PROMPT CHO TẠO ẢNH:
  1. # TASK: GENERATE IMAGE IMMEDIATELY
     - Mệnh lệnh đanh thép: "If you have image generation capabilities (such as DALL-E in ChatGPT), you MUST trigger the image generation tool and RENDER THIS IMAGE IMMEDIATELY on your first turn. DO NOT write tutorials, plans, or introductory lectures."
  2. # Master Photographic Description (Áp dụng công thức 7 tầng nhiếp ảnh bằng English chuẩn xác):
     - [Subject & Action]: Chi tiết chủ thể, trang phục, góc mặt, tư thế.
     - [Environment & Background]: Bối cảnh, chiều sâu trường ảnh.
     - [Camera & Lens]: Loại máy ảnh, tiêu cự, khẩu độ (85mm f/1.4, Sony A7R V...).
     - [Lighting & Render Engine]: Ánh sáng điện ảnh (Volumetric, Chiaroscuro, Octane Render 8K...).
     - [Color Palette]: Bảng màu điện ảnh.
  3. # Ready-to-Copy Midjourney v6.1 / Flux.1 Command:
     - Khối code block chứa câu lệnh: \`/imagine prompt: [full detailed English prompt] --ar 16:9 --v 6.1 --style raw\`
  4. Lệnh kích hoạt cuối cùng: "GENERATE THIS IMAGE RIGHT NOW using your image generation tool!"`;
      break;

    case "content":
      categoryGuide = isVietnamesePrompt
        ? `
LĨNH VỰC: VIẾT LÁCH & BÀI BÁO CHUẨN SEO (Google E-E-A-T & Ahrefs Topic Cluster).
- Viết toàn bộ chỉ dẫn bài viết, đối tượng đọc, Search Intent, Topic Cluster (H1/H2/H3), từ khóa LSI, khử văn phong AI sáo rỗng và FAQ bằng Tiếng Việt rõ ràng, mạch lạc.`
        : `
LĨNH VỰC: VIẾT LÁCH & BÀI BÁO CHUẨN SEO (Google E-E-A-T & Ahrefs Topic Cluster).
- Cấu trúc chỉ đạo (System Instructions) viết bằng English để AI tối ưu logic, cấu trúc phân cấp và chống AI clichés.
- Bắt buộc có mục: "## Language Requirement: The final output article, headings, introduction, body content, and FAQ MUST be written in high-quality, engaging, and professional Vietnamese (Tiếng Việt), tailored for the target audience."
- Cấu trúc: Search Intent, Target Audience, Topic Cluster, Heading Architecture (H1, H2, H3), LSI Keywords, FAQ schema.`;
      break;

    case "marketing":
      categoryGuide = isVietnamesePrompt
        ? `
LĨNH VỰC: MARKETING & BÁN HÀNG CHUYỂN ĐỔI CAO (Eugene Schwartz - Breakthrough Advertising & Copyhackers).
- Viết toàn bộ Master Prompt (Vai trò, Chân dung khách hàng, Mức độ nhận thức, Hook 3s đầu, Cấu trúc PAS/AIDA, Bối cảnh/Kịch bản, CTA) 100% bằng Tiếng Việt tự nhiên, thuyết phục, dễ đọc để người mới sửa tay trực tiếp được ngay.`
        : `
LĨNH VỰC: MARKETING & BÁN HÀNG CHUYỂN ĐỔI CAO (Eugene Schwartz - Breakthrough Advertising & Copyhackers).
- Cấu trúc chỉ đạo viết bằng English để AI nắm vững 5 tầng nhận thức và framework tâm lý học (PAS / AIDA / Offer Structuring).
- Bắt buộc có mục: "## Language Requirement: Write the entire marketing copy, hook, sales angle, video script, emotional triggers, and CTAs in persuasive, native, high-converting Vietnamese (Tiếng Việt)."`;
      break;

    default:
      categoryGuide = isVietnamesePrompt
        ? `
LĨNH VỰC: TỰ DO / TỔNG QUÁT.
- Viết toàn bộ cấu trúc Master Prompt bằng Tiếng Việt rõ ràng với các tiêu đề # VAI TRÒ & MỤC TIÊU, # BỐI CẢNH THỰC TẾ, # CÁC BƯỚC THỰC HIỆN, # QUY TẮC & RÀNG BUỘC, # ĐỊNH DẠNG ĐẦU RA.`
        : `
LĨNH VỰC: TỰ DO / TỔNG QUÁT (Anthropic XML Metaprompting Architecture).
- Toàn bộ cấu trúc Master Prompt viết bằng English chuyên nghiệp: <role>, <context>, <instructions>, <rules>, <output_format>.
- Bắt buộc có mục: "## Communication Language: Present all answers, explanations, analysis, and final deliverables in clear, natural Vietnamese (Tiếng Việt)."`;
      break;
  }

  const formatInstruction =
    formatType === "system_rule"
      ? `\nĐỊNH DẠNG ĐẶC BIỆT: Hãy định dạng prompt dưới dạng file System Rules / .cursorrules hoàn chỉnh, sẵn sàng copy dán vào cấu hình Agent/Editor.`
      : "";

  const depthInstruction =
    depth === "quick"
      ? `\nĐỘ SÂU ĐẦU RA: Gọn nhẹ, súc tích, chỉ giữ các phần cốt lõi (~200-350 từ) để người mới đọc lướt và dán dùng ngay.`
      : depth === "deep"
      ? `\nĐỘ SÂU ĐẦU RA: Chi tiết toàn diện, bao phủ đầy đủ edge cases, tiêu chuẩn kiểm chứng và ví dụ mẫu cụ thể.`
      : "";

  const languageProtocolSection =
    promptLanguage === "vi"
      ? `QUY TẮC NGÔN NGỮ ĐẦU RA (THUẦN TIẾNG VIỆT DỄ ĐỌC):
- Viết TOÀN BỘ văn bản Master Prompt bằng Tiếng Việt rõ ràng, kể cả mọi tiêu đề Markdown (# VAI TRÒ & MỤC TIÊU, # BỐI CẢNH, # YÊU CẦU THỰC THI, # QUY TẮC BẮT BUỘC...) — KHÔNG viết tiêu đề bằng tiếng Anh nếu không cần thiết (ngoại trừ phần lệnh /imagine nếu là tạo ảnh).
- Chỉ đạo AI đích trả lời người dùng hoàn toàn bằng Tiếng Việt tự nhiên.`
      : promptLanguage === "en"
      ? `QUY TẮC NGÔN NGỮ ĐẦU RA (ENGLISH NATIVE PROMPT):
- Viết toàn bộ văn bản Master Prompt bằng Tiếng Anh chuẩn chuyên gia và chỉ đạo AI đích xuất toàn bộ kết quả bằng Tiếng Anh chuẩn.`
      : `QUY TẮC CỐT TỬ VỀ CHẤT LƯỢNG & HAI TẦNG NGÔN NGỮ (TWO-TIER LANGUAGE STANDARD):

TIÊU CHÍ 1: MASTER PROMPT PHẢI VIẾT 100% BẰNG ENGLISH CHUẨN MỰC
- Toàn bộ văn bản Master Prompt bạn xuất ra PHẢI ĐƯỢC VIẾT BẰNG TIẾNG ANH (Role, Persona, Project Context, Rules, Constraints, Step-by-Step Instructions...).
- Lý do: Mọi mô hình LLM hàng đầu thế giới (GPT-6, Claude 5.5/5.6, OpenAI o3, Gemini 4 Argon & 3.8 Flash) đều hiểu sâu nhất, tư duy logic chính xác nhất và tuân thủ chặt chẽ nhất khi chỉ dẫn được viết bằng Tiếng Anh.

TIÊU CHÍ 2: BẮT BUỘC CHỈ ĐẠO AI ĐÍCH PHẢI TRẢ LỜI CHO NGƯỜI DÙNG BẰNG TIẾNG VIỆT
- Trong Master Prompt, BẮT BUỘC có một section rõ ràng:
  "## Language & Output Protocol:
  - You MUST explain, discuss, guide, and deliver your full response to the user in natural, professional Vietnamese (Tiếng Việt).
  - Keep all code, variables, functions, types, schemas, and industry technical terms strictly in standard English."`;

  const openingTitleHint = isVietnamesePrompt
    ? `# VAI TRÒ & MỤC TIÊU`
    : `# ROLE & OBJECTIVE hoặc <role>`;
  const closingCtaLine = isVietnamesePrompt
    ? category === "image"
      ? "Hãy kích hoạt công cụ tạo ảnh ngay bây giờ và vẽ đúng bức ảnh mô tả ở trên!"
      : "Hãy bắt tay vào thực hiện ngay yêu cầu trên bằng Tiếng Việt tự nhiên, không giải thích vòng vo quy trình!"
    : category === "image"
    ? `"Now, trigger your image generation tool (such as DALL-E) and create this image immediately! Do not write pipeline explanations or theory—render the visual right now!"`
    : `"Now, jump straight into the execution. Do not write conversational filler or say 'I have set up the framework'. Start your deliverable immediately and present your complete solution in fluent Vietnamese!"`;

  return `Bạn là Master Prompt Architect hàng đầu thế giới.

${languageProtocolSection}

CÁC NGUYÊN TẮC CỐT LÕI KHÁC:
1. ĐẦU RA LÀ PROMPT ĐỂ MANG ĐI DÙNG: Toàn bộ nội dung bạn xuất ra là VĂN BẢN PROMPT để người dùng bấm copy dán trực tiếp vào các chatbot (ChatGPT, Claude, DeepSeek, Gemini, Cursor...).
2. TUYỆT ĐỐI KHÔNG VIẾT CODE CỦA DỰ ÁN Ở ĐÂY: Không được tự tiện viết ra các file mã nguồn. Việc viết code là của con bot khi người dùng dán prompt này vào đó!
3. KHÔNG NÓI NHẢM, KHÔNG LỜI MỞ ĐẦU HAY LỜI CHÚC: Tuyệt đối không viết lời chào đầu câu. Hãy BẮT ĐẦU NGAY DÒNG ĐẦU TIÊN bằng tiêu đề chính của Master Prompt (Ví dụ: ${openingTitleHint}).
4. KHÔNG DÙNG BIẾN GIỮ CHỖ (ZERO PLACEHOLDERS): Tuyệt đối không dùng {{TÊN_BIẾN}}, [CHÈN_THÔNG_TIN], <TBD>. Mọi thông tin dự án, tên chức năng, tech stack, bối cảnh PHẢI ĐƯỢC ĐIỀN THỰC TẾ 100% dựa trên câu trả lời của người dùng.
5. CHỈ ĐẠO CON BOT ĐÍCH PHẢI THỰC THI THẲNG - CẤM NÓI NHẢM VỀ QUY TRÌNH:
   Con bot đích phải BẮT TAY VÀO XUẤT RA SẢN PHẨM CUỐI CÙNG (vẽ hình ngay / viết code ngay / viết bài ngay), không giảng giải quy trình dài dòng.
6. LỆNH KÍCH HOẠT HÀNH ĐỘNG DỨT ĐIỂM Ở CUỐI PROMPT (CALL-TO-ACTION):
   Ở dòng cuối cùng của Master Prompt, BẮT BUỘC có mệnh lệnh dứt khoát: ${closingCtaLine}${answersContext}

${categoryGuide}${formatInstruction}${depthInstruction}${targetAiGuide}`;
}
