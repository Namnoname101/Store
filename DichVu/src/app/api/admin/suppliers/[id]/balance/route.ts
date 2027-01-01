export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSupplierAdapter } from "@/services/suppliers/adapter.registry";
import { requireAdminAuth } from "@/lib/admin-auth";

interface RouteParams {
  params: { id: string } | Promise<{ id: string }>;
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const admin = await requireAdminAuth(request, { allowInternalDaemon: true });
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
    });

    if (!supplier) {
      return NextResponse.json(
        { error: "Supplier not found" },
        { status: 404 }
      );
    }

    const adapter = getSupplierAdapter(supplier.type);
    const balance = await adapter.checkBalance({
      baseUrl: supplier.baseUrl,
      apiKey: supplier.apiKey,
      apiSecret: supplier.apiSecret,
    });

    if (typeof balance !== "number" || !Number.isFinite(balance) || balance < 0) {
      return NextResponse.json(
        { error: "Invalid balance returned by supplier" },
        { status: 502 }
      );
    }

    const updated = await prisma.supplier.update({
      where: { id },
      data: {
        currentBalance: Math.round(balance),
      },
    });

    return NextResponse.json(
      { success: true, balance: updated.currentBalance },
      { status: 200 }
    );
  } catch (error: any) {
    console.warn(`[SupplierBalanceAPI] Check balance failed:`, error?.message || error);
    return NextResponse.json(
      { error: "Failed to check supplier balance" },
      { status: 500 }
    );
  }
}
