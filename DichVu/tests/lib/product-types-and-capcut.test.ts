import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
(globalThis as any).React = React;
import fs from "fs";
import path from "path";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/contexts/CartContext", () => ({
  useCart: () => ({ addToCart: vi.fn() }),
}));

const mockGetProductBySlug = vi.fn();
vi.mock("@/services/catalog.service", () => ({
  getProductBySlug: (...args: any[]) => mockGetProductBySlug(...args),
}));

import * as ProductTypes from "@/lib/product-types";

describe("isSmmServiceTitleOrSlug & CapCut Product Detail Flow", () => {
  beforeEach(() => {
    mockGetProductBySlug.mockReset();
  });

  describe("isSmmServiceTitleOrSlug", () => {
    it("is exported as a function from @/lib/product-types", () => {
      expect(typeof (ProductTypes as any).isSmmServiceTitleOrSlug).toBe("function");
    });

    it("returns false for CapCut, YouTube Premium, Locket, and non-SMM products", () => {
      const fn = (ProductTypes as any).isSmmServiceTitleOrSlug;
      expect(typeof fn).toBe("function");

      const nonSmmCases = [
        {
          categorySlug: "software",
          slug: "capcut-pro-7-ngay",
          title: "Tài khoản CapCut Pro 7 Ngày (Full Hiệu Ứng AI)",
        },
        {
          categorySlug: "software",
          slug: "capcut-pro-30-ngay",
          title: "Tài khoản CapCut Pro 30 Ngày (Full Hiệu Ứng AI)",
        },
        {
          categorySlug: "software",
          slug: "capcut-pro-6-thang",
          title: "Tài khoản CapCut Pro Cá Nhân 6 Tháng (2 Thiết Bị)",
        },
        {
          categorySlug: "giai-tri",
          slug: "youtube-premium-1-thang",
          title: "Gói Gia Hạn YouTube Premium 1 Tháng (Email Chính Chủ)",
        },
        {
          categorySlug: "software",
          slug: "locket-gold-vinh-vien",
          title: "Locket Gold Vĩnh Viễn (iOS DNS) - Full Tính Năng, Quay 60s & Photobooth",
        },
        {
          categorySlug: "ai-tool",
          slug: "chatgpt-plus-1-thang-bhf",
          title: "Tài Khoản ChatGPT Plus 1 Tháng Riêng Tư (Full Time BHF)",
        },
      ];

      for (const sample of nonSmmCases) {
        expect(fn(sample)).toBe(false);
      }
    });

    it("returns true for dich-vu-mxh categories and SMM interaction slugs/titles", () => {
      const fn = (ProductTypes as any).isSmmServiceTitleOrSlug;
      expect(typeof fn).toBe("function");

      const smmCases = [
        {
          categorySlug: "dich-vu-mxh",
          slug: "tang-view-youtube-1000",
          title: "Tăng View Video YouTube SEO (Bảo Hành Trọn Đời)",
        },
        {
          categorySlug: "dich-vu-mxh",
          slug: "tang-bot-start-telegram",
          title: "Tăng Lượt Bot Start Telegram (Chạy Tự Động 24/7)",
        },
        {
          categorySlug: null,
          slug: "tang-tim-tiktok-1000",
          title: "Tăng Tim / Like TikTok Việt Nam (Siêu Tốc)",
        },
        {
          categorySlug: null,
          slug: null,
          title: "Tăng Follower Facebook (Profile/Page)",
        },
        {
          categorySlug: "tiktok",
          slug: null,
          title: "Dịch vụ TikTok",
        },
      ];

      for (const sample of smmCases) {
        expect(fn(sample)).toBe(true);
      }
    });
  });

  describe("ProductDetailPage SSR rendering for CapCut packages", () => {
    function buildCapCutProduct(overrides: Partial<any>) {
      return {
        id: "capcut-id",
        title: "Tài khoản CapCut Pro 7 Ngày (Full Hiệu Ứng AI)",
        slug: "capcut-pro-7-ngay",
        description: "Mô tả CapCut Pro",
        price: 15000,
        originalPrice: 39000,
        type: "ACCOUNT",
        categoryId: "cat-sw",
        thumbnailUrl: null,
        stockCount: 5,
        isActive: true,
        minQuantity: 1,
        maxQuantity: null,
        fulfillmentType: "API_DROPSHIP",
        createdAt: new Date(),
        updatedAt: new Date(),
        category: {
          id: "cat-sw",
          name: "Phần Mềm & Bản Quyền",
          slug: "software",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        ...overrides,
      };
    }

    it("renders capcut-pro-7-ngay detail page cleanly without crashing", async () => {
      const ProductDetailPage = (await import("@/app/products/[slug]/page")).default;
      mockGetProductBySlug.mockResolvedValueOnce(buildCapCutProduct({}));

      const element = await ProductDetailPage({ params: { slug: "capcut-pro-7-ngay" } });
      const html = renderToStaticMarkup(element);

      expect(html).toContain("Tài khoản CapCut Pro 7 Ngày");
      expect(html).toContain("Hạn 7 ngày");
      expect(html).toContain("Bảo hành Full 7 ngày (BHF)");
    });

    it("renders capcut-pro-30-ngay detail page with 30-day warranty & duration", async () => {
      const ProductDetailPage = (await import("@/app/products/[slug]/page")).default;
      mockGetProductBySlug.mockResolvedValueOnce(
        buildCapCutProduct({
          id: "capcut-30d",
          slug: "capcut-pro-30-ngay",
          title: "Tài khoản CapCut Pro 30 Ngày (Full Hiệu Ứng AI)",
          price: 69000,
          originalPrice: 139000,
        })
      );

      const element = await ProductDetailPage({ params: { slug: "capcut-pro-30-ngay" } });
      const html = renderToStaticMarkup(element);

      expect(html).toContain("Hạn 30 ngày");
      expect(html).toContain("Bảo hành Full 30 ngày (BHF)");
    });

    it("renders capcut-pro-6-thang detail page with 6-month warranty and 2-device spec", async () => {
      const ProductDetailPage = (await import("@/app/products/[slug]/page")).default;
      mockGetProductBySlug.mockResolvedValueOnce(
        buildCapCutProduct({
          id: "capcut-6m",
          slug: "capcut-pro-6-thang",
          title: "Tài khoản CapCut Pro Cá Nhân 6 Tháng (2 Thiết Bị)",
          price: 369000,
          originalPrice: 590000,
          stockCount: 112,
        })
      );

      const element = await ProductDetailPage({ params: { slug: "capcut-pro-6-thang" } });
      const html = renderToStaticMarkup(element);

      expect(html).toContain("Hạn 180 ngày (6 tháng)");
      expect(html).toContain("Bảo hành Full 6 tháng (BHF)");
      expect(html).not.toContain("Bảo hành Full 30 ngày (BHF)");
      expect(html).toContain("2 thiết bị");
      expect(html).not.toContain("CapCut Pro (30 ngày)");
    });
  });

  describe("ProductPurchaseBox live stock synchronization", () => {
    it("uses effectiveStock rather than stale stockCount prop for max limit and checkout guard", () => {
      const boxPath = path.resolve(process.cwd(), "src/components/ProductPurchaseBox.tsx");
      const content = fs.readFileSync(boxPath, "utf-8");

      expect(content).toContain("const effectiveStock = isLiveChecked ? liveStock : stockCount;");
      expect(content).not.toContain("!inStock || stockCount < quantity");
      expect(content).toContain("!inStock || effectiveStock < quantity");
      expect(content).toMatch(/effectiveMax\s*=[\s\S]*?effectiveStock/);
    });
  });
});
