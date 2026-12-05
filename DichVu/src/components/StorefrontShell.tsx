"use client";

import React, { Suspense } from "react";
import { usePathname } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import CartDrawer from "@/components/CartDrawer";
import FloatingSupport from "@/components/FloatingSupport";
import LiveOrderTicker from "@/components/LiveOrderTicker";
import AffiliateTracker from "@/components/AffiliateTracker";
import { ScrollProgressBar } from "@/components/motion/MotionPrimitives";

export default function StorefrontShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith("/admin");

  if (isAdmin) {
    return (
      <main className="min-h-screen flex flex-col bg-background text-foreground">
        {children}
      </main>
    );
  }

  return (
    <>
      <Suspense fallback={null}>
        <AffiliateTracker />
      </Suspense>
      <LiveOrderTicker />
      <Navbar />
      <main className="flex-1 relative">
        <ScrollProgressBar />
        <div
          aria-hidden="true"
          className="fixed top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-[520px] glow-mesh pointer-events-none -z-10"
        />
        {children}
      </main>
      <Footer />
      <CartDrawer />
      <FloatingSupport />
    </>
  );
}
