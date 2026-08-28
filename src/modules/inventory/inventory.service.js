import { prisma } from '../../config/db.js';
import { ApiError } from '../../utils/apiError.js';

export class InventoryService {
  static async getAvailableStock(variantId, serviceZoneId) {
    const inv = await prisma.inventory.findUnique({
      where: {
        variantId_serviceZoneId: {
          variantId,
          serviceZoneId,
        },
      },
    });

    if (!inv) return 0;
    return Math.max(0, inv.quantity - inv.reservedQuantity);
  }

  static async reserveStock(tx, variantId, serviceZoneId, quantity) {
    const inv = await tx.inventory.findUnique({
      where: {
        variantId_serviceZoneId: {
          variantId,
          serviceZoneId,
        },
      },
      include: {
        variant: true,
      },
    });

    if (!inv) {
      throw ApiError.badRequest(`Product is not available in the selected service zone.`);
    }

    const available = inv.quantity - inv.reservedQuantity;
    if (available < quantity) {
      throw ApiError.badRequest(
        `Insufficient stock for "${inv.variant.title}". Only ${available} units available.`
      );
    }

    await tx.inventory.update({
      where: { id: inv.id },
      data: {
        reservedQuantity: { increment: quantity },
      },
    });
  }

  static async releaseStock(tx, variantId, serviceZoneId, quantity) {
    await tx.inventory.updateMany({
      where: {
        variantId,
        serviceZoneId,
      },
      data: {
        reservedQuantity: { decrement: quantity },
      },
    });
  }

  static async commitDeduction(tx, variantId, serviceZoneId, quantity) {
    await tx.inventory.updateMany({
      where: {
        variantId,
        serviceZoneId,
      },
      data: {
        quantity: { decrement: quantity },
        reservedQuantity: { decrement: quantity },
      },
    });
  }
}
