import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import {
  ChevronRight,
  ShieldCheck,
  Clock,
  Send,
} from "lucide-react";
import { getProductBySlug } from "@/services/catalog.service";
import ProductPurchaseBox from "@/components/ProductPurchaseBox";
import ProductDetailTabs from "@/components/ProductDetailTabs";
import { getProductTypeInfo, getSmmUnitLabel, isCodexCreditTopupProduct, isSmmServiceTitleOrSlug } from "@/lib/product-types";
import { resolveProductInstruction } from "@/lib/product-guides";
import { resolveProductThumbnail } from "@/lib/catalog-grouping";
import { isSlotEmailInviteProduct } from "@/lib/slot-invite";

interface ProductPageProps {
  params: {
    slug: string;
  };
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await Promise.resolve(params);
  const product = await getProductBySlug(slug);
  if (!product) {
    return {
      title: "Không tìm thấy sản phẩm — Kho DEE",
    };
  }

  const priceLabel = `${Math.round(product.price || 0).toLocaleString("vi-VN")}đ`;
  const summary = product.description.replace(/\s+/g, " ").trim().slice(0, 155);
  return {
    title: `${product.title} (${priceLabel}) — Kho DEE`,
    description: summary,
    openGraph: {
      title: `${product.title} — ${priceLabel} | Kho DEE`,
      description: summary,
      type: "website",
      siteName: "Kho DEE (DaiTruong Store)",
    },
  };
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { slug } = await Promise.resolve(params);
  const product = await getProductBySlug(slug);

  if (!product) {
    notFound();
  }

  const guide = resolveProductInstruction({
    slug: product.slug,
    title: product.title,
    type: product.type,
  });

  const typeInfo = getProductTypeInfo(product.type, {
    categorySlug: product.category?.slug,
    title: product.title,
  });
  const TypeIcon = typeInfo.icon;

  const resolvedThumbnail = resolveProductThumbnail(
    product.title,
    product.slug,
    product.thumbnailUrl,
    product.category?.slug
  );

  const discountPercent =
    product.originalPrice && product.originalPrice > product.price
      ? Math.round(
          ((product.originalPrice - product.price) / product.originalPrice) * 100
        )
      : 0;

  const isSMM = isSmmServiceTitleOrSlug({
    categorySlug: product.category?.slug,
    title: product.title,
    slug: product.slug,
  });

  const titleLower = product.title.toLowerCase();
  const slugLower = product.slug.toLowerCase();

  const isChatGPT =
    slugLower.includes("chatgpt") ||
    titleLower.includes("chatgpt") ||
    titleLower.includes("openai") ||
    titleLower.includes("gpt-4");

  const isChatGPTFree = slugLower.includes("free-verify-phone") || titleLower.includes("free verify phone");
  const isChatGPTBusiness = slugLower.includes("business") || titleLower.includes("business");
  const isChatGPTPlusBHF =
    isChatGPT &&
    (slugLower.includes("bhf") || titleLower.includes("bhf") || titleLower.includes("bảo hành full")) &&
    !isChatGPTBusiness;
  const isChatGPTPlusKBH =
    isChatGPT &&
    (slugLower.includes("kbh") || titleLower.includes("kbh")) &&
    !isChatGPTBusiness &&
    !isChatGPTPlusBHF;
  const isChatGPTPlus24H =
    isChatGPT && !isChatGPTFree && !isChatGPTBusiness && !isChatGPTPlusBHF && !isChatGPTPlusKBH;

  const isCapCut = slugLower.includes("capcut") || titleLower.includes("capcut");
  const isCapCut7D = isCapCut && (slugLower.includes("7-ngay") || titleLower.includes("7 ngày"));
  const isCapCut6M = isCapCut && (slugLower.includes("6-thang") || titleLower.includes("6 tháng"));
  const isCapCut30D = isCapCut && !isCapCut7D && !isCapCut6M;

  const isCodex = isCodexCreditTopupProduct({
    slug: product.slug,
    title: product.title,
    type: product.type,
    category: product.category,
  });

  const isClaude =
    slugLower.includes("claude") ||
    titleLower.includes("claude");

  const isApiKeyProduct =
    isClaude ||
    isCodex ||
    slugLower.includes("api") ||
    titleLower.includes("api") ||
    product.category?.slug === "ai-api";

  const isDeepSeek = slugLower.includes("deepseek") || titleLower.includes("deepseek");
  const isGrokApi = isApiKeyProduct && (slugLower.includes("grok") || titleLower.includes("grok"));
  const isElevenLabs = slugLower.includes("elevenlabs") || titleLower.includes("elevenlabs");
  const isMiniMax = slugLower.includes("minimax") || titleLower.includes("minimax");
  const isHiggsfield = slugLower.includes("higgsfield") || titleLower.includes("higgsfield");
  const isZoom = slugLower.includes("zoom") || titleLower.includes("zoom");
  const isILovePDF = slugLower.includes("ilovepdf") || titleLower.includes("ilovepdf");
  const isGrammarly = slugLower.includes("grammarly") || titleLower.includes("grammarly");

  const isSuno = slugLower.includes("suno") || titleLower.includes("suno");
  const isHMA = slugLower.includes("hma") || titleLower.includes("hma");
  const isYoutube = !isSMM && (slugLower.includes("youtube") || titleLower.includes("youtube"));
  const isGeminiSlot = slugLower.includes("gemini") && slugLower.includes("slot");
  const isGeminiFamily =
    slugLower.includes("gemini") &&
    (slugLower.includes("chu-family") || slugLower.includes("family")) &&
    !isGeminiSlot;
  const isGeminiUpPro5TB = slugLower.includes("up-gemini-pro-5tb") || titleLower.includes("up pro 5tb");
  const isGeminiKBH = !isGeminiUpPro5TB && slugLower.includes("gemini") && (slugLower.includes("kbh") || titleLower.includes("kbh") || titleLower.includes("2 năm") || slugLower.includes("2-nam"));
  const isMeitu = slugLower.includes("meitu") || titleLower.includes("meitu");
  const isMeitu1Nam =
    isMeitu &&
    (slugLower.includes("1-nam") ||
      slugLower.includes("12-thang") ||
      titleLower.includes("1 năm") ||
      titleLower.includes("3 thiết bị"));
  const isMeitu30D =
    isMeitu &&
    !isMeitu1Nam &&
    (slugLower.includes("1-thang") ||
      slugLower.includes("30-ngay") ||
      titleLower.includes("1 tháng") ||
      titleLower.includes("30 ngày"));
  const isWink = slugLower.includes("wink") || titleLower.includes("wink");
  const isWink30D =
    isWink &&
    (slugLower.includes("30-ngay") ||
      slugLower.includes("1-thang") ||
      titleLower.includes("30 ngày") ||
      titleLower.includes("1 tháng"));
  const isSlotInvite = isSlotEmailInviteProduct({
    slug: product.slug,
    title: product.title,
  });
  const isOffice2Nam = slugLower.includes("office-365-2-nam");
  const isOfficeVinhVien = slugLower.includes("office-365-vinh-vien");
  const isWindowsKey =
    slugLower.includes("key-windows") || slugLower.includes("windows-10-11-pro");

  const deliveryFormat = isSMM
    ? "Tự động chạy theo link"
    : isYoutube
    ? "Gửi thư mời vào Gmail chính chủ"
    : isSlotInvite
    ? isGeminiSlot
      ? "Nhập Gmail chính chủ • Mời vào Family 5TB"
      : "Gửi lời mời Add Slot vào Email chính chủ"
    : isGeminiUpPro5TB
    ? "Nâng trực tiếp trên Gmail của bạn"
    : isCodex
    ? "Cấp Key mới hoặc nạp Key cũ 24/7"
    : isDeepSeek
    ? "Cấp Code nạp CDK tại vibi.top 24/7"
    : isGrokApi
    ? "Cấp sẵn API Key vibi.top (Dùng ngay 24/7)"
    : isElevenLabs && slugLower.includes("100k")
    ? "Cấp mã Redeem GenVoice.pro (Miễn phí MiniMax/CapCut)"
    : isElevenLabs
    ? "Cấp mã Code nạp Credit tại vibi.pro 24/7"
    : isMiniMax
    ? "Cấp mã Redeem GenVoice.pro (Kèm ElevenLabs & CapCut)"
    : isHiggsfield
    ? "Cấp sẵn tài khoản (TK | MK | Link OTP)"
    : isZoom
    ? "Cấp sẵn tài khoản Zoom Pro (Email | Pass | Webmail OTP)"
    : isILovePDF
    ? "Cấp sẵn tài khoản iLovePDF Premium 1 Năm"
    : isGrammarly
    ? "Cấp sẵn tài khoản Grammarly AI Pro"
    : isChatGPTFree
    ? "Cấp sẵn Email | Pass (Đã xác minh SĐT)"
    : isChatGPTBusiness
    ? "Cấp sẵn tài khoản Workspace Business"
    : slugLower.includes("100-slots")
    ? "Cấp tài khoản Chủ Team (100 Slots)"
    : isOffice2Nam || isOfficeVinhVien
    ? "Cấp sẵn tài khoản (Dùng 5 thiết bị)"
    : slugLower.includes("netflix")
    ? "Cấp sẵn Tài khoản & Hồ sơ Slot riêng"
    : isChatGPTPlusKBH
    ? "Cấp sẵn tài khoản riêng (Email | Pass | 2FA)"
    : isChatGPT
    ? "Cấp sẵn tài khoản riêng (Email | Pass)"
    : isMeitu1Nam
    ? "Cấp sẵn tài khoản (Dùng tối đa 3 thiết bị)"
    : isCapCut6M
    ? "Cấp sẵn tài khoản (Dùng 1 ĐT + 1 PC)"
    : isCapCut || isWink || isMeitu
    ? "Cấp sẵn tài khoản (Dùng 1 thiết bị)"
    : isGeminiSlot || slugLower.includes("gemini-ai-plus-400gb")
    ? "Cấp link nâng Gmail chính chủ 24/7"
    : slugLower.includes("duolingo") || slugLower.includes("adobe-express")
    ? "Cấp link nâng tài khoản chính chủ 24/7"
    : isGeminiFamily
    ? "Cấp sẵn tài khoản Chủ Family 5TB"
    : titleLower.includes("locket")
    ? "Cấp link hồ sơ DNS iOS theo Username (24/7)"
    : product.type === "LICENSE_KEY"
    ? "Nhận mã Key ngay sau thanh toán"
    : product.type === "ACCOUNT"
    ? "Nhận tài khoản ngay sau thanh toán"
    : "Giao tự động 24/7";

  const durationLabel = isSMM
    ? slugLower.includes("sieu-toc-len-lien")
      ? "Lên liền ~1–2 phút"
      : slugLower.includes("nhanh-on-dinh")
      ? "Hoàn thành ~2–4 phút"
      : slugLower.includes("tay-hiem-tut")
      ? "Tốc độ ~5.000 follow/ngày"
      : "Theo số lượng đặt mua"
    : slugLower.includes("6-thang") || titleLower.includes("6 tháng")
    ? "Hạn 180 ngày (6 tháng)"
    : slugLower.includes("3-thang") || slugLower.includes("90-ngay") || titleLower.includes("3 tháng") || titleLower.includes("90 ngày")
    ? "Hạn 90 ngày (3 tháng)"
    : isYoutube
    ? "Hạn 30 ngày (1 tháng)"
    : isGeminiUpPro5TB
    ? "Hạn 12 tháng (5TB)"
    : isCodex
    ? "Không giới hạn thời hạn (Trừ theo Credit)"
    : isClaude
    ? "Tính theo hạn mức Credit đã chọn"
    : isDeepSeek || isGrokApi
    ? "Hạn 30 ngày (1 tháng)"
    : isElevenLabs && slugLower.includes("100k")
    ? "Không giới hạn thời hạn (Trừ theo Credit)"
    : isElevenLabs
    ? "Credit không hết hạn (Vĩnh viễn)"
    : isMiniMax
    ? "Không giới hạn thời hạn (Trừ theo Credit)"
    : isChatGPTFree || slugLower.includes("muse-ai") || isOfficeVinhVien || isWindowsKey
    ? "Sử dụng vĩnh viễn"
    : slugLower.includes("28-ngay") || titleLower.includes("28 ngày")
    ? "Hạn 28 ngày"
    : slugLower.includes("grok")
    ? "Hạn 14 – 24 ngày"
    : isHiggsfield || isGrammarly || isChatGPTBusiness || isChatGPTPlusBHF || isChatGPTPlus24H
    ? "Hạn 30 ngày (1 tháng)"
    : isChatGPTPlusKBH
    ? "Chu kỳ tối đa 30 ngày (Gói KBH)"
    : isILovePDF
    ? "Hạn 12 tháng (1 năm)"
    : isCapCut7D
    ? "Hạn 7 ngày"
    : isCapCut30D
    ? "Hạn 30 ngày"
    : isGeminiFamily
    ? "Hạn 90 ngày (3 tháng)"
    : isGeminiSlot
    ? "Hạn 12 tháng (1 năm)"
    : isGeminiKBH || titleLower.includes("2 năm") || slugLower.includes("2-nam")
    ? "Hạn 24 tháng (2 năm)"
    : isSuno
    ? "Hạn 30 ngày (2.500 Credits)"
    : titleLower.includes("18 tháng")
    ? "Hạn 18 tháng"
    : titleLower.includes("12 tháng") || titleLower.includes("1 năm")
    ? "Hạn 12 tháng (1 năm)"
    : titleLower.includes("30 ngày") || titleLower.includes("1 tháng")
    ? "Hạn 30 ngày"
    : titleLower.includes("7 ngày")
    ? "Hạn 7 ngày"
    : titleLower.includes("3 ngày") || (titleLower.includes("locket") && titleLower.includes("trial"))
    ? "Hạn 3 ngày"
    : titleLower.includes("vĩnh viễn")
    ? "Sử dụng vĩnh viễn"
    : "Theo thời hạn gói";

  const isExplicitBHF365D =
    isMeitu1Nam || slugLower.includes("canva-pro-12-thang");

  const isExplicitBHF180D =
    slugLower.includes("youtube-premium-6-thang") || isCapCut6M;

  const isExplicitBHF90D =
    slugLower.includes("youtube-premium-3-thang") ||
    slugLower.includes("wink-vip-90-ngay") ||
    ((slugLower.includes("3-thang") || titleLower.includes("3 tháng")) &&
      (slugLower.includes("bhf") || titleLower.includes("bhf")));

  const isExplicitBHF30D =
    isChatGPTBusiness ||
    isChatGPTPlusBHF ||
    isCapCut30D ||
    isMeitu30D ||
    isWink30D ||
    isGrammarly ||
    isDeepSeek ||
    isGrokApi ||
    slugLower.includes("youtube-premium-1-thang") ||
    slugLower.includes("canva-pro-admin-100-slots") ||
    slugLower.includes("netflix") ||
    isHMA ||
    slugLower.includes("quizlet") ||
    slugLower.includes("xingtu") ||
    slugLower.includes("adobe-full-apps") ||
    slugLower.includes("adobe-all-apps-slot-1-thang");

  const isExplicitBHF28D = isZoom || slugLower.includes("28-ngay");

  const isExplicitBHF7D =
    !isExplicitBHF365D &&
    !isExplicitBHF180D &&
    !isExplicitBHF90D &&
    !isExplicitBHF30D &&
    !isExplicitBHF28D &&
    (isCapCut7D ||
      isMeitu ||
      isWink ||
      slugLower.includes("photoroom"));

  const isActivation24H =
    !isExplicitBHF30D &&
    !isExplicitBHF28D &&
    !isExplicitBHF365D &&
    !isOffice2Nam &&
    !isOfficeVinhVien &&
    !isWindowsKey &&
    (slugLower.includes("duolingo") ||
      slugLower.includes("nordvpn") ||
      slugLower.includes("adobe-express") ||
      slugLower.includes("office-365") ||
      slugLower.includes("figma") ||
      slugLower.includes("canva") ||
      slugLower.includes("gemini-ai-plus-400gb") ||
      isILovePDF ||
      slugLower.includes("grok"));

  const warrantyLabel = isSMM
    ? slugLower.includes("tay-hiem-tut")
      ? "Không bảo hành (Nguồn Tây hiếm tụt)"
      : titleLower.includes("không bảo hành") ||
        titleLower.includes("không bh") ||
        titleLower.includes("kbh") ||
        slugLower.includes("sieu-toc-len-lien") ||
        slugLower.includes("nhanh-on-dinh")
      ? titleLower.includes("bù dư") || slugLower.includes("sieu-toc-len-lien")
        ? "Không bảo hành (Chạy bù dư ~20–35%)"
        : "Không bảo hành (Giữ ổn định ~98%)"
      : titleLower.includes("bảo hành 30 ngày") || titleLower.includes("bh 30 ngày")
      ? "Bảo hành bù tụt 30 ngày"
      : titleLower.includes("bảo hành")
      ? "Bảo hành tự động theo server"
      : "Bảo hành theo server"
    : isGeminiUpPro5TB
    ? "Bảo hành kích hoạt đủ 5TB (Gói KBH)"
    : isDeepSeek || isGrokApi
    ? "Bảo hành Full 30 ngày (BHF)"
    : isElevenLabs || isMiniMax
    ? "Bảo hành kích hoạt đủ Credit & lỗi hệ thống"
    : isHiggsfield
    ? "Bảo hành đăng nhập & Genjutsu 24H"
    : isExplicitBHF28D
    ? "Bảo hành Full 28 ngày (BHF)"
    : titleLower.includes("bh 7d") || titleLower.includes("bh 7 ngày")
    ? "Bảo hành 7 ngày"
    : titleLower.includes("bh 25d") || titleLower.includes("bh 25 ngày")
    ? "Bảo hành 25 ngày (1 thiết bị)"
    : isApiKeyProduct
    ? "Bảo hành chuẩn số dư Credit"
    : isChatGPTPlusKBH
    ? "Bao đăng nhập 1–2H (Gói KBH)"
    : isChatGPTFree || isChatGPTPlus24H
    ? "Bảo hành đăng nhập 24H"
    : slugLower.includes("muse-ai")
    ? "Bảo hành đăng nhập & đủ Token (KBH)"
    : isGeminiKBH
    ? "Bảo hành đăng nhập 2H (Gói KBH)"
    : titleLower.includes("bh 3 tháng") || titleLower.includes("bảo hành 3 tháng")
    ? "Bảo hành 3 tháng"
    : titleLower.includes("locket")
    ? "Chỉ hỗ trợ iOS • Không bật VPN • Gói KBH"
    : titleLower.includes("bh 1 tuần") || titleLower.includes("bảo hành 1 tuần")
    ? "Bảo hành 7 ngày (1 tuần)"
    : isSuno
    ? "Bảo hành đăng nhập & Credit 24H"
    : isOffice2Nam || isOfficeVinhVien
    ? "Bảo hành Full 2 năm (1 đổi 1)"
    : isWindowsKey
    ? "Bảo hành kích hoạt 7 ngày"
    : isExplicitBHF365D
    ? "Bảo hành Full 12 tháng (BHF)"
    : isExplicitBHF180D
    ? "Bảo hành Full 6 tháng (BHF)"
    : isExplicitBHF90D
    ? "Bảo hành Full 90 ngày (BHF)"
    : isExplicitBHF30D
    ? "Bảo hành Full 30 ngày (BHF)"
    : isExplicitBHF7D
    ? "Bảo hành Full 7 ngày (BHF)"
    : isActivation24H
    ? "Bảo hành kích hoạt / đăng nhập 24H"
    : "Bảo hành theo quy định gói";

  const unitLabel = getSmmUnitLabel(product.title);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:py-8 sm:px-6 lg:px-8 pb-28 lg:pb-16">
      {/* Breadcrumbs */}
      <nav className="mb-6 flex items-center gap-1.5 sm:gap-2 text-xs font-mono text-muted-foreground">
        <Link href="/" className="hover:text-foreground transition-colors">
          Trang chủ
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60" />
        <Link
          href={`/?category=${product.category.slug}#catalog`}
          className="hover:text-foreground transition-colors"
        >
          {product.category.name}
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60" />
        <span className="truncate max-w-[200px] sm:max-w-md text-foreground font-semibold">
          {product.title}
        </span>
      </nav>

      {/* Main Grid: 2 Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
        {/* Left column: Overview, Media, Details, and Contextual Tabs */}
        <div className="lg:col-span-7 flex flex-col gap-6 sm:gap-8">
          {/* Header Info */}
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary px-2.5 py-1 text-xs font-mono font-medium text-foreground">
                <TypeIcon className="h-3.5 w-3.5 text-muted-foreground" />
                {typeInfo.label}
              </span>

              <span className="inline-flex items-center rounded-md border border-border bg-background px-2.5 py-1 text-xs font-mono text-muted-foreground">
                {product.category.name}
              </span>

              {discountPercent > 0 && (
                <span className="rounded-md bg-foreground px-2.5 py-1 text-xs font-mono font-bold text-background">
                  Tiết kiệm {discountPercent}%
                </span>
              )}
            </div>

            <h1 className="font-display text-2xl sm:text-3xl lg:text-[34px] font-extrabold tracking-tight text-foreground leading-[1.15]">
              {product.title}
            </h1>

            {/* Compact 3-Column Monochrome Spec Strip */}
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border rounded-xl border border-border bg-card text-xs">
              <div className="flex items-center gap-2 px-3.5 py-2.5 text-foreground">
                <Send className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span className="font-medium leading-snug">{deliveryFormat}</span>
              </div>
              <div className="flex items-center gap-2 px-3.5 py-2.5 text-foreground">
                <Clock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span className="font-medium leading-snug">{durationLabel}</span>
              </div>
              <div className="flex items-center gap-2 px-3.5 py-2.5 text-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span className="font-medium leading-snug">{warrantyLabel}</span>
              </div>
            </div>
          </div>

          {/* Product Media Stage Card (Clean Gallery Frame, Zero Colored Blur) */}
          <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-2xl border border-border bg-card p-5 sm:p-7 surface-specular atelier-dots">
            <img
              src={resolvedThumbnail}
              alt={product.title}
              className="relative z-10 h-full w-full object-contain rounded-xl transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.02]"
            />
          </div>

          {/* Contextual Product Tabs */}
          <ProductDetailTabs
            product={product}
            guide={guide}
            isCodex={isCodex}
            isClaude={isClaude}
            isApiKeyProduct={isApiKeyProduct}
            isChatGPT={isChatGPT}
            isChatGPTBHF={isChatGPTPlusBHF}
          />
        </div>

        {/* Right column: Sticky Purchase Configuration Box */}
        <div className="lg:col-span-5">
          <div id="purchase-config-box" className="sticky top-20">
            <ProductPurchaseBox
              productId={product.id}
              price={product.price}
              originalPrice={product.originalPrice}
              stockCount={product.stockCount}
              productTitle={product.title}
              slug={product.slug}
              thumbnailUrl={product.thumbnailUrl}
              fulfillmentType={product.type}
              categorySlug={product.category.slug}
              requiresLink={isSMM}
              isCustomQuantity={isSMM}
              minQuantity={product.minQuantity || (isSMM ? 50 : 1)}
              maxQuantity={product.maxQuantity || null}
              unitLabel={unitLabel}
              warrantyLabel={warrantyLabel}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
