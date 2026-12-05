"use client";

import React, { useState, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  MessageCircle,
  X,
  ExternalLink,
  ShieldCheck,
  Headphones,
  Send,
} from "lucide-react";
import { EASE_EXPO, SPRING_SNAPPY } from "@/components/motion/MotionPrimitives";

export default function FloatingSupport() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  if (pathname?.startsWith("/admin") || pathname?.startsWith("/buff")) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      className="fixed bottom-[70px] right-3 sm:bottom-5 sm:right-5 z-40 select-none print:hidden flex flex-col items-end"
    >
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.2, ease: EASE_EXPO }}
            className="mb-3 w-[304px] sm:w-[336px] rounded-xl bg-card border border-border p-4 shadow-2xl surface-specular"
          >
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-secondary border border-border flex items-center justify-center text-foreground">
                  <Headphones className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-foreground">Hỗ Trợ Trực Tuyến</h4>
                  <div className="flex items-center gap-1.5 text-[10.5px] font-mono text-muted-foreground">
                    <span className="w-1.5 h-1.5 rounded-full bg-foreground" />
                    <span>ONLINE 24/7</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-muted-foreground my-3 leading-relaxed">
              Cần hỗ trợ cài đặt API, bảo hành key hoặc kích hoạt tài khoản? Kết nối trực tiếp đội ngũ kỹ thuật:
            </p>

            <div className="space-y-2">
              <a
                href="https://t.me/daitruongstore"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[44px] flex items-center justify-between p-3 rounded-lg bg-secondary/50 hover:bg-secondary border border-border text-foreground transition-colors group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-md bg-background border border-border flex items-center justify-center text-foreground">
                    <Send className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-left">
                    <div className="text-xs font-semibold text-foreground">
                      Telegram CSKH 24/7
                    </div>
                    <div className="text-[11px] font-mono text-muted-foreground">
                      @daitruongstore
                    </div>
                  </div>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-muted-foreground group-hover:text-foreground transition-colors" />
              </a>

              <a
                href="https://www.facebook.com/2k2.2k6"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[44px] flex items-center justify-between p-3 rounded-lg bg-secondary/35 hover:bg-secondary border border-border text-foreground transition-colors group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-md bg-background border border-border flex items-center justify-center text-foreground font-mono font-bold text-xs">
                    f
                  </div>
                  <div className="text-left">
                    <div className="text-xs font-semibold text-foreground">
                      Facebook / Messenger
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      Hỗ trợ trực tiếp qua Inbox
                    </div>
                  </div>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-muted-foreground group-hover:text-foreground transition-colors" />
              </a>
            </div>

            <div className="mt-3 pt-2.5 border-t border-border flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Bảo hành minh bạch theo từng gói dịch vụ</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Monochrome Concierge Trigger */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.94 }}
        transition={SPRING_SNAPPY}
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Hỗ trợ trực tuyến"
        className="relative h-11 w-11 rounded-xl bg-foreground text-background border border-border shadow-xl flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {isOpen ? <X className="w-4 h-4" /> : <MessageCircle className="w-4 h-4" />}
      </motion.button>
    </div>
  );
}
