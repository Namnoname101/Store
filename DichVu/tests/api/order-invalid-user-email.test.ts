import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { NextRequest } from "next/server";
import { prisma, FulfillmentType } from "@/lib/prisma";
import { createUserSessionToken, USER_COOKIE_NAME } from "@/lib/user-auth";
import { POST as registerHandler } from "@/app/api/auth/register/route";
import { POST as createOrderHandler } from "@/app/api/orders/route";

describe("Invalid User Email Fallback & Registration Validation", () => {
  const TEST_CAT_SLUG = "test-invalid-email-cat";
  const TEST_PROD_SLUG = "test-locket-invalid-email-prod";
  const BAD_EMAIL_USER = "member_missing_dotcom_test";
  const BAD_REG_USER = "reg_missing_dotcom_test";

  let categoryId: string;
  let productId: string;
  let userWithBadEmailId: string;

  beforeAll(async () => {
    await prisma.orderItem.deleteMany({
      where: { product: { slug: TEST_PROD_SLUG } },
    });
    await prisma.order.deleteMany({
      where: { user: { username: { in: [BAD_EMAIL_USER, BAD_REG_USER] } } },
    });
    await prisma.user.deleteMany({
      where: { username: { in: [BAD_EMAIL_USER, BAD_REG_USER] } },
    });
    await prisma.product.deleteMany({
      where: { slug: TEST_PROD_SLUG },
    });
    await prisma.category.deleteMany({
      where: { slug: TEST_CAT_SLUG },
    });

    const cat = await prisma.category.create({
      data: { name: "Test Invalid Email Cat", slug: TEST_CAT_SLUG },
    });
    categoryId = cat.id;

    const prod = await prisma.product.create({
      data: {
        title: "Locket Gold Test",
        slug: TEST_PROD_SLUG,
        description: "Test product without email input",
        price: 29000,
        categoryId,
        type: "ACCOUNT",
        fulfillmentType: FulfillmentType.API_DROPSHIP,
        isActive: true,
      },
    });
    productId = prod.id;

    const user = await prisma.user.create({
      data: {
        username: BAD_EMAIL_USER,
        email: "khachhang@gmail",
        passwordHash: "hash123",
        role: "CUSTOMER",
      },
    });
    userWithBadEmailId = user.id;
  });

  afterAll(async () => {
    await prisma.orderItem.deleteMany({
      where: { product: { slug: TEST_PROD_SLUG } },
    });
    await prisma.order.deleteMany({
      where: { userId: userWithBadEmailId },
    });
    await prisma.user.deleteMany({
      where: { username: { in: [BAD_EMAIL_USER, BAD_REG_USER] } },
    });
    await prisma.product.deleteMany({
      where: { slug: TEST_PROD_SLUG },
    });
    await prisma.category.deleteMany({
      where: { slug: TEST_CAT_SLUG },
    });
  });

  it("POST /api/auth/register rejects malformed email missing domain extension (e.g. @gmail)", async () => {
    const req = new NextRequest("http://localhost:3000/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: BAD_REG_USER,
        email: "thanhvien@gmail",
        password: "password123",
      }),
    });

    const res = await registerHandler(req);
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.success).toBe(false);
    expect(data.message).toContain("Email");
  });

  it("POST /api/orders succeeds when logged-in user has malformed fallback email in DB and sends customerEmail: null", async () => {
    const token = await createUserSessionToken({
      userId: userWithBadEmailId,
      username: BAD_EMAIL_USER,
      role: "CUSTOMER",
    });

    const req = new NextRequest("http://localhost:3000/api/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie: `${USER_COOKIE_NAME}=${token}`,
        "x-forwarded-for": "10.99.99.1",
      },
      body: JSON.stringify({
        customerEmail: null,
        customerNote: "LOCKET_USERNAME\ngshdidhdjdj",
        items: [{ productId, quantity: 1 }],
      }),
    });

    const res = await createOrderHandler(req);
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.success).toBe(true);
    expect(data.order?.orderCode).toBeDefined();

    const saved = await prisma.order.findUnique({
      where: { orderCode: data.order.orderCode },
    });
    expect(saved?.userId).toBe(userWithBadEmailId);
    expect(saved?.customerEmail).toBeNull();
  });

  it("POST /api/orders still rejects explicitly submitted invalid customerEmail", async () => {
    const token = await createUserSessionToken({
      userId: userWithBadEmailId,
      username: BAD_EMAIL_USER,
      role: "CUSTOMER",
    });

    const req = new NextRequest("http://localhost:3000/api/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie: `${USER_COOKIE_NAME}=${token}`,
        "x-forwarded-for": "10.99.99.2",
      },
      body: JSON.stringify({
        customerEmail: "khachhang@gmail",
        items: [{ productId, quantity: 1 }],
      }),
    });

    const res = await createOrderHandler(req);
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toContain("Invalid customer email address");
  });
});
