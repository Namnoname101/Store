import type { Metadata } from "next";
import { Bricolage_Grotesque, Be_Vietnam_Pro, JetBrains_Mono } from "next/font/google";
import StorefrontShell from "@/components/StorefrontShell";
import AppSidebar from "@/components/AppSidebar";
import MobileBottomDock from "@/components/MobileBottomDock";
import { ThemeProvider } from "@/components/ThemeProvider";
import { CartProvider } from "@/contexts/CartContext";
import { SidebarProvider } from "@/contexts/SidebarContext";
import MotionRoot from "@/components/motion/MotionRoot";
import "./globals.css";

const bricolageGrotesque = Bricolage_Grotesque({
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-display",
  display: "swap",
  fallback: ["system-ui", "-apple-system", "Segoe UI", "sans-serif"],
});

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-be-vietnam-pro",
  display: "swap",
  fallback: ["system-ui", "-apple-system", "Segoe UI", "Roboto", "Arial", "sans-serif"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", "monospace"],
});

const APP_BASE_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://daitruongstore.fly.dev").replace(/\/+$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(APP_BASE_URL),
  title: "Kho DEE — Hệ Sinh Thái API AI & Bản Quyền Số Tự Động 24/7",
  description:
    "Kho DEE — Cung cấp API AI thế hệ mới (Claude 5.5/5.6, OpenAI GPT-6, Gemini 4 Argon), Tài Khoản Bản Quyền & Buff MXH tự động 24/7 qua VietQR.",
  openGraph: {
    type: "website",
    locale: "vi_VN",
    url: APP_BASE_URL,
    siteName: "Kho DEE",
    title: "Kho DEE — Hệ Sinh Thái API AI & Bản Quyền Số Tự Động 24/7",
    description:
      "Cung cấp API AI thế hệ mới (Claude 5.5/5.6, OpenAI GPT-6, Gemini 4 Argon), Tài Khoản Bản Quyền & Buff MXH tự động 24/7 qua VietQR.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Kho DEE — API AI & Bản Quyền Số Tự Động 24/7",
    description:
      "Claude 5.5/5.6, OpenAI GPT-6, Gemini 4 Argon & Tài Khoản Bản Quyền giao tự động 24/7.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`dark ${bricolageGrotesque.variable} ${beVietnamPro.variable} ${jetbrainsMono.variable} overflow-x-hidden`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){
              try {
                var t = localStorage.getItem('theme');
                if (t === 'light') { document.documentElement.classList.remove('dark'); }
                else { document.documentElement.classList.add('dark'); }
              } catch(e) { document.documentElement.classList.add('dark'); }
              // Auto reload on stale deployment ChunkLoadError
              window.addEventListener('error', function(e) {
                if (e && e.message && /Loading chunk .* failed/i.test(e.message)) {
                  window.location.reload();
                }
              });
              window.addEventListener('unhandledrejection', function(e) {
                if (e && e.reason && /Loading chunk .* failed|ChunkLoadError/i.test(e.reason.message || String(e.reason))) {
                  window.location.reload();
                }
              });
            })()`,
          }}
        />
      </head>
      <body className="font-sans min-h-screen bg-background text-foreground antialiased flex flex-col selection:bg-primary selection:text-primary-foreground transition-colors duration-200 overflow-x-hidden w-full max-w-full">
        <ThemeProvider>
          <MotionRoot>
            <CartProvider>
              <SidebarProvider>
                <AppSidebar />
                <StorefrontShell>{children}</StorefrontShell>
                <MobileBottomDock />
              </SidebarProvider>
            </CartProvider>
          </MotionRoot>
        </ThemeProvider>
      </body>
    </html>
  );
}
