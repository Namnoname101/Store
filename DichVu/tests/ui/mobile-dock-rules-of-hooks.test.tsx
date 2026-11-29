import { describe, it, expect, vi } from "vitest";
import React from "react";
import ReactDOMServer from "react-dom/server";
import MobileBottomDock from "@/components/MobileBottomDock";
import AppSidebar from "@/components/AppSidebar";
import BuffHubClient from "@/components/BuffHubClient";
import { SidebarProvider } from "@/contexts/SidebarContext";
import { CartProvider } from "@/contexts/CartContext";

let mockPathname = "/products/api-claude-10-max-10-credit";

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

describe("Rules of Hooks Validation for AppSidebar and MobileBottomDock", () => {
  it("renders MobileBottomDock safely across storefront and /checkout routes", () => {
    mockPathname = "/products/api-claude-10-max-10-credit";
    const html1 = ReactDOMServer.renderToString(
      React.createElement(SidebarProvider, null, React.createElement(MobileBottomDock))
    );
    expect(html1).toContain("<nav");

    // Checkout route: should return null cleanly without crashing hooks
    mockPathname = "/checkout/ORD123456";
    const html2 = ReactDOMServer.renderToString(
      React.createElement(SidebarProvider, null, React.createElement(MobileBottomDock))
    );
    expect(html2).toBe("");
  });

  it("renders AppSidebar safely across storefront and /admin routes", () => {
    mockPathname = "/products/api-claude-10-max-10-credit";
    const html1 = ReactDOMServer.renderToString(
      React.createElement(SidebarProvider, null, React.createElement(AppSidebar))
    );
    expect(html1).toBeDefined();

    mockPathname = "/admin/products";
    const html2 = ReactDOMServer.renderToString(
      React.createElement(SidebarProvider, null, React.createElement(AppSidebar))
    );
    expect(html2).toBe("");
  });

  it("renders restructured top Buff MXH link, Free Tools group, and collapsed Dev accordions", () => {
    mockPathname = "/buff";
    const html = ReactDOMServer.renderToString(
      React.createElement(SidebarProvider, null, React.createElement(AppSidebar))
    );
    expect(html).toContain("Khám phá &amp; Mua sắm");
    expect(html).toContain("Trung tâm Buff MXH");
    expect(html).toContain("href=\"/buff\"");
    expect(html).toContain("6 Kênh");
    expect(html).toContain("Công cụ miễn phí");
    expect(html).toContain("Prompt AI Master");
    expect(html).toContain("Ứng dụng Bản quyền");
    expect(html).toContain("Check Quota API Key");
    expect(html).toContain("Hướng dẫn cài đặt AI");
    // Dev sublinks stay collapsed by default on non-dev routes
    expect(html).not.toContain("Cấu hình API Claude");
    expect(html).not.toContain("TikTok Buff");
    expect(html).not.toContain("Facebook Buff");

    // Auto-expands Check Quota accordion when user visits a quota route
    mockPathname = "/check-usage";
    const quotaHtml = ReactDOMServer.renderToString(
      React.createElement(SidebarProvider, null, React.createElement(AppSidebar))
    );
    expect(quotaHtml).toContain("Claude / Cursor");
    expect(quotaHtml).toContain("Codex &amp; Logs");
  });

  it("renders BuffHubClient safely across 6 SMM platforms and multi-server tiers with official Shopee SVG", async () => {
    const { HACKTIM_SMM_PRODUCTS } = await import("../../prisma/seed-hacktim");
    const mockItems = HACKTIM_SMM_PRODUCTS.map((p, idx) => ({
      id: `smm-${idx}`,
      title: p.title,
      slug: p.slug,
      description: p.description,
      price: p.price,
      originalPrice: p.originalPrice,
      type: p.type,
      stockCount: p.supplierStock,
      thumbnailUrl: p.thumbnailUrl,
      minQuantity: p.minQuantity,
      maxQuantity: p.maxQuantity,
      category: { name: "Dịch Vụ MXH", slug: "dich-vu-mxh" },
    }));

    const html = ReactDOMServer.renderToString(
      React.createElement(
        CartProvider,
        null,
        React.createElement(BuffHubClient, {
          products: mockItems,
          initialPlatform: "instagram",
        })
      )
    );
    expect(html).toContain("Chọn Kênh Mạng Xã Hội");
    expect(html).toContain("TikTok");
    expect(html).toContain("Facebook");
    expect(html).toContain("Instagram");
    expect(html).toContain("Telegram");
    expect(html).toContain("YouTube");
    expect(html).toContain("Shopee");
    expect(html).toContain("text-[#EE4D2D]");
    expect(html).toContain("Tăng Follower Instagram Việt Nam");
    expect(html).toContain("Đặt chạy ngay");
  });
});
