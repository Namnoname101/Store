import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { getAllProductsAdmin } from "@/services/admin.service";
import ProductsHubClient from "@/components/admin/ProductsHubClient";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  const [products, categories, coupons] = await Promise.all([
    getAllProductsAdmin(),
    prisma.category.findMany({
      orderBy: { name: "asc" },
    }),
    prisma.coupon.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: { orders: true },
        },
      },
    }),
  ]);

  const serializedCoupons = coupons.map((c) => ({
    id: c.id,
    code: c.code,
    type: c.type,
    value: c.value,
    minOrderValue: c.minOrderValue,
    maxDiscount: c.maxDiscount,
    usageLimit: c.usageLimit,
    usedCount: c.usedCount,
    expiresAt: c.expiresAt ? c.expiresAt.toISOString() : null,
    isActive: c.isActive,
    createdAt: c.createdAt.toISOString(),
    _count: c._count,
  }));

  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center text-slate-400">
          Đang tải danh sách sản phẩm...
        </div>
      }
    >
      <ProductsHubClient
        initialProducts={products}
        categories={categories}
        initialCoupons={serializedCoupons}
      />
    </Suspense>
  );
}
