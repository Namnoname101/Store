export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma, SupplierType } from "@/lib/prisma";
import { requireAdminAuth } from "@/lib/admin-auth";
import { assertSafeExternalHttpsUrl, maskSecretValue } from "@/lib/url-safety";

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

export async function GET(request: NextRequest) {
  try {
    const admin = await requireAdminAuth(request);
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const suppliers = await prisma.supplier.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        mappings: {
          include: {
            product: true,
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    return NextResponse.json(
      { success: true, suppliers: suppliers.map(maskSupplier) },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch suppliers" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdminAuth(request);
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Invalid request payload" },
        { status: 400 }
      );
    }

    const {
      name,
      code,
      type = SupplierType.CUSTOM_REST,
      baseUrl,
      apiKey,
      apiSecret,
      isActive = true,
    } = body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json(
        { error: "Supplier name is required" },
        { status: 400 }
      );
    }

    if (!code || typeof code !== "string" || !code.trim()) {
      return NextResponse.json(
        { error: "Supplier code is required" },
        { status: 400 }
      );
    }

    if (!baseUrl || typeof baseUrl !== "string" || !baseUrl.trim()) {
      return NextResponse.json(
        { error: "API baseUrl is required" },
        { status: 400 }
      );
    }

    if (!apiKey || typeof apiKey !== "string" || !apiKey.trim()) {
      return NextResponse.json(
        { error: "API apiKey is required" },
        { status: 400 }
      );
    }

    const normalizedType =
      typeof type === "string" ? type.trim().toUpperCase() : SupplierType.CUSTOM_REST;
    if (!ALLOWED_SUPPLIER_TYPES.has(normalizedType)) {
      return NextResponse.json(
        { error: `Unsupported supplier type: ${normalizedType}` },
        { status: 400 }
      );
    }

    let safeBaseUrl = baseUrl.trim();
    if (normalizedType !== SupplierType.TELEGRAM_BOT && normalizedType !== SupplierType.MOCK) {
      try {
        safeBaseUrl = assertSafeExternalHttpsUrl(safeBaseUrl, { allowHttpInTest: true }).toString().replace(/\/$/, "");
      } catch (err: any) {
        return NextResponse.json(
          { error: err?.message || "Invalid supplier baseUrl" },
          { status: 400 }
        );
      }
    }

    const formattedCode = code.trim().toUpperCase();

    const existing = await prisma.supplier.findUnique({
      where: { code: formattedCode },
    });

    if (existing) {
      return NextResponse.json(
        { error: `Supplier with code "${formattedCode}" already exists` },
        { status: 400 }
      );
    }

    const supplier = await prisma.supplier.create({
      data: {
        name: name.trim(),
        code: formattedCode,
        type: normalizedType,
        baseUrl: safeBaseUrl,
        apiKey: apiKey.trim(),
        apiSecret: apiSecret && typeof apiSecret === "string" ? apiSecret.trim() : null,
        isActive: Boolean(isActive),
      },
      include: {
        mappings: {
          include: {
            product: true,
          },
        },
      },
    });

    return NextResponse.json(
      { success: true, supplier: maskSupplier(supplier) },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: "Failed to create supplier" },
      { status: 500 }
    );
  }
}
