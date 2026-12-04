import {
  describe,
  it,
  expect,
  vi,
  beforeAll,
  afterAll,
  beforeEach,
  afterEach,
} from "vitest";
import {
  prisma,
  FulfillmentType,
  SupplierType,
  MarkupType,
} from "@/lib/prisma";
import { getLiveProductStock } from "@/services/live-stock.service";
import { MockSupplierAdapter } from "@/services/suppliers/adapters/mock.adapter";
import {
  registerSupplierAdapter,
  resetAdapterRegistry,
} from "@/services/suppliers/adapter.registry";

describe("LiveStockService", () => {
  const SUP_PRIMARY_CODE = "TEST_LIVESTOCK_PRIMARY";
  const SUP_FALLBACK_CODE = "TEST_LIVESTOCK_FALLBACK";
  const CAT_SLUG = "test-livestock-category";
  const PROD_SLUG_1 = "test-livestock-deleted-upstream";
  const PROD_SLUG_2 = "test-livestock-inactive-supplier";

  let primarySupplierId: string;
  let fallbackSupplierId: string;
  let categoryId: string;
  let productId1: string;
  let productId2: string;
  let mappingId1: string;
  let mappingId2: string;
  let mockAdapter: MockSupplierAdapter;

  beforeAll(async () => {
    await prisma.supplierProductMapping.deleteMany({
      where: { supplier: { code: { in: [SUP_PRIMARY_CODE, SUP_FALLBACK_CODE] } } },
    }).catch(() => {});
    await prisma.supplier.deleteMany({
      where: { code: { in: [SUP_PRIMARY_CODE, SUP_FALLBACK_CODE] } },
    }).catch(() => {});
    await prisma.product.deleteMany({
      where: { slug: { in: [PROD_SLUG_1, PROD_SLUG_2] } },
    }).catch(() => {});
    await prisma.category.deleteMany({
      where: { slug: CAT_SLUG },
    }).catch(() => {});

    const cat = await prisma.category.create({
      data: { name: "Test LiveStock Cat", slug: CAT_SLUG },
    });
    categoryId = cat.id;

    const sup1 = await prisma.supplier.create({
      data: {
        name: "Test Primary LiveStock Supplier",
        code: SUP_PRIMARY_CODE,
        type: SupplierType.CUSTOM_REST,
        baseUrl: "https://mock.livestock.primary.example",
        apiKey: "key-1",
        currentBalance: 100000,
        isActive: true,
      },
    });
    primarySupplierId = sup1.id;

    const sup2 = await prisma.supplier.create({
      data: {
        name: "Test Fallback LiveStock Supplier",
        code: SUP_FALLBACK_CODE,
        type: SupplierType.CUSTOM_REST,
        baseUrl: "https://mock.livestock.fallback.example",
        apiKey: "key-2",
        currentBalance: 100000,
        isActive: false,
      },
    });
    fallbackSupplierId = sup2.id;

    const prod1 = await prisma.product.create({
      data: {
        title: "Test ChatGPT Plus BHF",
        slug: PROD_SLUG_1,
        description: "Test live stock zeroing",
        price: 299000,
        categoryId,
        fulfillmentType: FulfillmentType.API_DROPSHIP,
        isActive: true,
      },
    });
    productId1 = prod1.id;

    const map1 = await prisma.supplierProductMapping.create({
      data: {
        productId: prod1.id,
        supplierId: primarySupplierId,
        supplierProductCode: "LIVE_PRIMARY_01",
        supplierPrice: 150000,
        markupType: MarkupType.FIXED_AMOUNT,
        markupValue: 149000,
        supplierStock: 90,
        isAutoSync: true,
      },
    });
    mappingId1 = map1.id;

    const prod2 = await prisma.product.create({
      data: {
        title: "Test Disabled Bot Item",
        slug: PROD_SLUG_2,
        description: "Test inactive supplier stock",
        price: 199000,
        categoryId,
        fulfillmentType: FulfillmentType.API_DROPSHIP,
        isActive: true,
      },
    });
    productId2 = prod2.id;

    const map2 = await prisma.supplierProductMapping.create({
      data: {
        productId: prod2.id,
        supplierId: fallbackSupplierId,
        supplierProductCode: "LIVE_INACTIVE_02",
        supplierPrice: 90000,
        markupType: MarkupType.FIXED_AMOUNT,
        markupValue: 109000,
        supplierStock: 121,
        isAutoSync: false,
      },
    });
    mappingId2 = map2.id;
  });

  afterAll(async () => {
    await prisma.supplierProductMapping.deleteMany({
      where: { id: { in: [mappingId1, mappingId2] } },
    }).catch(() => {});
    await prisma.supplier.deleteMany({
      where: { id: { in: [primarySupplierId, fallbackSupplierId] } },
    }).catch(() => {});
    await prisma.product.deleteMany({
      where: { id: { in: [productId1, productId2] } },
    }).catch(() => {});
    await prisma.category.deleteMany({
      where: { id: categoryId },
    }).catch(() => {});
    await prisma.$disconnect();
  });

  beforeEach(() => {
    mockAdapter = new MockSupplierAdapter();
    registerSupplierAdapter(SupplierType.CUSTOM_REST, mockAdapter);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetAdapterRegistry();
  });

  it("zeroes stale DB stock and persists 0 when upstream reports product not found", async () => {
    await prisma.supplierProductMapping.update({
      where: { id: mappingId1 },
      data: { supplierStock: 90, customConfig: null },
    });

    vi.spyOn(mockAdapter, "fetchProductInfo").mockRejectedValue(
      new Error("DKey product not found: LIVE_PRIMARY_01")
    );

    const res = await getLiveProductStock(PROD_SLUG_1, true);
    expect(res.supplierStock).toBe(0);
    expect(res.stockCount).toBe(0);
    expect(res.isAvailable).toBe(false);

    const dbMap = await prisma.supplierProductMapping.findUnique({
      where: { id: mappingId1 },
    });
    expect(dbMap?.supplierStock).toBe(0);
  });

  it("still checks active alternativeSuppliers when primary upstream product is missing", async () => {
    await prisma.supplier.update({
      where: { id: fallbackSupplierId },
      data: { isActive: true },
    });
    try {
      await prisma.supplierProductMapping.update({
        where: { id: mappingId1 },
        data: {
          supplierStock: 90,
          customConfig: JSON.stringify({
            alternativeSuppliers: [
              { supplierCode: SUP_FALLBACK_CODE, supplierProductCode: "LIVE_ALT_01" },
            ],
          }),
        },
      });

      const origFetch = mockAdapter.fetchProductInfo.bind(mockAdapter);
      vi.spyOn(mockAdapter, "fetchProductInfo").mockImplementation(async (creds, code) => {
        if (code === "LIVE_PRIMARY_01") {
          throw new Error("DKey product not found: LIVE_PRIMARY_01");
        }
        return origFetch(creds, code);
      });

      mockAdapter.setProduct("LIVE_ALT_01", {
        name: "Fallback Product",
        price: 148000,
        inStock: 7,
      });

      const res = await getLiveProductStock(PROD_SLUG_1, true);
      expect(res.supplierStock).toBe(7);
      expect(res.stockCount).toBe(7);
      expect(res.isAvailable).toBe(true);
    } finally {
      // Restore inactive state for fallbackSupplierId
      await prisma.supplier.update({
        where: { id: fallbackSupplierId },
        data: { isActive: false },
      });
    }
  });

  it("preserves cached DB stock only on transient upstream outage with no reachable fallback", async () => {
    await prisma.supplierProductMapping.update({
      where: { id: mappingId1 },
      data: { supplierStock: 12, customConfig: null },
    });
    mockAdapter.simulateError("NETWORK_ERROR");

    const res = await getLiveProductStock(PROD_SLUG_1, true);
    expect(res.supplierStock).toBe(12);
    expect(res.stockCount).toBe(12);
    expect(res.isAvailable).toBe(true);
  });

  it("overrides stale cached DB stock when primary adapter reports inStock = 0", async () => {
    await prisma.supplierProductMapping.update({
      where: { id: mappingId1 },
      data: { supplierStock: 121, customConfig: null },
    });

    mockAdapter.setProduct("LIVE_PRIMARY_01", {
      name: "Out of stock upstream",
      price: 150000,
      inStock: 0,
    });

    const res = await getLiveProductStock(PROD_SLUG_1, true);
    expect(res.supplierStock).toBe(0);
    expect(res.stockCount).toBe(0);
    expect(res.isAvailable).toBe(false);

    const dbMap = await prisma.supplierProductMapping.findUnique({
      where: { id: mappingId1 },
    });
    expect(dbMap?.supplierStock).toBe(0);
  });
});
