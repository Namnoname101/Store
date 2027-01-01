import { prisma, ItemStatus, FulfillmentType, OrderStatus } from "@/lib/prisma";
import type { ProductItem } from "@prisma/client";
import { isSlotEmailInviteProduct } from "@/lib/slot-invite";
import { invalidateLiveStockCache } from "@/services/live-stock.service";

/**
 * Retries a database operation on transient lock/write conflicts (e.g. SQLite busy or P2034)
 */
async function withRetry<T>(
  fn: () => Promise<T>,
  retries = 5,
  baseDelayMs = 50
): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (error: any) {
      attempt++;
      const isConflict =
        error?.code === "P2034" ||
        error?.code === "P2028" ||
        (typeof error?.message === "string" &&
          (error.message.includes("database is locked") ||
            error.message.includes("write conflict") ||
            error.message.includes("Transaction failed")));

      if (isConflict && attempt < retries) {
        await new Promise((resolve) =>
          setTimeout(resolve, baseDelayMs * Math.pow(2, attempt - 1) + Math.random() * 25)
        );
        continue;
      }
      throw error;
    }
  }
}

/**
 * Reserves available items for a specific order.
 * Prevents race conditions and double-selling using transactions and optimistic status locking.
 *
 * @param productId The ID of the product to reserve
 * @param quantity The number of items to reserve
 * @param orderId The ID of the order making the reservation
 * @param durationMinutes The reservation expiration window in minutes (defaults to 15)
 * @returns Array of reserved ProductItem records
 */
export async function reserveItemsForOrder(
  productId: string,
  quantity: number,
  orderId: string,
  durationMinutes: number = 15,
  txClient?: any
): Promise<ProductItem[]> {
  if (quantity <= 0) {
    throw new Error("Insufficient stock available");
  }

  const execute = async (tx: any) => {
    const reservedUntil = new Date(Date.now() + durationMinutes * 60 * 1000);
    const reservedIds: string[] = [];
    let remaining = quantity;

    // Retry candidate selection on partial updateMany conflict so concurrent buyers don't get false OOS
    for (let attempt = 0; attempt < 5 && remaining > 0; attempt++) {
      const availableItems = await tx.productItem.findMany({
        where: {
          productId,
          status: ItemStatus.AVAILABLE,
        },
        take: remaining,
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });

      if (availableItems.length < remaining) {
        if (reservedIds.length > 0) {
          await tx.productItem.updateMany({
            where: { id: { in: reservedIds }, orderId, status: ItemStatus.RESERVED },
            data: { status: ItemStatus.AVAILABLE, orderId: null, reservedUntil: null },
          });
        }
        throw new Error("Insufficient stock available");
      }

      const candidateIds = availableItems.map((item: any) => item.id);
      const updateResult = await tx.productItem.updateMany({
        where: {
          id: { in: candidateIds },
          status: ItemStatus.AVAILABLE,
        },
        data: {
          status: ItemStatus.RESERVED,
          orderId,
          reservedUntil,
        },
      });

      if (updateResult.count === remaining) {
        reservedIds.push(...candidateIds);
        remaining = 0;
        break;
      }

      if (updateResult.count > 0) {
        const claimedRows = await tx.productItem.findMany({
          where: { id: { in: candidateIds }, orderId, status: ItemStatus.RESERVED },
          select: { id: true },
        });
        reservedIds.push(...claimedRows.map((r: any) => r.id));
        remaining = quantity - reservedIds.length;
      }
    }

    if (remaining > 0) {
      if (reservedIds.length > 0) {
        await tx.productItem.updateMany({
          where: { id: { in: reservedIds }, orderId, status: ItemStatus.RESERVED },
          data: { status: ItemStatus.AVAILABLE, orderId: null, reservedUntil: null },
        });
      }
      throw new Error("Insufficient stock available");
    }

    invalidateLiveStockCache(productId);

    return await tx.productItem.findMany({
      where: {
        id: { in: reservedIds },
        orderId,
        status: ItemStatus.RESERVED,
      },
    });
  };

  if (txClient) {
    return await execute(txClient);
  }

  return await withRetry(async () => {
    return await prisma.$transaction(
      async (tx) => {
        return await execute(tx);
      },
      {
        maxWait: 5000,
        timeout: 10000,
      }
    );
  });
}

/**
 * Releases expired reservations back to AVAILABLE status.
 *
 * @returns Number of items released
 */
export async function releaseExpiredReservations(): Promise<number> {
  const now = new Date();
  const result = await prisma.productItem.updateMany({
    where: {
      status: ItemStatus.RESERVED,
      reservedUntil: {
        lt: now,
      },
    },
    data: {
      status: ItemStatus.AVAILABLE,
      orderId: null,
      reservedUntil: null,
    },
  });

  return result.count;
}

/**
 * Commits reserved items for an order to SOLD status when payment is confirmed.
 *
 * @param orderId The order ID whose reserved items should be committed
 * @returns Array of sold ProductItem records
 */
export async function commitReservedItemsToSold(
  orderId: string,
  txClient?: any
): Promise<ProductItem[]> {
  const execute = async (tx: any) => {
    // 1. Release expired reservations first
    await tx.productItem.updateMany({
      where: {
        status: ItemStatus.RESERVED,
        reservedUntil: {
          lt: new Date(),
        },
      },
      data: {
        status: ItemStatus.AVAILABLE,
        orderId: null,
        reservedUntil: null,
      },
    });

    // 2. Commit any items already reserved for this specific order
    const reservedItems = await tx.productItem.findMany({
      where: {
        orderId,
        status: ItemStatus.RESERVED,
      },
      select: { id: true },
    });

    if (reservedItems.length > 0) {
      const itemIds = reservedItems.map((item: any) => item.id);
      await tx.productItem.updateMany({
        where: {
          id: { in: itemIds },
          status: ItemStatus.RESERVED,
        },
        data: {
          status: ItemStatus.SOLD,
          reservedUntil: null,
        },
      });
    }

    // 3. Check if the order needs additional items from local warehouse
    // (e.g. order was created when inventory was temporarily reserved by an unconfirmed/abandoned cart)
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: {
        orderItems: true,
      },
    });

    if (order && order.orderItems) {
      for (const orderItem of order.orderItems) {
        const soldCount = await tx.productItem.count({
          where: {
            orderId,
            productId: orderItem.productId,
            status: ItemStatus.SOLD,
          },
        });

        let needed = orderItem.quantity - soldCount;
        if (needed <= 0) continue;

        // Try available warehouse items first
        const availableItems = await tx.productItem.findMany({
          where: {
            productId: orderItem.productId,
            status: ItemStatus.AVAILABLE,
          },
          take: needed,
          orderBy: { createdAt: "asc" },
          select: { id: true },
        });

        if (availableItems.length > 0) {
          const availIds = availableItems.map((ai: any) => ai.id);
          const updateResult = await tx.productItem.updateMany({
            where: {
              id: { in: availIds },
              status: ItemStatus.AVAILABLE,
            },
            data: {
              status: ItemStatus.SOLD,
              orderId,
              reservedUntil: null,
            },
          });
          needed -= updateResult.count;
        }

        // Only reclaim expired reservations or reservations belonging to EXPIRED/CANCELLED orders.
        // NEVER steal stock actively reserved for another PENDING order within its payment window!
        if (needed > 0) {
          const reclaimableItems = await tx.productItem.findMany({
            where: {
              productId: orderItem.productId,
              status: ItemStatus.RESERVED,
              orderId: { not: orderId },
              OR: [
                { reservedUntil: { lt: new Date() } },
                {
                  order: {
                    status: {
                      in: [OrderStatus.EXPIRED, OrderStatus.CANCELLED],
                    },
                  },
                },
              ],
            },
            take: needed,
            orderBy: { createdAt: "asc" },
            select: { id: true },
          });

          if (reclaimableItems.length > 0) {
            const reclaimIds = reclaimableItems.map((ri: any) => ri.id);
            await tx.productItem.updateMany({
              where: {
                id: { in: reclaimIds },
                status: ItemStatus.RESERVED,
              },
              data: {
                status: ItemStatus.SOLD,
                orderId,
                reservedUntil: null,
              },
            });
          }
        }
        invalidateLiveStockCache(orderItem.productId);
      }
    }

    return await tx.productItem.findMany({
      where: {
        orderId,
        status: ItemStatus.SOLD,
      },
    });
  };

  if (txClient) {
    return await execute(txClient);
  }

  return await withRetry(async () => {
    return await prisma.$transaction(async (tx) => {
      return await execute(tx);
    });
  });
}

/**
 * Gets the current available stock count for a product.
 * Returns live supplier stock for dropship items, or available local inventory for stock items.
 *
 * @param productId The ID of the product
 * @returns Available stock count
 */
export async function getAvailableStockCount(
  productId: string
): Promise<number> {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: {
      slug: true,
      title: true,
      fulfillmentType: true,
      isActive: true,
      supplierMapping: {
        select: {
          supplierStock: true,
          supplier: {
            select: { isActive: true },
          },
        },
      },
    },
  });

  if (!product || !product.isActive) {
    return 0;
  }

  // Account upgrade products handled manually by admin always have available capacity,
  // whereas automated Canboso API slot products track live upstream stock.
  const isAutomatedSlot = isSlotEmailInviteProduct({
    slug: product.slug,
    title: product.title,
  });
  const isUpgrade =
    !isAutomatedSlot &&
    (product.slug?.toLowerCase().includes("up-gemini") ||
      product.slug?.toLowerCase().includes("chinh-chu") ||
      product.title?.toLowerCase().includes("chính chủ") ||
      product.title?.toLowerCase().includes("up pro"));

  if (isUpgrade) {
    return 999;
  }

  const localWarehouseStock = await prisma.productItem.count({
    where: {
      productId,
      status: ItemStatus.AVAILABLE,
    },
  });

  if (product.fulfillmentType === FulfillmentType.API_DROPSHIP) {
    const supplierStock =
      product.supplierMapping?.supplier?.isActive
        ? Math.max(0, product.supplierMapping.supplierStock)
        : 0;
    return localWarehouseStock + supplierStock;
  }

  return localWarehouseStock;
}
