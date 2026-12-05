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

const STORAGE_KEY = "kho_dee_sidebar_v3_collapsed";
const SIDEBAR_WIDTH_PX = "288px";

export function SidebarProvider({ children }: { children: React.ReactNode }) {
  // Open by default on desktop so first-time visitors see all 25+ AI & App brands immediately
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [isMobileOpen, setIsMobileOpen] = useState<boolean>(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved !== null) {
        setIsCollapsed(saved === "true");
      }
    } catch {
      // Ignore localStorage errors
    }
  }, []);

  const setCollapsed = useCallback((collapsed: boolean) => {
    setIsCollapsed(collapsed);
    try {
      localStorage.setItem(STORAGE_KEY, String(collapsed));
    } catch {
      // Ignore
    }
  }, []);

  const toggleSidebar = useCallback(() => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const toggleMobile = useCallback(() => {
    setIsMobileOpen((prev) => !prev);
  }, []);

  const pathname = usePathname();
  const isAdmin = pathname?.startsWith("/admin");

  // Sync CSS custom property & admin layout class
  useEffect(() => {
    if (typeof document !== "undefined") {
      if (isAdmin) {
        document.body.classList.add("admin-layout");
        document.documentElement.style.setProperty("--sidebar-offset", "0px");
      } else {
        document.body.classList.remove("admin-layout");
        document.documentElement.style.setProperty(
          "--sidebar-offset",
          isCollapsed ? "0px" : SIDEBAR_WIDTH_PX
        );
      }
    }
  }, [isCollapsed, isAdmin]);

  // Ctrl+B / Cmd+B toggles desktop sidebar; Escape closes mobile drawer only
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleSidebar();
      } else if (e.key === "Escape") {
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
  isCollapsed: false,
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
