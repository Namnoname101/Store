import type { Metadata } from "next";
import PromptLibraryClient from "@/components/tools/PromptLibraryClient";

export const metadata: Metadata = {
 title: "Kho Prompt AI Miễn Phí Cho Sinh Viên | KhoDEE",
 description: "Khám phá hơn 60 prompt tiếng Việt cho tiểu luận, nghiên cứu, slide, ngoại ngữ, lập trình, CV và sáng tạo hình ảnh AI. Tùy chỉnh và sao chép dễ dàng.",
 keywords: ["prompt AI sinh viên", "kho prompt miễn phí", "prompt tiểu luận", "prompt nghiên cứu khoa học", "prompt ChatGPT", "prompt tạo ảnh AI", "prompt CV thực tập"],
};
export default function Page() { return <PromptLibraryClient />; }
