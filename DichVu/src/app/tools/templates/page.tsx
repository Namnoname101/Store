import type { Metadata } from "next";
import TemplatesHubClient from "@/components/tools/TemplatesHubClient";

export const metadata: Metadata = {
  title: "Kho Template Học Tập & CV Sinh Viên Miễn Phí | KhoDEE",
  description: "Tải mẫu Word sinh viên, tạo CV chuẩn ATS, sao chép workspace Notion và tìm mẫu slide Canva cho học tập.",
};

export default function TemplatesPage() {
  return <TemplatesHubClient />;
}
