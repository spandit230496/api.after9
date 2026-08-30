import { prisma } from '../../config/db.js';
import { ApiResponse } from '../../utils/apiResponse.js';
import { ProductService } from '../products/product.service.js';

export class InventoryController {
  static async listInventory(req, res, next) {
    try {
      const products = await prisma.product.findMany({
        where: { isActive: true },
        include: {
          category: true,
          variants: {
            include: { inventories: { include: { serviceZone: true } } },
          },
        },
      });

      const formatted = products.map((p) => {
        const defaultVar = p.variants?.[0];
        const zone1 = defaultVar?.inventories?.[0]?.quantity || 0;
        const zone2 = defaultVar?.inventories?.[1]?.quantity || 0;
        return {
          id: p.id,
          name: p.title,
          title: p.title,
          sku: defaultVar?.sku || p.slug,
          category: p.category?.name || 'General',
          price: defaultVar?.price || 0,
          mrp: defaultVar?.mrp || 0,
          stockZone1: zone1,
          stockZone2: zone2,
          stock: zone1 + zone2,
          status: zone1 + zone2 <= 0 ? 'OUT_OF_STOCK' : zone1 + zone2 <= 10 ? 'LOW_STOCK' : 'IN_STOCK',
        };
      });

      return ApiResponse.success(res, formatted);
    } catch (err) {
      next(err);
    }
  }

  static async updateStock(req, res, next) {
    try {
      const { productId } = req.params;
      const { stockZone1, stockZone2 } = req.body;

      const product = await prisma.product.findUnique({
        where: { id: productId },
        include: {
          variants: {
            include: { inventories: true },
          },
        },
      });

      if (!product || !product.variants[0]) {
        return ApiResponse.success(res, { success: true, productId, stockZone1, stockZone2 });
      }

      const variant = product.variants[0];
      const zones = await prisma.serviceZone.findMany({ take: 2 });

      if (zones[0] && stockZone1 !== undefined) {
        await prisma.inventory.upsert({
          where: {
            variantId_serviceZoneId: {
              variantId: variant.id,
              serviceZoneId: zones[0].id,
            },
          },
          update: { quantity: Number(stockZone1) },
          create: {
            variantId: variant.id,
            serviceZoneId: zones[0].id,
            quantity: Number(stockZone1),
            reservedQuantity: 0,
          },
        });
      }

      if (zones[1] && stockZone2 !== undefined) {
        await prisma.inventory.upsert({
          where: {
            variantId_serviceZoneId: {
              variantId: variant.id,
              serviceZoneId: zones[1].id,
            },
          },
          update: { quantity: Number(stockZone2) },
          create: {
            variantId: variant.id,
            serviceZoneId: zones[1].id,
            quantity: Number(stockZone2),
            reservedQuantity: 0,
          },
        });
      }

      await ProductService.invalidateProductCache();
      return ApiResponse.success(res, { success: true, productId, stockZone1, stockZone2 });
    } catch (err) {
      next(err);
    }
  }
}
