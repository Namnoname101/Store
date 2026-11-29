import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminSessionToken, ADMIN_COOKIE_NAME } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const adminCookie = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
    const isAuthed = adminCookie ? await verifyAdminSessionToken(adminCookie) : false;

    // Also allow x-cron-secret or internal trigger
    const cronSecret = process.env.CRON_SECRET || "internal_sync_secret_token";
    const headerSecret = req.headers.get("x-cron-secret");
    const isSecretAuthed = headerSecret === cronSecret;

    if (!isAuthed && !isSecretAuthed) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const activeSlugs = [
      "cdx-0055-api-codex-ai-toc-o-nhanh-10-credit",
      "codex-credit-10usd",
      "api-claude-10-max-10-credit",
      "api-claude-30-max-30-credit",
      "api-claude-50-max-50-credit",
      "api-claude-100-max-100-credit",
      "api-claude-1-thang-max-5000-credit",
      "nordvpn-premium-3-thang",
      "gemini-advanced-18-thang",
      "gemini-pro-5tb-1-nam-slot-chinh-chu",
      "tai-khoan-gemini-pro-argon-4-chu-family-3-thang",
      "gemini-pro-argon-4-family-5tb",
      "duolingo-super-12-thang",
      "capcut-pro-7-ngay",
      "capcut-pro-6-thang",
      "wink-vip-plus-7-ngay",
      "wink-vip-plus-30-ngay",
      "wink-vip-90-ngay-bhf",
      "meitu-vip-7-ngay",
      "meitu-vip-1-thang",
      "meitu-vip-1-nam",
      "capcut-pro-30-ngay",
      "canva-pro-1-thang",
      "canva-pro-12-thang-slot",
      "adobe-all-apps-slot-1-thang",
      "office-365-1-nam",
      "office-365-2-nam",
      "office-365-vinh-vien-5-thiet-bi",
      "key-windows-10-11-pro",
      "grok-premium-cursor-ai",
      "tang-follow-facebook-1000",
      "tang-like-facebook-1000",
      "tang-follow-tiktok-1000",
      "tang-tim-tiktok-1000",
      "youtube-premium-1-thang",
      "youtube-premium-3-thang",
      "youtube-premium-6-thang",
      "youtube-premium-1-nam",
      "netflix-premium-4k-1-thang",
      "canva-pro-admin-100-slots-1-thang",
      "xingtu-vip-30-ngay",
      "quizlet-plus-1-thang",
      "photoroom-max-7-ngay",
      "figma-pro-education-2-nam",
      "elevenlabs-redeem-100k-credit",
      "elevenlabs-redeem-131k-credit",
      "elevenlabs-redeem-300k-credit",
      "elevenlabs-redeem-1m-credit",
      "minimax-redeem-100k-credit",
      "higgsfield-genjutsu-1-thang",
      "zoom-pro-28-ngay-bhf",
      "ilovepdf-premium-1-nam",
      "grammarly-ai-pro-1-thang-bhf",
      "api-deepseek-10-1-thang-bhf",
      "api-deepseek-100-1-thang-bhf",
      "api-grok-50-1-thang-bhf",
      "api-grok-100-1-thang-bhf",
    ];

    const allProducts = await prisma.product.findMany({
      include: {
        _count: {
          select: { orderItems: true },
        },
        supplierMapping: true,
      },
    });

    let keptCount = 0;
    let deletedCount = 0;
    let deactivatedCount = 0;

    for (const prod of allProducts) {
      const isStorefrontActive = activeSlugs.includes(prod.slug) || prod.isActive;

      if (isStorefrontActive) {
        keptCount++;
        if (!prod.isActive) {
          await prisma.product.update({
            where: { id: prod.id },
            data: { isActive: true },
          });
        }
      } else {
        if (prod._count.orderItems === 0) {
          if (prod.supplierMapping) {
            await prisma.supplierProductMapping.delete({
              where: { productId: prod.id },
            }).catch(() => {});
          }

          await prisma.productItem.deleteMany({
            where: { productId: prod.id },
          }).catch(() => {});

          await prisma.product.delete({
            where: { id: prod.id },
          }).catch(() => {});

          deletedCount++;
        } else {
          await prisma.product.update({
            where: { id: prod.id },
            data: { isActive: false },
          });
          deactivatedCount++;
        }
      }
    }

    return NextResponse.json({
      success: true,
      keptCount,
      deletedCount,
      deactivatedCount,
      message: `Đã dọn dẹp thành công: Giữ lại ${keptCount} sản phẩm, đã xóa ${deletedCount} sản phẩm không mở bán.`,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Lỗi dọn dẹp sản phẩm" },
      { status: 500 }
    );
  }
}
