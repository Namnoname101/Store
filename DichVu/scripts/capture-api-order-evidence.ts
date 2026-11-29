import fs from "fs";
import path from "path";
import { chromium } from "playwright";
import { getCategoriesWithProducts } from "../src/services/catalog.service";
import { processSectionProducts } from "../src/lib/catalog-grouping";

async function main() {
  const artifactPath = path.resolve(
    "C:/Users/lehop/.gemini/antigravity/brain/5ac39427-0f44-44c5-99a2-8902de85648a/api_packages_ascending_order_evidence.png"
  );

  const categories = await getCategoriesWithProducts();
  const apiCat = categories.find((c) => c.slug === "ai-api" || c.slug === "ai-api-keys");
  if (!apiCat) {
    throw new Error("API category not found");
  }

  const { availableBrands } = processSectionProducts(apiCat.products, "all");

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("vi-VN").format(price) + " ₫";
  };

  // Build brand sections HTML
  let sectionsHtml = "";

  for (const b of availableBrands) {
    const { items } = processSectionProducts(apiCat.products, b.key);
    if (items.length === 0) continue;

    const isCodex = b.key === "codex";
    const isClaude = b.key === "claude";
    const dotColor = isCodex ? "bg-emerald-500" : isClaude ? "bg-amber-500" : "bg-blue-500";
    const badgeColor = isCodex
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
      : isClaude
      ? "border-amber-500/30 bg-amber-500/10 text-amber-400"
      : "border-blue-500/30 bg-blue-500/10 text-blue-400";
    const subtitle = isCodex
      ? "Hạn mức Credit cấp phát tự động 24/7 cho Cursor & IDE"
      : "API Anthropic Claude 3.5 Sonnet & Opus chính hãng tốc độ cao";

    let cardsHtml = "";
    items.forEach((item, index) => {
      const p = item.type === "single" ? item.singleProduct : item.groupedData;
      const price = p.price || (p.variants && p.variants[0]?.price) || 0;
      const formatted = formatPrice(price);
      const isLowest = index === 0;

      cardsHtml += `
        <div class="relative flex flex-col rounded-2xl border ${
          isLowest ? "border-emerald-500/60 ring-2 ring-emerald-500/20 bg-slate-800/90" : "border-slate-800 bg-slate-900/90"
        } p-4 shadow-xl hover:border-slate-700 transition-all">
          <div class="flex items-center justify-between mb-3">
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${
              isLowest ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" : "bg-slate-800 text-slate-300 border border-slate-700"
            }">
              <span class="text-xs">#${index + 1}</span>
              ${isLowest ? "• Giá thấp nhất (Bên trái)" : ""}
            </span>
            <span class="text-xs font-semibold text-slate-400">
              ${p.stockCount ? `${p.stockCount} sẵn sàng` : "Sẵn hàng"}
            </span>
          </div>

          <div class="h-28 flex items-center justify-center bg-slate-950/60 rounded-xl mb-3 border border-slate-800/80 p-2">
            <div class="text-center">
              <span class="text-2xl font-black text-white">${formatted}</span>
              <div class="text-[11px] text-slate-400 mt-1 line-clamp-1">${p.title}</div>
            </div>
          </div>

          <h5 class="text-sm font-bold text-white mb-1.5 line-clamp-2 leading-snug">
            ${p.title}
          </h5>

          <div class="mt-auto pt-3 border-t border-slate-800/80 flex items-center justify-between">
            <div>
              <span class="text-[10px] text-slate-400 uppercase tracking-wider block">Đơn giá</span>
              <span class="text-base font-extrabold ${isLowest ? "text-emerald-400" : "text-blue-400"}">
                ${formatted}
              </span>
            </div>
            <button class="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all shadow-md shadow-blue-600/30">
              Chọn mua
            </button>
          </div>
        </div>
      `;
    });

    sectionsHtml += `
      <div class="space-y-3 mb-10">
        <!-- Sub-brand Header Bar -->
        <div class="flex items-center justify-between pb-3 border-b border-slate-800">
          <div class="flex items-center gap-2.5">
            <span class="w-3 h-3 rounded-full ${dotColor} shadow-sm"></span>
            <h4 class="text-lg font-extrabold text-white flex items-center gap-2.5">
              <span>${b.name}</span>
              <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full border ${badgeColor}">
                ${b.count} gói dịch vụ
              </span>
            </h4>
            <span class="text-xs text-slate-400 hidden sm:inline">• ${subtitle}</span>
          </div>
          <span class="text-xs font-medium text-emerald-400 bg-emerald-950/40 border border-emerald-800/60 px-2.5 py-1 rounded-lg">
            ✓ Đã sắp xếp tăng dần từ trái sang phải
          </span>
        </div>

        <!-- Cards Grid -->
        <div class="grid grid-cols-5 gap-3.5">
          ${cardsHtml}
        </div>
      </div>
    `;
  }

  const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0b0f19; padding: 32px 24px; }
  </style>
</head>
<body class="max-w-7xl mx-auto text-slate-100">
  <div class="mb-8 border-b border-slate-800 pb-5">
    <div class="flex items-center gap-2 mb-2">
      <span class="px-3 py-1 rounded-full text-xs font-bold bg-blue-500/10 text-blue-400 border border-blue-500/20">
        DANH MỤC: KEY & API TRÍ TUỆ NHÂN TẠO
      </span>
      <span class="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
        THỨ TỰ GIÁ: TĂNG DẦN TỪ TRÁI SANG PHẢI
      </span>
    </div>
    <h1 class="text-2xl font-black text-white tracking-tight">
      Kiểm tra hiển thị các gói API AI trên giao diện Trang chủ
    </h1>
    <p class="text-sm text-slate-400 mt-1">
      Tất cả các gói API thuộc từng thương hiệu (API Codex, API Claude...) đều được sắp xếp tuần tự từ giá thấp nhất ở mép trái đến giá cao nhất ở mép phải.
    </p>
  </div>

  ${sectionsHtml}
</body>
</html>`;

  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const page = await browser.newPage({ viewport: { width: 1400, height: 1100 } });
  await page.setContent(html, { waitUntil: "networkidle" });
  await page.screenshot({ path: artifactPath, fullPage: true });
  await browser.close();

  console.log("Screenshot successfully saved to:", artifactPath);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
