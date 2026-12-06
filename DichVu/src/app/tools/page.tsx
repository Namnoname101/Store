import React from "react";
import type { Metadata } from "next";
import ToolsHubLandingClient from "@/components/tools/ToolsHubLandingClient";

export const metadata: Metadata = {
  title: "Trạm Công Cụ Sinh Viên Miễn Phí — AI sang Word, Bìa Tiểu Luận, APA 7, Kho Prompt | KhoDEE",
  description:
    "Bộ công cụ học tập miễn phí 100% cho học sinh sinh viên Việt Nam: chuyển ChatGPT/Gemini sang Word chuẩn công thức Toán, tạo bìa tiểu luận ĐH VN, trích dẫn APA 7, AI chia nhỏ deadline, khử mùi AI, ghép PDF, đổi ảnh HEIC và kho 60+ prompt thực chiến.",
  keywords: [
    "công cụ miễn phí cho sinh viên",
    "copy chatgpt sang word không lỗi công thức",
    "tạo bìa tiểu luận word",
    "trích dẫn apa 7 tiếng việt",
    "kho prompt sinh viên",
    "khử mùi ai humanize",
    "ghép pdf miễn phí",
    "đổi ảnh heic sang jpg",
    "KhoDEE",
  ],
  openGraph: {
    title: "Trạm Công Cụ Sinh Viên & AI Miễn Phí | KhoDEE",
    description:
      "10 tiện ích học tập miễn phí 0đ không cần đăng nhập cho sinh viên đại học Việt Nam.",
  },
};

export default function ToolsHubPage() {
  return <ToolsHubLandingClient />;
}
