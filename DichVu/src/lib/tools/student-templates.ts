export type TemplateCategory = "word" | "cv" | "notion" | "canva";

export const STUDENT_WORD_TEMPLATES = [
  {
    id: "de-cuong", title: "Đề Cương Tiểu Luận / Khóa Luận Chuẩn Bộ GD&ĐT VN", summary: "Khung nghiên cứu từ lý do chọn đề tài đến tiến độ thực hiện.",
    markdown: `# ĐỀ CƯƠNG TIỂU LUẬN / KHÓA LUẬN

Trường: [Tên trường] | Khoa: [Tên khoa]

Đề tài: [Tên đề tài]

Sinh viên: [Họ và tên] — MSSV: [Mã số] — Giảng viên hướng dẫn: [Họ và tên]

## LỜI MỞ ĐẦU
Trình bày bối cảnh, tính cần thiết và cách tiếp cận của đề tài. Điều chỉnh hình thức theo hướng dẫn của trường và giảng viên.

## 1. Lý do chọn đề tài
Nêu vấn đề thực tiễn, khoảng trống nghiên cứu và ý nghĩa của đề tài.

## 2. Mục tiêu nghiên cứu
- Mục tiêu tổng quát: [Mục tiêu].
- Mục tiêu cụ thể: [Các kết quả có thể đánh giá].

## 3. Đối tượng và phạm vi nghiên cứu
- Đối tượng: [Đối tượng nghiên cứu].
- Phạm vi: [Không gian, thời gian và nội dung].

## 4. Phương pháp nghiên cứu
Mô tả phương pháp thu thập dữ liệu, chọn mẫu, phân tích và các giới hạn nghiên cứu.

## CHƯƠNG 1. CƠ SỞ LÝ LUẬN
Trình bày các khái niệm, lý thuyết liên quan, tổng quan nghiên cứu và khung phân tích.

## CHƯƠNG 2. THỰC TRẠNG
Giới thiệu bối cảnh, phân tích dữ liệu, đánh giá kết quả và nguyên nhân của vấn đề.

## CHƯƠNG 3. GIẢI PHÁP VÀ KIẾN NGHỊ
Đề xuất giải pháp có căn cứ, điều kiện triển khai và kiến nghị với các bên liên quan.

## KẾT LUẬN
Tóm tắt kết quả dự kiến, đóng góp, hạn chế và hướng nghiên cứu tiếp theo.

## TÀI LIỆU THAM KHẢO
Liệt kê tài liệu thực tế đã sử dụng theo quy định trích dẫn của trường.

## BẢNG TIẾN ĐỘ THỰC HIỆN
| Thời gian | Công việc | Kết quả dự kiến |
| --- | --- | --- |
| Tuần 1–2 | Xác định đề tài, thu thập tài liệu | Đề cương sơ bộ |
| Tuần 3–5 | Thu thập và phân tích dữ liệu | Dữ liệu, ghi chú phân tích |
| Tuần 6–8 | Viết và chỉnh sửa | Bản thảo hoàn chỉnh |
| Tuần 9 | Rà soát trích dẫn và nộp | Bản nộp cuối |`,
  },
  {
    id: "thuc-tap", title: "Báo Cáo Thực Tập Doanh Nghiệp (Chuẩn Tốt Nghiệp)", summary: "Ghi nhận trải nghiệm thực tập và phân tích vấn đề thực tế.",
    markdown: `# BÁO CÁO THỰC TẬP DOANH NGHIỆP

Sinh viên: [Họ tên] — MSSV: [Mã số] — Lớp: [Lớp]

Đơn vị thực tập: [Tên đơn vị] — Thời gian: [Từ ngày] đến [Ngày]

Người hướng dẫn tại đơn vị: [Họ tên] — Giảng viên hướng dẫn: [Họ tên]

## LỜI MỞ ĐẦU
Nêu mục tiêu thực tập, phạm vi công việc và cấu trúc báo cáo.

## 1. TỔNG QUAN ĐƠN VỊ THỰC TẬP
Giới thiệu lịch sử, lĩnh vực hoạt động, cơ cấu tổ chức và chức năng của bộ phận thực tập. Chỉ sử dụng thông tin được phép công bố.

## 2. NHẬT KÝ CÔNG VIỆC THEO TUẦN
| Tuần | Công việc được giao | Kết quả | Nhận xét |
| --- | --- | --- | --- |
| 1 | Tìm hiểu nội quy và quy trình | [Kết quả] | [Nhận xét] |
| 2 | Hỗ trợ công việc chuyên môn | [Kết quả] | [Nhận xét] |
| 3 | Thực hiện nhiệm vụ được giao | [Kết quả] | [Nhận xét] |
| 4 | Tổng kết và bàn giao | [Kết quả] | [Nhận xét] |

## 3. PHÂN TÍCH QUY TRÌNH VÀ VẤN ĐỀ THỰC TẾ
Mô tả các bước, vai trò của các bên, bằng chứng quan sát và nguyên nhân của vấn đề. Ẩn dữ liệu nhạy cảm của doanh nghiệp.

## 4. ĐỀ XUẤT CẢI TIẾN
Nêu giải pháp, nguồn lực cần thiết, lợi ích dự kiến và cách đo lường hiệu quả.

## 5. BÀI HỌC KINH NGHIỆM
Tự đánh giá kiến thức chuyên môn, kỹ năng làm việc, điểm cần cải thiện và kế hoạch phát triển.

## KẾT LUẬN VÀ TÀI LIỆU THAM KHẢO
Tổng kết kết quả thực tập và ghi rõ nguồn tài liệu được phép sử dụng.`,
  },
  {
    id: "hop-nhom", title: "Biên Bản Họp Nhóm & Bảng Đánh Giá Thành Viên (Bài Tập Lớn)", summary: "Thống nhất nhiệm vụ, thời hạn và mức đóng góp của từng thành viên.",
    markdown: `# BIÊN BẢN HỌP NHÓM VÀ ĐÁNH GIÁ THÀNH VIÊN

## THÔNG TIN CUỘC HỌP
Môn học: [Tên môn] — Nhóm: [Số nhóm] — Đề tài: [Tên đề tài]

Thời gian: [Giờ, ngày] — Địa điểm / Hình thức: [Địa điểm]

Chủ trì: [Họ tên] — Thư ký: [Họ tên] — Thành viên tham dự: [Danh sách]

## NỘI DUNG VÀ KẾT LUẬN
1. Mục tiêu cuộc họp: [Nội dung].
2. Các phương án đã thảo luận: [Nội dung].
3. Quyết định và cách phối hợp: [Nội dung].

## BẢNG PHÂN CÔNG NHIỆM VỤ
| Thành viên | Nhiệm vụ | Sản phẩm bàn giao | Deadline |
| --- | --- | --- | --- |
| [Họ tên] | [Nhiệm vụ] | [Sản phẩm] | [Ngày giờ] |
| [Họ tên] | [Nhiệm vụ] | [Sản phẩm] | [Ngày giờ] |

## BẢNG ĐÁNH GIÁ ĐÓNG GÓP
| Thành viên | Công việc đã hoàn thành | Tỷ lệ đóng góp | Nhận xét |
| --- | --- | --- | --- |
| [Họ tên] | [Công việc] | [%] | [Nhận xét] |
| [Họ tên] | [Công việc] | [%] | [Nhận xét] |

Tổng tỷ lệ đóng góp của cả nhóm: 100%. Các thành viên thống nhất nội dung đánh giá trước khi nộp.

## XÁC NHẬN NHÓM TRƯỞNG
Ngày [ngày] tháng [tháng] năm [năm]

Nhóm trưởng ký và ghi rõ họ tên: [Họ tên]`,
  },
  {
    id: "don-sinh-vien", title: "Bộ Mẫu Đơn Sinh Viên (Xin Nghỉ Học / Bảo Lưu / Xác Nhận SV)", summary: "Ba mẫu đơn cơ bản để điền và điều chỉnh theo quy định của trường.",
    markdown: `# CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
Độc lập - Tự do - Hạnh phúc

## ĐƠN XIN NGHỈ HỌC
Kính gửi: Giảng viên phụ trách học phần [Tên học phần].

Em tên là: [Họ tên] — MSSV: [Mã số] — Lớp: [Lớp].

Em kính đề nghị được nghỉ học từ [ngày] đến [ngày] vì lý do: [Lý do].

Em cam kết bổ sung nội dung học tập và thực hiện yêu cầu của giảng viên.

Ngày [ngày] tháng [tháng] năm [năm] — Người làm đơn: [Ký, ghi rõ họ tên].

## ĐƠN XIN BẢO LƯU KẾT QUẢ HỌC TẬP
Kính gửi: Phòng Đào tạo và Ban chủ nhiệm khoa [Tên khoa].

Em tên là: [Họ tên] — MSSV: [Mã số] — Lớp: [Lớp] — Ngành: [Ngành].

Em đề nghị được bảo lưu từ [thời gian] đến [thời gian] vì: [Lý do].

Em cam kết hoàn thành các thủ tục, nghĩa vụ liên quan và trở lại học theo quy định của trường.

Ngày [ngày] tháng [tháng] năm [năm] — Người làm đơn: [Ký, ghi rõ họ tên].

## ĐƠN ĐỀ NGHỊ XÁC NHẬN SINH VIÊN
Kính gửi: Phòng Đào tạo / Phòng Công tác sinh viên [Tên trường].

Em tên là: [Họ tên] — MSSV: [Mã số] — Lớp: [Lớp] — Khóa: [Khóa].

Em đề nghị nhà trường xác nhận tình trạng sinh viên để: [Mục đích].

Em cam kết thông tin khai trên là đúng và sử dụng giấy xác nhận đúng mục đích.

Ngày [ngày] tháng [tháng] năm [năm] — Người làm đơn: [Ký, ghi rõ họ tên].`,
  },
];

export const NOTION_TEMPLATES = [
  { id: "hub", title: "Student Hub & Quản Lý Deadline Học Kỳ", summary: "Một trang để nhìn rõ lịch học, deadline và việc cần làm.", url: "https://www.notion.com/templates", markdown: `# Student Hub — Học kỳ [Tên học kỳ]

> Mỗi đầu tuần, chọn ba ưu tiên và xem lại deadline của từng môn.

## Mục tiêu học kỳ
- [ ] Hoàn thành kế hoạch học tập
- [ ] Cập nhật điểm và lịch kiểm tra mỗi tuần
- [ ] Dành thời gian nghỉ ngơi

## Deadline
| Môn học | Công việc | Hạn nộp | Trạng thái | Ưu tiên |
| --- | --- | --- | --- | --- |
| [Môn] | [Bài tập] | [Ngày] | Chưa bắt đầu | Cao |
| [Môn] | [Thuyết trình] | [Ngày] | Đang làm | Vừa |

## Lịch học
| Thứ | Môn / hoạt động | Giờ | Địa điểm |
| --- | --- | --- | --- |
| Hai | [Môn] | [Giờ] | [Phòng] |

## Kế hoạch tuần
- [ ] Xem trước nội dung buổi học
- [ ] Chia nhỏ bài tập lớn thành từng bước
- [ ] Tổng kết tuần và chuẩn bị tuần mới

## Ghi chú nhanh
- Ý tưởng: [Nội dung]
- Câu hỏi cần hỏi giảng viên: [Nội dung]` },
  { id: "gpa", title: "Bảng Theo Dõi Tín Chỉ & Mục Tiêu GPA 3.6+", summary: "Theo dõi tín chỉ và tính mục tiêu dựa trên thang điểm của trường.", url: "https://www.notion.com/templates", markdown: `# Tín chỉ & mục tiêu GPA

> GPA mục tiêu 3.6+ chỉ là mốc tham khảo; hãy dùng quy định quy đổi và cách tính của trường bạn.

## Tổng quan
- Mục tiêu GPA: 3.6 / 4.0
- Tín chỉ tích lũy: [Số tín chỉ]
- GPA hiện tại: [Điểm]
- Tín chỉ còn lại: [Số tín chỉ]

## Bảng môn học
| Học kỳ | Môn học | Tín chỉ | Điểm hệ 4 | Tín chỉ × điểm | Trạng thái |
| --- | --- | --- | --- | --- | --- |
| [Kỳ] | [Môn] | 3 | [Điểm] | [Tích] | Đang học |
| [Kỳ] | [Môn] | 2 | [Điểm] | [Tích] | Đã hoàn thành |

## Cách kiểm tra
GPA có trọng số = tổng (tín chỉ × điểm hệ 4) / tổng tín chỉ được tính GPA. Kiểm tra quy định trường về môn học lại và môn không tính điểm.

## Kế hoạch cải thiện
- [ ] Xác định môn cần ưu tiên
- [ ] Gặp giảng viên khi chưa hiểu bài
- [ ] Cập nhật điểm sau mỗi đợt đánh giá` },
  { id: "on-thi", title: "Sổ Tay Ôn Thi Spaced Repetition & Active Recall", summary: "Biến ghi chú thành câu hỏi và lịch ôn cách quãng.", url: "https://www.notion.com/templates", markdown: `# Sổ tay ôn thi chủ động

> Tự trả lời trước khi xem đáp án; điều chỉnh lịch ôn theo mức độ ghi nhớ.

## Danh sách chủ đề
| Môn | Chủ đề | Câu hỏi tự kiểm tra | Lần ôn tiếp | Mức độ nhớ |
| --- | --- | --- | --- | --- |
| [Môn] | [Chủ đề] | [Câu hỏi] | [Ngày] | Cần ôn |
| [Môn] | [Chủ đề] | [Câu hỏi] | [Ngày] | Đã nhớ |

## Mẫu ghi chú active recall
### Câu hỏi
[Viết câu hỏi bằng lời của bạn]

### Trả lời từ trí nhớ
[Tự trả lời trước khi kiểm tra tài liệu]

### Đáp án và lỗ hổng kiến thức
[Bổ sung ý còn thiếu, ghi nguồn và trang]

## Lịch ôn gợi ý
- [ ] Lần 1: sau buổi học
- [ ] Lần 2: sau 1 ngày
- [ ] Lần 3: sau 3 ngày
- [ ] Lần 4: sau 7 ngày
- [ ] Làm đề tổng hợp và xem lại lỗi` },
];

const canvaPack = (id: string, title: string, keyword: string, palette: string[]) => ({ id, title, keyword, palette, url: `https://www.canva.com/templates/?query=${encodeURIComponent(keyword)}` });
export const CANVA_SLIDE_PACKS = [
  canvaPack("academic", "Học thuật tối giản", "Minimalist Academic Presentation", ["#e8e5df", "#2d2d2b", "#faf9f6"]),
  canvaPack("swiss", "Swiss Editorial", "Swiss Editorial Pitch Deck", ["#e6e3de", "#171717", "#a7a29b"]),
  canvaPack("group", "Báo cáo nhóm trực quan", "Pastel Group Report Infographic", ["#e6dfdc", "#b7b0ab", "#f7f4ef"]),
  canvaPack("thesis", "Bảo vệ khóa luận", "Minimalist Thesis Defense Presentation", ["#d9d9d7", "#444444", "#f4f4f1"]),
  canvaPack("research", "Nghiên cứu & dữ liệu", "Monochrome Research Presentation", ["#242424", "#b9b9b4", "#f6f5f1"]),
  canvaPack("portfolio", "Portfolio sinh viên", "Minimalist Student Portfolio Presentation", ["#d8d0c6", "#4b4743", "#f6f1e9"]),
];

export interface StudentCvData { fullName: string; education: string; gpa: string; contact: string; objective: string; experience: string; skills: string; }
export const DEFAULT_STUDENT_CV: StudentCvData = { fullName: "NGUYỄN MINH AN", education: "Sinh viên ngành Marketing • Đại học [Tên trường]", gpa: "3.6/4.0", contact: "email@example.com | 09xx xxx xxx | linkedin.com/in/ten-ban", objective: "Mong muốn vận dụng kiến thức và phát triển kỹ năng trong môi trường làm việc chuyên nghiệp.", experience: "Dự án môn học: Phân tích khách hàng và xây dựng kế hoạch truyền thông.\nCâu lạc bộ: Phối hợp tổ chức sự kiện và quản lý nội dung.", skills: "Nghiên cứu, làm việc nhóm, thuyết trình, Microsoft Office" };
export function buildCvMarkdown(cv: StudentCvData): string {
  return `# ${cv.fullName}\n\n${cv.education}\n\nGPA: ${cv.gpa}\n\n${cv.contact}\n\n## MỤC TIÊU NGHỀ NGHIỆP\n\n${cv.objective}\n\n## DỰ ÁN VÀ HOẠT ĐỘNG\n\n${cv.experience.split("\n").filter(Boolean).map(line => `- ${line}`).join("\n")}\n\n## KỸ NĂNG\n\n${cv.skills}`;
}
