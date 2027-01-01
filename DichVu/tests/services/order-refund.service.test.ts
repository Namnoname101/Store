import { describe, it, expect, beforeEach } from "vitest";
import prisma from "@/lib/prisma";
import { refundOrderToWallet } from "@/services/order-refund.service";

describe("refundOrderToWallet", () => {
  beforeEach(async () => {
    await prisma.auditLog.deleteMany({});
    await prisma.withdrawalRequest.deleteMany({});
    await prisma.depositOrder.deleteMany({});
    await prisma.walletTransaction.deleteMany({});
    await prisma.orderItem.deleteMany({});
    await prisma.productItem.deleteMany({});
    await prisma.order.deleteMany({});
    await prisma.product.deleteMany({});
    await prisma.category.deleteMany({});
    await prisma.user.deleteMany({});
  });

  it("refunds a PAID order into the owner wallet once and blocks duplicate refunds", async () => {
    const user = await prisma.user.create({
      data: {
        username: "vietbinh_test",
        balance: 0,
      },
    });

    const cat = await prisma.category.create({
      data: { name: "AI", slug: "ai-test" },
    });

    const product = await prisma.product.create({
      data: {
        title: "Nâng Cấp Gemini Pro & Google One 5TB 12 Tháng Chính Chủ (Gói KBH)",
        slug: "up-gemini-pro-test",
        description: "Test",
        price: 19000,
        type: "ACCOUNT",
        categoryId: cat.id,
      },
    });

    const order = await prisma.order.create({
      data: {
        orderCode: "ORD_TEST_REFUND",
        userId: user.id,
        totalAmount: 19000,
        subtotalAmount: 19000,
        status: "PAID",
        paymentMethod: "VIETQR",
        upstreamStatus: "PENDING_MANUAL",
        expiresAt: new Date(Date.now() + 600000),
        paidAt: new Date(),
        orderItems: {
          create: { productId: product.id, price: 19000, quantity: 1 },
        },
      },
    });

    const res = await refundOrderToWallet({
      orderIdOrCode: order.orderCode,
      reason: "Thiếu mã 2FA thực tế",
    });

    expect(res.success).toBe(true);
    expect(res.refundedAmount).toBe(19000);
    expect(res.balanceBefore).toBe(0);
    expect(res.balanceAfter).toBe(19000);

    const refreshedUser = await prisma.user.findUnique({ where: { id: user.id } });
    expect(refreshedUser?.balance).toBe(19000);

    const refreshedOrder = await prisma.order.findUnique({ where: { id: order.id } });
    expect(refreshedOrder?.upstreamStatus).toBe("REFUNDED");
    expect(refreshedOrder?.refundStatus).toBe("REFUNDED");

    const walletTx = await prisma.walletTransaction.findFirst({
      where: { userId: user.id, referenceId: "ORD_TEST_REFUND" },
    });
    expect(walletTx?.type).toBe("REFUND");
    expect(walletTx?.amount).toBe(19000);

    await expect(
      refundOrderToWallet({ orderIdOrCode: "ORD_TEST_REFUND" })
    ).rejects.toThrow("đã được hoàn tiền");
  });
});
