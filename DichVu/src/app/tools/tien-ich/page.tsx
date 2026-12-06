import React from "react";
import type { Metadata } from "next";
import UtilitiesHubClient from "@/components/tools/UtilitiesHubClient";

export const metadata: Metadata = {
  title:
    "AI sang Word (.docx) Công Thức Toán, Tạo Bìa Tiểu Luận ĐH VN, Trích Dẫn APA 7 & PDF/HEIC | KhoDEE",
  description:
    "Chuyển bài ChatGPT/Gemini sang Word không lỗi công thức Toán LaTeX & bảng biểu, tạo bìa tiểu luận 10+ trường ĐH Việt Nam, tạo trích dẫn APA 7 / IEEE / Bộ GD&ĐT từ DOI và ghép PDF, đổi ảnh iPhone HEIC miễn phí 100% tại trình duyệt.",
  keywords: [
    "copy chatgpt sang word không lỗi công thức",
    "chuyển latex sang word equation",
    "tạo bìa tiểu luận word miễn phí",
    "trích dẫn apa 7 tiếng việt",
    "ghép pdf miễn phí không giới hạn",
    "đổi ảnh heic sang jpg online",
    "KhoDEE",
  ],
};

export default function StudentUtilitiesPage() {
  return <UtilitiesHubClient />;
}
