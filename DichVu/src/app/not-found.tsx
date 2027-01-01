import Link from "next/link";
import { Home, Search } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-16">
      <div className="max-w-md w-full rounded-3xl border border-border bg-card p-8 text-center shadow-lg space-y-5">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary font-mono text-2xl font-extrabold">
          404
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-extrabold text-foreground">
            Không tìm thấy trang
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Đường dẫn bạn truy cập không tồn tại hoặc sản phẩm đã ngừng kinh doanh.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 transition"
          >
            <Home className="h-4 w-4" />
            <span>Về trang chủ</span>
          </Link>
          <Link
            href="/lookup"
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-background px-5 py-2.5 text-sm font-semibold text-foreground hover:bg-accent transition"
          >
            <Search className="h-4 w-4" />
            <span>Tra cứu đơn hàng</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
