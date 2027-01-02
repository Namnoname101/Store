import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { maskSecretValue } from "@/lib/url-safety";
import SystemHubClient from "@/components/admin/SystemHubClient";

export const dynamic = "force-dynamic";

export default async function AdminSuppliersPage() {
  const [suppliers, mappings, products] = await Promise.all([
    prisma.supplier.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        mappings: {
          include: {
            product: true,
          },
          orderBy: { createdAt: "desc" },
        },
      },
    }),
    prisma.supplierProductMapping.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        product: true,
        supplier: true,
      },
    }),
    prisma.product.findMany({
      orderBy: { title: "asc" },
      select: {
        id: true,
        title: true,
        slug: true,
        price: true,
        fulfillmentType: true,
        isActive: true,
        supplierMapping: {
          select: { id: true, supplierId: true, supplierProductCode: true },
        },
      },
    }),
  ]);

  const safeSuppliers = suppliers.map((s) => ({
    ...s,
    apiKey: maskSecretValue(s.apiKey),
    apiSecret: s.apiSecret ? maskSecretValue(s.apiSecret) : null,
  }));
  const safeMappings = mappings.map((m) => ({
    ...m,
    supplier: {
      id: m.supplier.id,
      name: m.supplier.name,
      code: m.supplier.code,
      type: m.supplier.type,
      isActive: m.supplier.isActive,
    },
  }));

  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center text-slate-400">
          Đang tải cấu hình hệ thống...
        </div>
      }
    >
      <SystemHubClient
        initialSuppliers={safeSuppliers}
        initialMappings={safeMappings}
        products={products}
      />
    </Suspense>
  );
}
