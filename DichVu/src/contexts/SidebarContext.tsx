"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { usePathname } from "next/navigation";

interface SidebarContextType {
  isCollapsed: boolean;
  isMobileOpen: boolean;
  toggleSidebar: () => void;
  setCollapsed: (collapsed: boolean) => void;
  setMobileOpen: (open: boolean) => void;
  toggleMobile: () => void;
}

const SidebarContext = createContext<SidebarContextType | undefined>(undefined);

export function SidebarProvider({ children }: { children: React.ReactNode }) {
  // Full-bleed storefront by default; desktop sidebar opens as a floating monolith dock (zero layout jump)
  const [isCollapsed, setIsCollapsed] = useState<boolean>(true);
  const [isMobileOpen, setIsMobileOpen] = useState<boolean>(false);

  const setCollapsed = useCallback((collapsed: boolean) => {
    setIsCollapsed(collapsed);
  }, []);

  const toggleSidebar = useCallback(() => {
    setIsCollapsed((prev) => !prev);
  }, []);

  const toggleMobile = useCallback(() => {
    setIsMobileOpen((prev) => !prev);
  }, []);

  const pathname = usePathname();
  const isAdmin = pathname?.startsWith("/admin");

  // Keep layout 100% full-bleed (0px offset) so opening the floating dock never causes jarring page reflow
  useEffect(() => {
    if (typeof document !== "undefined") {
      if (isAdmin) {
        document.body.classList.add("admin-layout");
      } else {
        document.body.classList.remove("admin-layout");
      }
      document.documentElement.style.setProperty("--sidebar-offset", "0px");
    }
  }, [isAdmin]);

  // Keyboard shortcuts: Ctrl+B / Cmd+B toggles dock, Escape dismisses open dock
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleSidebar();
      } else if (e.key === "Escape") {
        setIsCollapsed(true);
        setIsMobileOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleSidebar]);

  useEffect(() => {
    const handleOpenEvent = () => setIsMobileOpen(true);
    const handleCloseEvent = () => setIsMobileOpen(false);
    window.addEventListener("open-mobile-sidebar", handleOpenEvent);
    window.addEventListener("close-mobile-sidebar", handleCloseEvent);
    return () => {
      window.removeEventListener("open-mobile-sidebar", handleOpenEvent);
      window.removeEventListener("close-mobile-sidebar", handleCloseEvent);
    };
  }, []);

  return (
    <SidebarContext.Provider
      value={{
        isCollapsed,
        isMobileOpen,
        toggleSidebar,
        setCollapsed,
        setMobileOpen: setIsMobileOpen,
        toggleMobile,
      }}
    >
      {children}
    </SidebarContext.Provider>
  );
}

const defaultSidebarContext: SidebarContextType = {
  isCollapsed: true,
  isMobileOpen: false,
  toggleSidebar: () => {},
  setCollapsed: () => {},
  setMobileOpen: () => {},
  toggleMobile: () => {},
};

export function useSidebar() {
  try {
    const context = useContext(SidebarContext);
    if (!context) {
      return defaultSidebarContext;
    }
    return context;
  } catch {
    return defaultSidebarContext;
  }
}
