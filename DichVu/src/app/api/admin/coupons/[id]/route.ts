export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminAuth } from "@/lib/admin-auth";

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const admin = await requireAdminAuth(req);
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = params;
    const body = await req.json();

    const coupon = await prisma.coupon.findUnique({
      where: { id },
    });

    if (!coupon) {
      return NextResponse.json(
        { error: "Mã giảm giá không tồn tại" },
        { status: 404 }
      );
    }

    let nextUsageLimit: number | null | undefined = undefined;
    if (body.usageLimit !== undefined) {
      if (body.usageLimit === null || body.usageLimit === "") {
        nextUsageLimit = null;
      } else if (
        typeof body.usageLimit === "number" &&
        Number.isInteger(body.usageLimit) &&
        body.usageLimit > 0
      ) {
        nextUsageLimit = body.usageLimit;
      } else {
        return NextResponse.json(
          { error: "Giới hạn lượt dùng phải là số nguyên dương hoặc để trống" },
          { status: 400 }
        );
      }
    }

    let nextExpiresAt: Date | null | undefined = undefined;
    if (body.expiresAt !== undefined) {
      if (!body.expiresAt) {
        nextExpiresAt = null;
      } else {
        const d = new Date(body.expiresAt);
        if (Number.isNaN(d.getTime())) {
          return NextResponse.json(
            { error: "Ngày hết hạn không hợp lệ" },
            { status: 400 }
          );
        }
        nextExpiresAt = d;
      }
    }

    const updated = await prisma.coupon.update({
      where: { id },
      data: {
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : undefined,
        usageLimit: nextUsageLimit,
        expiresAt: nextExpiresAt,
      },
    });

    return NextResponse.json({ success: true, coupon: updated });
  } catch {
    return NextResponse.json(
      { error: "Lỗi khi cập nhật mã giảm giá" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const admin = await requireAdminAuth(req);
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = params;

    const coupon = await prisma.coupon.findUnique({
      where: { id },
    });

    if (!coupon) {
      return NextResponse.json(
        { error: "Mã giảm giá không tồn tại" },
        { status: 404 }
      );
    }

    await prisma.coupon.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Lỗi khi xóa mã giảm giá" },
      { status: 500 }
    );
  }
}
