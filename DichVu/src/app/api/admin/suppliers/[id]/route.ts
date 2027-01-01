export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma, FulfillmentType, SupplierType } from "@/lib/prisma";
import { requireAdminAuth } from "@/lib/admin-auth";
import {
  assertSafeExternalHttpsUrl,
  isMaskedSecretPlaceholder,
  maskSecretValue,
} from "@/lib/url-safety";

interface RouteParams {
  params: { id: string } | Promise<{ id: string }>;
}

const ALLOWED_SUPPLIER_TYPES = new Set<string>([
  ...Object.values(SupplierType),
  "CANBOSO_API",
  "DBOT_API",
  "KHOMMO_API",
]);

function maskSupplier<T extends { apiKey?: string | null; apiSecret?: string | null }>(s: T) {
  return {
    ...s,
    apiKey: maskSecretValue(s.apiKey),
    apiSecret: s.apiSecret ? maskSecretValue(s.apiSecret) : null,
    hasApiKey: Boolean(s.apiKey),
    hasApiSecret: Boolean(s.apiSecret),
  };
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const admin = await requireAdminAuth(request);
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await Promise.resolve(params);

    if (!id) {
      return NextResponse.json(
        { error: "Supplier ID is required" },
        { status: 400 }
      );
    }

    const supplier = await prisma.supplier.findUnique({
      where: { id },
      include: {
        mappings: {
          include: {
            product: true,
          },
        },
      },
    });

    if (!supplier) {
      return NextResponse.json(
        { error: "Supplier not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: true, supplier: maskSupplier(supplier) },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch supplier" },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const admin = await requireAdminAuth(request);
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await Promise.resolve(params);

    if (!id) {
      return NextResponse.json(
        { error: "Supplier ID is required" },
        { status: 400 }
      );
    }

    const existing = await prisma.supplier.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Supplier not found" },
        { status: 404 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Invalid request payload" },
        { status: 400 }
      );
    }

    const { name, code, type, baseUrl, apiKey, apiSecret, isActive } = body;

    const updateData: any = {};
    if (name !== undefined) updateData.name = String(name).trim();
    if (code !== undefined) updateData.code = String(code).trim().toUpperCase();

    const effectiveType =
      type !== undefined ? String(type).trim().toUpperCase() : existing.type;
    if (type !== undefined) {
      if (!ALLOWED_SUPPLIER_TYPES.has(effectiveType)) {
        return NextResponse.json(
          { error: `Unsupported supplier type: ${effectiveType}` },
          { status: 400 }
        );
      }
      updateData.type = effectiveType;
    }

    if (baseUrl !== undefined) {
      let safeBaseUrl = String(baseUrl).trim();
      if (effectiveType !== SupplierType.TELEGRAM_BOT && effectiveType !== SupplierType.MOCK) {
        try {
          safeBaseUrl = assertSafeExternalHttpsUrl(safeBaseUrl, { allowHttpInTest: true })
            .toString()
            .replace(/\/$/, "");
        } catch (err: any) {
          return NextResponse.json(
            { error: err?.message || "Invalid supplier baseUrl" },
            { status: 400 }
          );
        }
      }
      updateData.baseUrl = safeBaseUrl;
    }

    // Only overwrite secrets if caller sends a non-masked real value
    if (apiKey !== undefined && !isMaskedSecretPlaceholder(apiKey)) {
      updateData.apiKey = String(apiKey).trim();
    }
    if (apiSecret !== undefined) {
      if (apiSecret === null || apiSecret === "") {
        updateData.apiSecret = null;
      } else if (!isMaskedSecretPlaceholder(apiSecret)) {
        updateData.apiSecret = String(apiSecret).trim();
      }
    }
    if (isActive !== undefined) updateData.isActive = Boolean(isActive);

    const updated = await prisma.supplier.update({
      where: { id },
      data: updateData,
      include: {
        mappings: {
          include: {
            product: true,
          },
        },
      },
    });

    return NextResponse.json(
      { success: true, supplier: maskSupplier(updated) },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to update supplier" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  return PUT(request, { params });
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const admin = await requireAdminAuth(request);
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await Promise.resolve(params);

    if (!id) {
      return NextResponse.json(
        { error: "Supplier ID is required" },
        { status: 400 }
      );
    }

    const existing = await prisma.supplier.findUnique({
      where: { id },
      include: {
        mappings: { select: { productId: true } },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Supplier not found" },
        { status: 404 }
      );
    }

    const affectedProductIds = existing.mappings.map((m) => m.productId);

    // Cleanly revert orphaned API_DROPSHIP products to LOCAL_STOCK & inactive on supplier delete
    await prisma.$transaction(async (tx) => {
      if (affectedProductIds.length > 0) {
        await tx.product.updateMany({
          where: {
            id: { in: affectedProductIds },
            fulfillmentType: FulfillmentType.API_DROPSHIP,
          },
          data: {
            fulfillmentType: FulfillmentType.LOCAL_STOCK,
            isActive: false,
          },
        });
      }
      await tx.supplier.delete({
        where: { id },
      });
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Failed to delete supplier" },
      { status: 500 }
    );
  }
}
