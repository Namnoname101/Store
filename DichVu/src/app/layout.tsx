import type { Metadata } from "next";
import { IBM_Plex_Sans, JetBrains_Mono } from "next/font/google";
import StorefrontShell from "@/components/StorefrontShell";
import AppSidebar from "@/components/AppSidebar";
import MobileBottomDock from "@/components/MobileBottomDock";
import { ThemeProvider } from "@/components/ThemeProvider";
import { CartProvider } from "@/contexts/CartContext";
import { SidebarProvider } from "@/contexts/SidebarContext";
import "./globals.css";

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex-sans",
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

export const metadata: Metadata = {
  title: "KhoDEE V2 - Chợ Tài Nguyên Số & Key Bản Quyền Tự Động 24/7",
  description:
    "KhoDEE V2 - Hệ thống cung cấp API AI (Claude, Codex, OpenAI), Tài Khoản Bản Quyền & Nguyên Liệu Số tự động uy tín 24/7 qua VietQR.",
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
      className={`${ibmPlexSans.variable} ${jetbrainsMono.variable} overflow-x-hidden`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){
              try {
                var t = localStorage.getItem('theme');
                if (t === 'dark') { document.documentElement.classList.add('dark'); }
                else { document.documentElement.classList.remove('dark'); }
              } catch(e) {}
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
      <body
        className="font-sans min-h-screen bg-background text-foreground antialiased flex flex-col selection:bg-primary selection:text-primary-foreground transition-colors duration-150 overflow-x-hidden w-full max-w-full"
      >
        <ThemeProvider>
          <CartProvider>
            <SidebarProvider>
              <AppSidebar />
              <StorefrontShell>{children}</StorefrontShell>
              <MobileBottomDock />
            </SidebarProvider>
          </CartProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
