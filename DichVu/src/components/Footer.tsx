import Link from "next/link";
import { Mail, ArrowUpRight, Send } from "lucide-react";
import BrandMark from "@/components/BrandMark";

export default function Footer() {
  return (
    <footer className="relative overflow-hidden border-t border-border bg-background text-muted-foreground text-xs transition-colors">
      {/* Top 3-Pillar Swiss Hairline Strip */}
      <div className="border-b border-border">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border">
          <div className="py-5 sm:pr-6">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
              01 // TỰ ĐỘNG
            </div>
            <div className="font-display font-bold text-foreground text-sm mt-1">
              Bàn Giao Tự Động 24/7
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              Nhận key &amp; file .TXT tức thì sau khi quét VietQR
            </div>
          </div>

          <div className="py-5 sm:px-6">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
              02 // MINH BẠCH
            </div>
            <div className="font-display font-bold text-foreground text-sm mt-1">
              Bảo Hành 1 Đổi 1
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              Đối soát chuẩn xác, cam kết rõ ràng theo từng gói
            </div>
          </div>

          <div className="py-5 sm:pl-6">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
              03 // KỸ THUẬT
            </div>
            <div className="font-display font-bold text-foreground text-sm mt-1">
              Hỗ Trợ Trực Tuyến 24/7
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              Đồng hành cấu hình IDE, API &amp; xử lý sự cố nhanh
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Grid */}
      <div className="relative z-10 mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Brand Column (5 cols) */}
          <div className="md:col-span-5 space-y-4">
            <Link href="/" className="inline-flex items-center gap-2.5 group">
              <BrandMark size={32} />
              <div className="flex items-baseline gap-2">
                <span className="font-display font-extrabold tracking-tight text-foreground text-base">
                  Kho DEE
                </span>
                <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">
                  AI &amp; LICENSE
                </span>
              </div>
            </Link>

            <p className="text-xs text-muted-foreground max-w-sm leading-relaxed">
              Hệ sinh thái cung cấp API Trí Tuệ Nhân Tạo thế hệ mới (Claude 5.5/5.6, OpenAI GPT-6, Gemini 4 Argon), Tài Khoản Bản Quyền &amp; Buff MXH tự động 24/7 qua VietQR NAPAS.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1 text-xs">
              <a
                href="mailto:Dai99133@gmail.com"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-foreground hover:bg-secondary transition-colors font-mono"
              >
                <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Dai99133@gmail.com</span>
              </a>
              <a
                href="https://t.me/daitruongstore"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-foreground hover:bg-secondary transition-colors font-mono"
              >
                <Send className="h-3.5 w-3.5 text-muted-foreground" />
                <span>@daitruongstore</span>
              </a>
            </div>
          </div>

          {/* Catalog Column (3 cols) */}
          <div className="md:col-span-3 space-y-3.5">
            <h3 className="text-[10.5px] font-mono font-semibold uppercase tracking-[0.14em] text-foreground">
              Kho Tài Nguyên
            </h3>
            <ul className="space-y-2.5 text-xs">
              <li>
                <Link href="/?category=ai-api#catalog" className="hover:text-foreground transition-colors">
                  API AI (Claude 5.5, Codex, Cursor)
                </Link>
              </li>
              <li>
                <Link href="/?category=tai-khoan-ai#catalog" className="hover:text-foreground transition-colors">
                  Tài Khoản AI (ChatGPT Plus, Gemini 4)
                </Link>
              </li>
              <li>
                <Link href="/?category=ban-quyen#catalog" className="hover:text-foreground transition-colors">
                  Bản Quyền (Locket, CapCut, Canva, Office)
                </Link>
              </li>
              <li>
                <Link href="/buff" className="hover:text-foreground transition-colors">
                  Trung Tâm Buff MXH (6 Kênh)
                </Link>
              </li>
              <li>
                <Link href="/ctv" className="hover:text-foreground transition-colors">
                  Chương Trình Cộng Tác Viên (0đ Vốn)
                </Link>
              </li>
            </ul>
          </div>

          {/* Utilities & Docs Column (4 cols) */}
          <div className="md:col-span-4 space-y-3.5">
            <h3 className="text-[10.5px] font-mono font-semibold uppercase tracking-[0.14em] text-foreground">
              Tiện Ích &amp; Tài Liệu
            </h3>
            <ul className="space-y-2.5 text-xs">
              <li>
                <Link href="/topup" className="hover:text-foreground transition-colors inline-flex items-center gap-2">
                  <span>Nạp Số Dư Ví Tự Động</span>
                  <span className="font-mono text-[10.5px] text-foreground">(+5%)</span>
                </Link>
              </li>
              <li>
                <Link href="/lookup" className="hover:text-foreground transition-colors">
                  Tra Cứu Đơn Hàng &amp; Lấy Lại Key
                </Link>
              </li>
              <li>
                <Link href="/developer/usage" className="hover:text-foreground transition-colors">
                  Tra Cứu Quota Codex API &amp; Logs
                </Link>
              </li>
              <li>
                <Link href="/check-usage" className="hover:text-foreground transition-colors">
                  Kiểm Tra Dung Lượng Claude / Cursor
                </Link>
              </li>
              <li>
                <Link href="/huong-dan/codex" className="hover:text-foreground transition-colors inline-flex items-center gap-1">
                  <span>Kích Hoạt ChatGPT &amp; Codex (1-Click)</span>
                  <ArrowUpRight className="h-3 w-3 opacity-60" />
                </Link>
              </li>
              <li>
                <Link href="/huong-dan/api-claude" className="hover:text-foreground transition-colors inline-flex items-center gap-1">
                  <span>Hướng Dẫn Cấu Hình API Claude</span>
                  <ArrowUpRight className="h-3 w-3 opacity-60" />
                </Link>
              </li>
              <li>
                <Link href="/tools" className="hover:text-foreground transition-colors inline-flex items-center gap-1 font-medium text-foreground">
                  <span>Trạm Công Cụ Sinh Viên (Miễn Phí)</span>
                  <ArrowUpRight className="h-3 w-3 opacity-60" />
                </Link>
              </li>
              <li>
                <Link href="/tools/tien-ich" className="hover:text-foreground transition-colors">
                  AI → Word • Bìa Tiểu Luận • APA 7 • PDF
                </Link>
              </li>
              <li>
                <Link href="/tools/kho-prompt" className="hover:text-foreground transition-colors">
                  Kho 60+ Prompt &amp; AI Cứu Deadline
                </Link>
              </li>
              <li>
                <Link href="/tools/prompt-master" className="hover:text-foreground transition-colors">
                  Prompt AI Master Studio (Miễn Phí)
                </Link>
              </li>
              <li>
                <Link href="/preview/guide" className="hover:text-foreground transition-colors inline-flex items-center gap-1">
                  <span>Xem Trước Giao Diện Bàn Giao</span>
                  <ArrowUpRight className="h-3 w-3 opacity-60" />
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright & Minimal Live Status */}
        <div className="mt-10 pt-6 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
          <div>
            © {new Date().getFullYear()} Kho DEE · by DaiTruong. Hệ sinh thái tài nguyên số tự động.
          </div>
          <div className="inline-flex items-center gap-2 font-mono text-[11px] text-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-foreground" />
            <span>TPBANK VIETQR NAPAS ACTIVE</span>
          </div>
        </div>
      </div>

      {/* Subtle Architectural Watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none overflow-hidden text-center leading-none -mb-6 sm:-mb-10"
      >
        <span className="font-display font-extrabold tracking-tighter text-[clamp(4rem,15vw,12rem)] text-foreground/[0.03] whitespace-nowrap">
          KHO DEE
        </span>
      </div>
    </footer>
  );
}
