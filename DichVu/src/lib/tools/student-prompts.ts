export type PromptCategoryId = "essay" | "slides" | "language" | "coding" | "career" | "visual";
export type PromptVariable = { key: string; label: string; placeholder: string; defaultValue?: string };
export type VisualPreset = { gradient: string; accent: string; badge: string; ratio: string; styleTag: string };
export type StudentPromptItem = { id: string; title: string; summary: string; category: PromptCategoryId; targetModels: string[]; template: string; variables: PromptVariable[]; tags: string[]; visualPreset?: VisualPreset };

export const PROMPT_CATEGORY_META: Record<PromptCategoryId, { label: string; description: string }> = {
  essay: { label: "Tiểu luận & NCKH", description: "Từ câu hỏi nghiên cứu đến kiểm tra lập luận." },
  slides: { label: "Slide & Phản biện", description: "Kể chuyện bằng slide và luyện trả lời câu hỏi." },
  language: { label: "IELTS/TOEIC/Ngoại ngữ", description: "Luyện ngôn ngữ với phản hồi cụ thể." },
  coding: { label: "Code & Đồ án IT", description: "Phân tích, kiểm thử và giải thích giải pháp." },
  career: { label: "CV & Thực tập", description: "Chuẩn bị hồ sơ và phỏng vấn trung thực." },
  visual: { label: "Tạo Ảnh & Sáng Tạo AI", description: "Định hướng hình ảnh cho dự án sáng tạo." },
};

type Idea = [string, string, string];
const ideas: Record<PromptCategoryId, Idea[]> = {
 essay: [
 ["Thu hẹp đề tài", "Biến chủ đề rộng thành câu hỏi khả thi", "Đề xuất 5 câu hỏi nghiên cứu có phạm vi, đối tượng và bối cảnh rõ ràng; so sánh tính khả thi và nêu dữ liệu cần thu thập."],
 ["Lập dàn ý học thuật", "Tổ chức lập luận trước khi viết", "Lập dàn ý gồm luận điểm, bằng chứng cần tìm, phản biện và liên kết giữa các phần; để trống chỗ chưa có nguồn."],
 ["Xây khung tổng quan", "Nhóm tài liệu theo chủ đề", "Đề xuất ma trận tổng quan tài liệu theo chủ đề, phương pháp, kết quả và khoảng trống; không tự tạo nguồn tham khảo."],
 ["Phân tích luận điểm", "Kiểm tra chuỗi lập luận", "Phân tích luận điểm, giả định, bằng chứng và kết luận; chỉ ra chỗ nhảy cóc và gợi ý câu hỏi kiểm chứng."],
 ["Thiết kế khảo sát", "Soạn câu hỏi khảo sát dễ hiểu", "Soạn 8 câu hỏi khảo sát trung lập, tránh câu hỏi dẫn dắt; đề xuất cách thử nghiệm và lưu ý đồng thuận của người tham gia."],
 ["Chọn phương pháp nghiên cứu", "So sánh phương pháp định tính và định lượng", "So sánh ít nhất 3 phương pháp theo dữ liệu cần có, thời gian, hạn chế và tính phù hợp; giải thích lựa chọn đề xuất."],
 ["Đọc bài báo khoa học", "Tạo bảng đọc có phản biện", "Tạo khung ghi chú mục tiêu, mẫu, phương pháp, kết quả, hạn chế và câu hỏi tiếp theo cho tài liệu được cung cấp; không bịa dữ kiện."],
 ["Tìm phản biện", "Nhìn vấn đề từ nhiều phía", "Đưa ra 3 phản biện mạnh nhất, điều kiện khiến mỗi phản biện đúng và loại bằng chứng cần tìm để đánh giá."],
 ["Rà soát trích dẫn", "Kiểm tra danh mục tài liệu", "Lập danh sách kiểm tra tính nhất quán giữa trích dẫn trong bài và danh mục; đánh dấu thông tin thiếu, không tự bịa DOI."],
 ["Lập kế hoạch nghiên cứu", "Chia dự án thành các bước có thể làm", "Chia công việc thành các mốc, sản phẩm bàn giao, phụ thuộc và rủi ro; đề xuất phương án dự phòng theo thời gian có sẵn."],
 ],
 slides: [
 ["Kịch bản thuyết trình", "Xây mạch kể chuyện", "Tạo cấu trúc mở đầu, vấn đề, bằng chứng, giải pháp và kết luận; nêu một thông điệp chính cho mỗi slide."],
 ["Rút gọn slide", "Biến đoạn dài thành ý chính", "Chuyển nội dung thành tiêu đề có thông điệp và tối đa 3 ý ngắn mỗi slide; giữ số liệu gốc và gợi ý hình minh họa."],
 ["Luyện phản biện", "Mô phỏng hội đồng", "Đặt 8 câu hỏi phản biện từ cơ bản đến khó, kèm mục đích câu hỏi và gợi ý cấu trúc trả lời; không tự khẳng định dữ kiện thiếu."],
 ["Thuyết trình 3 phút", "Điều chỉnh nội dung theo thời lượng", "Viết dàn bài nói trong 3 phút, phân bổ thời gian từng phần và đề xuất một câu mở đầu thu hút."],
 ["Giải thích biểu đồ", "Đọc biểu đồ có trách nhiệm", "Hướng dẫn trình bày xu hướng, đơn vị, nguồn và hạn chế của biểu đồ; chỉ ra các kết luận không thể suy ra từ dữ liệu."],
 ["Phân vai nhóm", "Điều phối phần trình bày", "Chia nội dung cho các thành viên, đề xuất câu chuyển tiếp và bảng kiểm để giọng kể thống nhất."],
 ["Mở đầu ấn tượng", "Tạo nhiều cách mở bài", "Đề xuất 3 cách mở đầu: câu hỏi, tình huống và số liệu cần kiểm chứng; giải thích khi nào nên dùng mỗi cách."],
 ["Thiết kế slide tối giản", "Lập chỉ dẫn thiết kế", "Đề xuất hệ thống lưới, cỡ chữ, tương phản và bố cục cho bài thuyết trình; bảo đảm dễ đọc trên màn chiếu."],
 ["Trả lời câu hỏi khó", "Luyện trả lời khi chưa chắc", "Tạo 5 tình huống hỏi khó và mẫu trả lời ngắn gồm thừa nhận giới hạn, lập luận và bước kiểm chứng tiếp theo."],
 ["Tóm tắt cho giảng viên", "Chuẩn bị slide kết luận", "Tạo một slide kết luận gồm phát hiện chính, ý nghĩa, giới hạn và đề xuất hành động từ nội dung được cung cấp."],
 ],
 language: [
 ["Luyện speaking", "Đối thoại và sửa lỗi", "Đóng vai người phỏng vấn, đặt từng câu hỏi bằng ngôn ngữ mục tiêu; sau mỗi câu trả lời góp ý ngắn về độ rõ và ngữ pháp."],
 ["Phân tích bài viết", "Nhận phản hồi theo tiêu chí", "Đánh giá bài viết theo bố cục, lập luận, từ vựng và ngữ pháp; trích ví dụ lỗi và gợi ý sửa, không chấm điểm chắc chắn."],
 ["Học từ vựng theo ngữ cảnh", "Ghi nhớ từ qua ví dụ", "Chọn 10 từ hữu ích theo chủ đề, cho nghĩa, kết hợp từ, ví dụ tự nhiên và bài tập điền từ có đáp án."],
 ["Luyện nghe chủ động", "Tạo bài luyện từ transcript", "Từ transcript cung cấp, tạo câu hỏi nghe ý chính và chi tiết, đánh dấu cụm nối âm có thể luyện và đáp án."],
 ["Sửa lỗi ngữ pháp", "Hiểu lý do sửa", "Đánh dấu từng lỗi, giải thích quy tắc ngắn gọn, đưa câu sửa và một bài tập tương tự; giữ nguyên ý của người viết."],
 ["Lập kế hoạch ôn thi", "Lịch học theo mục tiêu", "Tạo lịch luyện 4 kỹ năng theo thời gian còn lại, có buổi ôn lỗi, bài kiểm tra thử và cách tự theo dõi tiến bộ."],
 ["Paraphrase có kiểm soát", "Diễn đạt lại mà không đổi nghĩa", "Đưa 3 cách diễn đạt lại với mức trang trọng khác nhau, giải thích thay đổi và cảnh báo khi sắc thái nghĩa khác."],
 ["Luyện phát âm", "Luyện trọng âm và nhịp câu", "Chọn các từ dễ nhầm trong nội dung, ghi phiên âm, trọng âm và bài luyện theo cụm; nói rõ hạn chế khi không nghe được âm thanh."],
 ["Email học thuật", "Viết email lịch sự", "Hướng dẫn viết email có tiêu đề, lời chào, yêu cầu rõ, thông tin cần thiết và kết thúc lịch sự; để chỗ trống cho thông tin cá nhân."],
 ["Tranh luận ngoại ngữ", "Luyện phản xạ nêu ý kiến", "Đưa hai lập trường về chủ đề, cụm từ đồng ý và phản đối lịch sự, sau đó đặt câu hỏi để người học tự phản hồi."],
 ],
 coding: [
 ["Giải thích code", "Hiểu luồng chạy từng bước", "Giải thích đoạn mã theo đầu vào, luồng xử lý, đầu ra và ví dụ nhỏ; nêu giả định và điểm có thể lỗi."],
 ["Gỡ lỗi có hệ thống", "Tìm nguyên nhân trước khi sửa", "Đề xuất giả thuyết lỗi, bước tái hiện, cách kiểm tra từng giả thuyết và bản sửa tối thiểu; hỏi thêm log nếu thiếu."],
 ["Thiết kế test case", "Bao phủ trường hợp biên", "Tạo bảng test gồm dữ liệu bình thường, biên, sai định dạng và kết quả mong đợi; giải thích rủi ro mỗi trường hợp."],
 ["Thiết kế API", "Phác thảo hợp đồng API", "Đề xuất endpoint, phương thức, ví dụ request/response, lỗi và phân quyền; nêu giả định cần xác nhận."],
 ["Thiết kế cơ sở dữ liệu", "Mô hình hóa thực thể", "Xác định thực thể, khóa, quan hệ, ràng buộc và ví dụ truy vấn; giải thích đánh đổi chuẩn hóa."],
 ["Phân tích độ phức tạp", "Hiểu chi phí thuật toán", "Phân tích thời gian và bộ nhớ theo kích thước đầu vào, chỉ ra trường hợp xấu nhất và đề xuất cải thiện nếu cần."],
 ["Review pull request", "Phát hiện rủi ro trong thay đổi", "Review thay đổi theo tính đúng đắn, bảo mật, khả năng bảo trì và kiểm thử; sắp xếp phát hiện theo mức ảnh hưởng."],
 ["Chia nhỏ đồ án", "Lên mốc triển khai", "Chia đồ án thành MVP, các bước triển khai, phụ thuộc, rủi ro và tiêu chí nghiệm thu có thể kiểm tra."],
 ["Tối ưu truy vấn", "Chẩn đoán truy vấn chậm", "Đề xuất cách đo, đọc kế hoạch thực thi, kiểm tra chỉ mục và so sánh phương án; không giả định hiệu năng khi chưa đo."],
 ["Giải thích thuật toán", "Học qua ví dụ", "Giải thích ý tưởng bằng ví dụ nhỏ, giả mã, bất biến và trường hợp biên; đặt câu hỏi kiểm tra để người học tự giải."],
 ],
 career: [
 ["Chỉnh CV theo vị trí", "Nhấn mạnh kinh nghiệm phù hợp", "Đối chiếu CV và mô tả vị trí, đề xuất sửa từng mục dựa trên thông tin có thật; đánh dấu kỹ năng còn thiếu."],
 ["Viết bullet dự án", "Trình bày đóng góp cụ thể", "Chuyển mô tả dự án thành bullet gồm hành động, công cụ và kết quả có bằng chứng; để chỗ trống nếu thiếu số liệu."],
 ["Thư ứng tuyển thực tập", "Tạo cấu trúc thư cá nhân hóa", "Tạo dàn ý thư ngắn liên kết động lực, kỹ năng và nhu cầu vị trí; không bịa kinh nghiệm hoặc thành tích."],
 ["Luyện phỏng vấn STAR", "Kể câu chuyện có cấu trúc", "Đặt câu hỏi hành vi từng câu, yêu cầu trả lời theo bối cảnh, nhiệm vụ, hành động, kết quả và góp ý cụ thể."],
 ["Phân tích mô tả công việc", "Nhận diện yêu cầu cốt lõi", "Tách yêu cầu bắt buộc, ưu tiên, công việc hằng ngày và câu hỏi cần làm rõ; lập kế hoạch bù khoảng trống kỹ năng."],
 ["Giới thiệu bản thân", "Chuẩn bị lời giới thiệu 60 giây", "Tạo khung giới thiệu gồm chuyên ngành, dự án liên quan, thế mạnh có ví dụ và mục tiêu; giữ giọng tự nhiên."],
 ["Portfolio sinh viên", "Kể câu chuyện dự án", "Đề xuất cấu trúc trang dự án gồm vấn đề, vai trò, quy trình, kết quả và bài học; lưu ý bảo mật thông tin nhóm."],
 ["Email hỏi cơ hội", "Liên hệ nhà tuyển dụng lịch sự", "Soạn email ngắn hỏi về cơ hội thực tập, có chủ đề, lý do liên hệ, năng lực liên quan và lời cảm ơn."],
 ["Đánh giá lời mời thực tập", "So sánh cơ hội theo tiêu chí", "Tạo bảng so sánh nhiệm vụ, người hướng dẫn, thời gian, chi phí và mục tiêu học tập; nêu câu hỏi cần xác minh."],
 ["Kế hoạch phát triển kỹ năng", "Tạo lộ trình trước kỳ thực tập", "Đề xuất lộ trình 6 tuần với bài tập, sản phẩm minh chứng, tiêu chí đánh giá và thời gian ôn tập."],
 ],
 visual: [
 ["Poster sự kiện sinh viên", "Poster rõ thứ bậc thông tin", "Thiết kế poster dọc với tiêu đề nổi bật, khoảng trống cho ngày giờ và địa điểm, bố cục lưới và ánh sáng tương phản."],
 ["Ảnh bìa bài nghiên cứu", "Bìa biên tập tối giản", "Tạo ảnh bìa trừu tượng gợi chủ đề nghiên cứu, hình khối đơn sắc, một màu nhấn và khoảng trống đặt tiêu đề."],
 ["Minh họa khái niệm", "Giải thích ý tưởng bằng ẩn dụ", "Minh họa khái niệm trừu tượng bằng một ẩn dụ thị giác dễ hiểu, hình học rõ ràng và nền sạch."],
 ["Moodboard thương hiệu", "Khám phá hướng thị giác", "Tạo moodboard gồm chất liệu, hình dạng, ánh sáng và bảng màu phù hợp đối tượng; tránh chèn chữ nhỏ khó đọc."],
 ["Ảnh hero portfolio", "Tạo hình ảnh mở đầu dự án", "Tạo bố cục hero ngang với vật thể trung tâm, ánh sáng studio và khoảng trống một bên dành cho nội dung."],
 ["Bìa podcast", "Thiết kế hình vuông dễ nhận diện", "Tạo ảnh bìa vuông với một biểu tượng ẩn dụ, hình khối đậm, tương phản cao và vùng trống đặt tên podcast."],
 ["Storyboard video", "Phác thảo các cảnh chính", "Tạo storyboard 4 khung thể hiện mở đầu, xung đột, chuyển biến và kết thúc, thống nhất nhân vật và ánh sáng."],
 ["Infographic quy trình", "Biến quy trình thành hình ảnh", "Minh họa quy trình thành các bước đánh số bằng hình khối đơn giản, đường dẫn rõ ràng và khoảng trống để thêm nhãn."],
 ["Mockup sản phẩm", "Trình bày sản phẩm trong bối cảnh", "Tạo mockup sản phẩm trên bề mặt tối giản, ánh sáng mềm, góc nhìn ba phần tư và vật liệu chân thực."],
 ["Bộ hình mạng xã hội", "Tạo phong cách nhất quán", "Đề xuất một khung hình có thể mở rộng thành chuỗi bài, thống nhất lưới, biểu tượng, màu nhấn và vùng đặt nội dung."],
 ],
};

const colors = ["#b4f35b", "#f4c06a", "#9bc9f5", "#e9a9ba", "#c0b0f2"];
export const STUDENT_PROMPTS: StudentPromptItem[] = (Object.keys(ideas) as PromptCategoryId[]).flatMap(category => ideas[category].map(([title, summary, task], index) => ({
 id: `${category}-${index + 1}`, title, summary, category,
 targetModels: ["GPT-6 / o3", "Gemini 4 Argon", "Claude 5.5"],
 template: `Chủ đề / nội dung: {{topic}}\nBối cảnh và yêu cầu: {{context}}\n\n${task}\nTrình bày rõ ràng, hỏi lại khi thiếu thông tin và phân biệt giả định với dữ kiện.`,
 variables: [
  { key: "topic", label: "Chủ đề / nội dung", placeholder: "Ví dụ: tác động của mạng xã hội đến việc học" },
  { key: "context", label: "Bối cảnh và yêu cầu", placeholder: "Môn học, mục tiêu, thời gian hoặc thông tin liên quan", defaultValue: "Sinh viên đại học, trình bày ngắn gọn và thực tế" },
 ], tags: [PROMPT_CATEGORY_META[category].label, title],
 ...(category === "visual" ? { visualPreset: { gradient: "linear-gradient(135deg, #111 0%, #303030 100%)", accent: colors[index % colors.length], badge: `VISUAL / ${String(index + 1).padStart(2, "0")}`, ratio: index % 2 ? "16:9" : "4:5", styleTag: ["EDITORIAL", "STUDIO", "GRAPHIC"][index % 3] } } : {}),
})));

export function interpolatePrompt(template: string, values: Record<string, string>, variables: PromptVariable[]): string {
 const byKey = new Map(variables.map(variable => [variable.key, variable]));
 return template.replace(/\{\{([^{}]+)\}\}/g, (match, key: string) => {
  const variable = byKey.get(key);
  if (!variable) return match;
  const value = values[key];
  return value?.trim() ? value : variable.defaultValue ?? `[${variable.label}]`;
 });
}
export function buildAiLaunchUrl(target: "chatgpt" | "claude" | "gemini", promptText: string): string {
 if (target === "gemini") return "https://gemini.google.com/app";
 return `${target === "chatgpt" ? "https://chatgpt.com/" : "https://claude.ai/new"}?q=${encodeURIComponent(promptText)}`;
}
