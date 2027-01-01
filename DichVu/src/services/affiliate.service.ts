import {
  prisma,
  OrderStatus,
  UpstreamStatus,
  WalletTransactionType,
  WithdrawalStatus,
  AffiliateTier,
} from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

export interface RegisterAffiliateInput {
  userId: string;
  customCode?: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountName?: string;
}

export interface RequestWithdrawalInput {
  userId: string;
  amount: number;
  bankName: string;
  accountNumber: string;
  accountName: string;
}

const MIN_WITHDRAWAL_VND = 50000;

function generateWithdrawalCode(): string {
  const digits = Math.floor(100000 + Math.random() * 900000);
  return `WTH${digits}`;
}

export function normalizeAffiliateCode(code: string): string {
  let clean = code.trim().toUpperCase().replace(/[^A-Z0-9_]/g, "");
  if (!clean.startsWith("CTV_")) {
    clean = `CTV_${clean}`;
  }
  return clean;
}

export async function registerAffiliate(input: RegisterAffiliateInput) {
  const user = await prisma.user.findUnique({
    where: { id: input.userId },
  });

  if (!user) {
    throw new Error("Không tìm thấy người dùng");
  }

  if (user.isAffiliate && user.affiliateCode) {
    return {
      success: true,
      affiliateCode: user.affiliateCode,
      message: "Tài khoản đã là CTV",
    };
  }

  const baseCode = input.customCode
    ? normalizeAffiliateCode(input.customCode)
    : normalizeAffiliateCode(user.username || user.email?.split("@")[0] || "SELLER");

  let finalCode = baseCode;
  let counter = 1;

  while (true) {
    const existingUser = await prisma.user.findUnique({
      where: { affiliateCode: finalCode },
      select: { id: true },
    });
    const existingCoupon = await prisma.coupon.findUnique({
      where: { code: finalCode },
      select: { id: true },
    });

    if (!existingUser && !existingCoupon) break;
    finalCode = `${baseCode}_${counter}`;
    counter++;
  }

  const result = await prisma.$transaction(async (tx) => {
    const coupon = await tx.coupon.create({
      data: {
        code: finalCode,
        type: "PERCENT",
        value: 5,
        minOrderValue: 0,
        maxDiscount: 100000,
        isActive: true,
        affiliateUserId: user.id,
        affiliateRate: 10.0,
      },
    });

    const updatedUser = await tx.user.update({
      where: { id: user.id },
      data: {
        isAffiliate: true,
        affiliateCode: finalCode,
        affiliateTier: AffiliateTier.NEWBIE,
        bankName: input.bankName || user.bankName,
        bankAccountNumber: input.bankAccountNumber || user.bankAccountNumber,
        bankAccountName: input.bankAccountName
          ? input.bankAccountName.toUpperCase()
          : user.bankAccountName,
      },
    });

    return { user: updatedUser, coupon };
  });

  return {
    success: true,
    affiliateCode: result.user.affiliateCode!,
    couponCode: result.coupon.code,
    message: "Đăng ký CTV thành công!",
  };
}

export function getProductCommissionRate(
  categoryName?: string | null,
  defaultRate: number = 10.0,
  productSlug?: string | null
): number {
  const slug = (productSlug || "").toLowerCase();

  if (
    slug.startsWith("tang-") ||
    slug.includes("tang-tim") ||
    slug.includes("tang-like") ||
    slug.includes("tang-follow") ||
    slug.includes("tang-view") ||
    slug.includes("tang-yeu-thich") ||
    slug.includes("tang-chia-se") ||
    slug.includes("tang-member")
  ) {
    return 20.0;
  }

  if (slug.includes("youtube")) {
    return 8.0;
  }
  if (
    slug.includes("adobe-full-apps") ||
    slug.includes("meitu-vip-1-nam") ||
    slug.includes("elevenlabs-redeem-1m-credit")
  ) {
    return 6.0;
  }
  if (
    slug.includes("chatgpt") ||
    slug.includes("suno") ||
    slug.includes("xingtu") ||
    slug.includes("figma") ||
    slug.includes("grok") ||
    slug.includes("netflix") ||
    slug.includes("youtube-premium-3-thang") ||
    slug.includes("youtube-premium-6-thang") ||
    slug.includes("wink-vip-90-ngay") ||
    slug.includes("wink-vip-plus-30-ngay") ||
    slug.includes("capcut-pro-30-ngay") ||
    slug.includes("capcut-pro-6-thang") ||
    slug.includes("canva-pro-12-thang") ||
    slug.includes("adobe-all-apps") ||
    slug.includes("key-windows") ||
    slug.includes("office-365-2-nam") ||
    slug.includes("office-365-vinh-vien") ||
    slug.includes("nordvpn") ||
    slug.includes("meitu-vip-1-thang") ||
    slug.includes("meitu-vip-plus-1-thang") ||
    slug.includes("meitu-vip-30-ngay") ||
    slug.includes("spotify-premium-3-thang-bhf") ||
    slug.includes("spotify-premium-1-thang") ||
    slug.includes("coursera") ||
    slug.includes("linkedin") ||
    slug.includes("autodesk") ||
    slug.includes("elevenlabs") ||
    slug.includes("minimax") ||
    slug.includes("higgsfield") ||
    slug.includes("zoom") ||
    slug.includes("grammarly") ||
    slug.includes("deepseek") ||
    slug.includes("icloud") ||
    slug.includes("discord") ||
    slug.includes("notion") ||
    slug.includes("surfshark") ||
    slug.includes("expressvpn") ||
    slug.includes("veo-3") ||
    slug.includes("office-2016")
  ) {
    return 8.0;
  }
  if (
    slug.includes("muse-ai") ||
    slug.includes("canva-pro") ||
    slug.includes("locket")
  ) {
    return 10.0;
  }
  if (slug === "up-gemini-pro-5tb-12-thang-chinh-chu-kbh") {
    return 0.0;
  }
  if (slug.includes("gemini")) {
    return 10.0;
  }

  if (categoryName) {
    const lower = categoryName.toLowerCase();
    if (
      lower.includes("api") ||
      lower.includes("key ai") ||
      lower.includes("claude") ||
      lower.includes("codex")
    ) {
      return 8.0;
    }
    if (
      lower.includes("mxh") ||
      lower.includes("buff") ||
      lower.includes("tiktok") ||
      lower.includes("facebook")
    ) {
      return 20.0;
    }
  }

  return defaultRate;
}

/**
 * Atomically processes affiliate commission when an order is PAID and fulfilled.
 */
export async function processAffiliateCommission(
  orderId: string,
  externalTx?: Prisma.TransactionClient
) {
  const execute = async (db: Prisma.TransactionClient) => {
    const order = await db.order.findUnique({
      where: { id: orderId },
      include: {
        coupon: true,
        orderItems: {
          include: {
            product: {
              include: { category: true },
            },
          },
        },
      },
    });

    if (!order || !order.coupon || !order.coupon.affiliateUserId) {
      return { processed: false, reason: "No affiliate coupon attached" };
    }

    if (order.isCommissionPaid) {
      return { processed: false, reason: "Commission already paid" };
    }

    // Never pay commission on unpaid, failed, or refunded orders
    if (order.status !== OrderStatus.PAID) {
      return { processed: false, reason: `Order status is ${order.status}` };
    }
    if (
      order.upstreamStatus === UpstreamStatus.FAILED ||
      order.upstreamStatus === UpstreamStatus.REFUNDED
    ) {
      return { processed: false, reason: `Order upstreamStatus is ${order.upstreamStatus}` };
    }

    const affiliateUserId = order.coupon.affiliateUserId;

    // Self-referral guard
    if (order.userId && order.userId === affiliateUserId) {
      await db.order.updateMany({
        where: { id: order.id, isCommissionPaid: false },
        data: {
          affiliateUserId,
          affiliateCommission: 0,
          isCommissionPaid: true,
        },
      });
      return { processed: false, reason: "Self-referral rejected" };
    }

    const defaultRate = order.coupon.affiliateRate ?? 10.0;
    let totalCommission = 0;

    if (order.orderItems && order.orderItems.length > 0) {
      for (const item of order.orderItems) {
        const rate = getProductCommissionRate(
          item.product?.category?.name,
          defaultRate,
          item.product?.slug
        );
        const itemGross = item.price * item.quantity;
        const itemNet =
          order.subtotalAmount > 0
            ? Math.round(itemGross * (order.totalAmount / order.subtotalAmount))
            : itemGross;
        const itemComm = Math.round((itemNet * rate) / 100);
        totalCommission += itemComm;
      }
    } else {
      totalCommission = Math.round((order.totalAmount * defaultRate) / 100);
    }

    if (order.coupon.affiliateFixed) {
      totalCommission += order.coupon.affiliateFixed;
    }

    totalCommission = Math.max(0, totalCommission);

    // Atomic claim FIRST inside transaction prevents double-payout race
    const claimed = await db.order.updateMany({
      where: {
        id: order.id,
        status: OrderStatus.PAID,
        isCommissionPaid: false,
      },
      data: {
        affiliateUserId,
        affiliateCommission: totalCommission,
        isCommissionPaid: true,
      },
    });

    if (claimed.count !== 1) {
      return { processed: false, reason: "Commission already paid" };
    }

    if (totalCommission <= 0) {
      return { processed: true, commission: 0 };
    }

    const ctv = await db.user.update({
      where: { id: affiliateUserId },
      data: {
        balance: { increment: totalCommission },
        totalCommission: { increment: totalCommission },
        totalAffOrders: { increment: 1 },
      },
    });

    let newTier = ctv.affiliateTier;
    if (ctv.totalAffOrders >= 50 && ctv.affiliateTier !== AffiliateTier.MASTER) {
      newTier = AffiliateTier.MASTER;
    } else if (ctv.totalAffOrders >= 10 && ctv.affiliateTier === AffiliateTier.NEWBIE) {
      newTier = AffiliateTier.PRO;
    }

    if (newTier !== ctv.affiliateTier) {
      await db.user.update({
        where: { id: affiliateUserId },
        data: { affiliateTier: newTier },
      });
    }

    await db.walletTransaction.create({
      data: {
        userId: affiliateUserId,
        type: WalletTransactionType.AFFILIATE_COMMISSION,
        amount: totalCommission,
        balanceBefore: ctv.balance - totalCommission,
        balanceAfter: ctv.balance,
        referenceId: order.orderCode,
        description: `Hoa hồng CTV từ đơn #${order.orderCode} (Mã: ${order.coupon.code})`,
      },
    });

    return {
      processed: true,
      commission: totalCommission,
      affiliateUserId,
      orderCode: order.orderCode,
    };
  };

  if (externalTx) {
    return execute(externalTx);
  }
  return prisma.$transaction(execute);
}

/**
 * Creates a withdrawal request for a registered CTV.
 * Deducts wallet balance immediately with atomic guard.
 */
export async function requestWithdrawal(input: RequestWithdrawalInput) {
  if (
    typeof input.amount !== "number" ||
    !Number.isSafeInteger(input.amount) ||
    input.amount < MIN_WITHDRAWAL_VND
  ) {
    throw new Error(
      `Số tiền rút tối thiểu là ${MIN_WITHDRAWAL_VND.toLocaleString("vi-VN")}đ và phải là số nguyên hợp lệ`
    );
  }

  const cleanBankName = String(input.bankName || "").trim().toUpperCase();
  const cleanAccountNumber = String(input.accountNumber || "").trim();
  const cleanAccountName = String(input.accountName || "").trim().toUpperCase();

  if (!/^[A-Z0-9_-]{2,20}$/.test(cleanBankName)) {
    throw new Error("Mã ngân hàng không hợp lệ (ví dụ: MB, VCB, TCB, TPB).");
  }
  if (!/^[0-9]{6,20}$/.test(cleanAccountNumber)) {
    throw new Error("Số tài khoản ngân hàng chỉ được chứa 6-20 chữ số.");
  }
  if (cleanAccountName.length < 2 || cleanAccountName.length > 100) {
    throw new Error("Tên chủ tài khoản không hợp lệ.");
  }

  const user = await prisma.user.findUnique({
    where: { id: input.userId },
  });

  if (!user) {
    throw new Error("Không tìm thấy người dùng");
  }

  if (!user.isAffiliate) {
    throw new Error("Chỉ tài khoản Cộng tác viên (CTV) mới có thể tạo yêu cầu rút tiền.");
  }

  if (user.balance < input.amount) {
    throw new Error(
      `Số dư ví không đủ. Hiện có: ${user.balance.toLocaleString("vi-VN")}đ`
    );
  }

  for (let attempt = 0; attempt < 6; attempt++) {
    const withdrawalCode = generateWithdrawalCode();
    try {
      return await prisma.$transaction(async (tx) => {
        const updatedUser = await tx.user.update({
          where: {
            id: user.id,
            balance: { gte: input.amount },
          },
          data: {
            balance: { decrement: input.amount },
            bankName: cleanBankName,
            bankAccountNumber: cleanAccountNumber,
            bankAccountName: cleanAccountName,
          },
        });

        const req = await tx.withdrawalRequest.create({
          data: {
            withdrawalCode,
            userId: user.id,
            amount: input.amount,
            bankName: cleanBankName,
            accountNumber: cleanAccountNumber,
            accountName: cleanAccountName,
            status: WithdrawalStatus.PENDING,
          },
        });

        await tx.walletTransaction.create({
          data: {
            userId: user.id,
            type: WalletTransactionType.WITHDRAWAL,
            amount: -input.amount,
            balanceBefore: updatedUser.balance + input.amount,
            balanceAfter: updatedUser.balance,
            referenceId: withdrawalCode,
            description: `Yêu cầu rút tiền về ${cleanBankName} - ${cleanAccountNumber} (${withdrawalCode})`,
          },
        });

        return req;
      });
    } catch (err: any) {
      if (err?.code === "P2025") {
        throw new Error("Số dư ví không đủ để thực hiện yêu cầu rút tiền.");
      }
      if (err?.code === "P2002" && attempt < 5) {
        continue;
      }
      throw err;
    }
  }

  throw new Error("Không thể khởi tạo mã rút tiền. Vui lòng thử lại.");
}

export async function getAffiliateDashboardData(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      affiliateCoupons: {
        where: { isActive: true },
        take: 5,
      },
      withdrawals: {
        orderBy: { createdAt: "desc" },
        take: 10,
      },
    },
  });

  if (!user) {
    throw new Error("Không tìm thấy người dùng");
  }

  const commissions = await prisma.walletTransaction.findMany({
    where: {
      userId,
      type: WalletTransactionType.AFFILIATE_COMMISSION,
    },
    orderBy: { createdAt: "desc" },
    take: 15,
  });

  return {
    isAffiliate: user.isAffiliate,
    affiliateCode: user.affiliateCode,
    affiliateTier: user.affiliateTier,
    balance: user.balance,
    totalCommission: user.totalCommission,
    totalAffOrders: user.totalAffOrders,
    bankInfo: {
      bankName: user.bankName,
      bankAccountNumber: user.bankAccountNumber,
      bankAccountName: user.bankAccountName,
    },
    activeCoupon: user.affiliateCoupons[0] || null,
    recentCommissions: commissions,
    recentWithdrawals: user.withdrawals,
  };
}
