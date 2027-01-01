export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma, FulfillmentType, MarkupType } from "@/lib/prisma";
import { calculateRetailPrice, syncProductFromSupplier } from "@/services/pricing.service";
import { requireAdminAuth } from "@/lib/admin-auth";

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
      id,
      productId,
      supplierId,
      supplierProductCode,
      supplierPrice = 0,
      markupType = MarkupType.PERCENTAGE,
      markupValue = 60, // Safe default margin >= 50% per business rule
      isAutoSync = true,
      syncNow = true,
    } = body;

    if (!productId || typeof productId !== "string") {
      return NextResponse.json(
        { error: "Sản phẩm (productId) là bắt buộc" },
        { status: 400 }
      );
    }

    if (!supplierId || typeof supplierId !== "string") {
      return NextResponse.json(
        { error: "Nhà cung cấp (supplierId) là bắt buộc" },
        { status: 400 }
      );
    }

    if (!supplierProductCode || typeof supplierProductCode !== "string" || !supplierProductCode.trim()) {
      return NextResponse.json(
        { error: "Mã sản phẩm phía sàn nguồn (supplierProductCode) là bắt buộc" },
        { status: 400 }
      );
    }

    const numericMarkupValue = Number(markupValue);
    if (!Number.isFinite(numericMarkupValue) || numericMarkupValue < 0) {
      return NextResponse.json(
        { error: "Giá trị lợi nhuận (markupValue) không hợp lệ" },
        { status: 400 }
      );
    }

    const rawSupplierPrice = Number(supplierPrice);
    if (!Number.isFinite(rawSupplierPrice) || rawSupplierPrice < 0) {
      return NextResponse.json(
        { error: "Giá vốn (supplierPrice) không hợp lệ" },
        { status: 400 }
      );
    }

    const numericSupplierPrice = Math.max(0, Math.round(rawSupplierPrice));
    const normalizedMarkupType =
      String(markupType).toUpperCase() === MarkupType.FIXED_AMOUNT
        ? MarkupType.FIXED_AMOUNT
        : MarkupType.PERCENTAGE;

    let mapping;
    if (id) {
      mapping = await prisma.supplierProductMapping.update({
        where: { id },
        data: {
          supplierId,
          supplierProductCode: supplierProductCode.trim(),
          supplierPrice: numericSupplierPrice,
          markupType: normalizedMarkupType,
          markupValue: numericMarkupValue,
          isAutoSync: Boolean(isAutoSync),
        },
        include: {
          product: true,
          supplier: true,
        },
      });
    } else {
      mapping = await prisma.supplierProductMapping.upsert({
        where: { productId },
        create: {
          productId,
          supplierId,
          supplierProductCode: supplierProductCode.trim(),
          supplierPrice: numericSupplierPrice,
          markupType: normalizedMarkupType,
          markupValue: numericMarkupValue,
          isAutoSync: Boolean(isAutoSync),
        },
        update: {
          supplierId,
          supplierProductCode: supplierProductCode.trim(),
          supplierPrice: numericSupplierPrice,
          markupType: normalizedMarkupType,
          markupValue: numericMarkupValue,
          isAutoSync: Boolean(isAutoSync),
        },
        include: {
          product: true,
          supplier: true,
        },
      });
    }

    const newRetailPrice =
      numericSupplierPrice > 0
        ? calculateRetailPrice(numericSupplierPrice, normalizedMarkupType, numericMarkupValue)
        : undefined;

    await prisma.product.update({
      where: { id: productId },
      data: {
        fulfillmentType: FulfillmentType.API_DROPSHIP,
        ...(newRetailPrice ? { price: newRetailPrice } : {}),
      },
    });

    if (syncNow && mapping.supplier?.isActive) {
      try {
        await syncProductFromSupplier(mapping.id);
      } catch (err: any) {
        console.warn(`Initial sync for mapping ${mapping.id} failed:`, err?.message);
      }
    }

    const finalMapping = await prisma.supplierProductMapping.findUnique({
      where: { id: mapping.id },
      include: {
        product: true,
        supplier: true,
      },
    });

    return NextResponse.json({ success: true, mapping: finalMapping }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Failed to save product mapping" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const admin = await requireAdminAuth(request);
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { error: "Mapping ID is required" },
        { status: 400 }
      );
    }

    const mapping = await prisma.supplierProductMapping.findUnique({
      where: { id },
      select: { id: true, productId: true },
    });

    if (!mapping) {
      return NextResponse.json(
        { error: "Mapping not found" },
        { status: 404 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.supplierProductMapping.delete({
        where: { id },
      });
      await tx.product.update({
        where: { id: mapping.productId },
        data: {
          fulfillmentType: FulfillmentType.LOCAL_STOCK,
        },
      });
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Failed to delete mapping" },
      { status: 500 }
    );
  }
}
