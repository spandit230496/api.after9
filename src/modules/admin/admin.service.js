import { prisma } from '../../config/db.js';
import { ApiError } from '../../utils/apiError.js';
import { ORDER_STATUS } from '../../constants/orderStatus.js';
import { eventEmitter, EVENTS } from '../../events/eventEmitter.js';

export class AdminService {
  static async getDashboardStats() {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [
      totalOrdersToday,
      activeOrdersCount,
      deliveredOrdersToday,
      totalCustomers,
      totalRiders,
      revenueTodayAgg,
      recentOrders,
      lowStockInventories,
    ] = await Promise.all([
      prisma.order.count({
        where: { createdAt: { gte: todayStart } },
      }),
      prisma.order.count({
        where: {
          status: {
            in: [
              ORDER_STATUS.CONFIRMED,
              ORDER_STATUS.PACKED,
              ORDER_STATUS.ASSIGNED,
              ORDER_STATUS.OUT_FOR_DELIVERY,
              ORDER_STATUS.ARRIVED,
              ORDER_STATUS.INSPECTING,
            ],
          },
        },
      }),
      prisma.order.count({
        where: {
          status: ORDER_STATUS.DELIVERED,
          updatedAt: { gte: todayStart },
        },
      }),
      prisma.user.count({ where: { role: 'CUSTOMER' } }),
      prisma.user.count({ where: { role: 'DELIVERY_PARTNER' } }),
      prisma.order.aggregate({
        where: {
          status: { in: [ORDER_STATUS.DELIVERED, ORDER_STATUS.CONFIRMED] },
          createdAt: { gte: todayStart },
        },
        _sum: { totalAmount: true },
      }),
      prisma.order.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, name: true, phone: true } },
          serviceZone: { select: { name: true } },
        },
      }),
      prisma.inventory.findMany({
        where: { quantity: { lte: 10 } },
        take: 10,
        include: {
          variant: { include: { product: true } },
          serviceZone: true,
        },
      }),
    ]);

    return {
      metrics: {
        totalOrdersToday,
        activeOrdersCount,
        deliveredOrdersToday,
        totalCustomers,
        totalRiders,
        revenueToday: revenueTodayAgg._sum.totalAmount || 0,
      },
      recentOrders,
      lowStockAlerts: lowStockInventories.map((inv) => ({
        id: inv.id,
        productName: inv.variant.product.title,
        variantTitle: inv.variant.title,
        sku: inv.variant.sku,
        zoneName: inv.serviceZone.name,
        quantity: inv.quantity,
        reservedQuantity: inv.reservedQuantity,
      })),
    };
  }

  static async listOrders({ page = 1, limit = 20, status, search, serviceZoneId }) {
    const skip = (page - 1) * limit;
    const where = {};

    if (status) where.status = status;
    if (serviceZoneId) where.serviceZoneId = serviceZoneId;
    if (search) {
      where.OR = [
        { orderNumber: { contains: search, mode: 'insensitive' } },
        { user: { phone: { contains: search } } },
        { user: { name: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, name: true, phone: true } },
          address: true,
          serviceZone: true,
          items: true,
          deliveryAssignments: {
            include: { partner: { select: { id: true, name: true, phone: true } } },
          },
          inspection: true,
        },
      }),
      prisma.order.count({ where }),
    ]);

    return {
      orders,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  static async updateOrderStatus(orderId, status) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });

    if (!order) throw ApiError.notFound('Order not found.');

    const updated = await prisma.order.update({
      where: { id: orderId },
      data: { status },
    });

    if (status === ORDER_STATUS.PACKED) {
      eventEmitter.emit(EVENTS.ORDER_PACKED, {
        orderId,
        orderNumber: order.orderNumber,
        userId: order.userId,
      });
    }

    return updated;
  }

  static async assignRider(orderId, partnerId) {
    const [order, partner] = await Promise.all([
      prisma.order.findUnique({ where: { id: orderId } }),
      prisma.user.findFirst({
        where: { id: partnerId, role: 'DELIVERY_PARTNER', isActive: true },
      }),
    ]);

    if (!order) throw ApiError.notFound('Order not found.');
    if (!partner) throw ApiError.notFound('Delivery partner not found or inactive.');

    // Upsert assignment
    const assignment = await prisma.deliveryAssignment.create({
      data: {
        orderId,
        partnerId,
        status: 'ASSIGNED',
      },
    });

    await prisma.order.update({
      where: { id: orderId },
      data: { status: ORDER_STATUS.ASSIGNED },
    });

    eventEmitter.emit(EVENTS.ORDER_ASSIGNED, {
      orderId,
      orderNumber: order.orderNumber,
      userId: order.userId,
      partnerId,
      partnerName: partner.name,
    });

    return assignment;
  }

  static async listRiders() {
    return await prisma.user.findMany({
      where: { role: 'DELIVERY_PARTNER', isActive: true },
      select: {
        id: true,
        name: true,
        phone: true,
        avatarUrl: true,
        deliveryAssignments: {
          where: { status: { in: ['ASSIGNED', 'ACCEPTED', 'ARRIVED'] } },
          include: { order: { select: { id: true, orderNumber: true, status: true } } },
        },
      },
    });
  }

  static async createProduct(data) {
    const { variants, ...productData } = data;

    // Get default active service zones
    const zones = await prisma.serviceZone.findMany({ where: { isActive: true } });

    const createdProduct = await prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: productData,
      });

      for (const variantData of variants) {
        const { initialStock, serviceZoneId, ...vData } = variantData;

        const variant = await tx.productVariant.create({
          data: {
            ...vData,
            productId: product.id,
          },
        });

        // Initialize inventory across zones
        for (const zone of zones) {
          const qty = serviceZoneId && serviceZoneId === zone.id ? initialStock : initialStock || 50;
          await tx.inventory.create({
            data: {
              variantId: variant.id,
              serviceZoneId: zone.id,
              quantity: qty,
              reservedQuantity: 0,
            },
          });
        }
      }

      return product;
    });

    return createdProduct;
  }

  static async adjustInventory(variantId, serviceZoneId, quantity) {
    const inv = await prisma.inventory.upsert({
      where: {
        variantId_serviceZoneId: {
          variantId,
          serviceZoneId,
        },
      },
      update: { quantity },
      create: {
        variantId,
        serviceZoneId,
        quantity,
        reservedQuantity: 0,
      },
    });

    return inv;
  }

  static async createCoupon(data) {
    return await prisma.coupon.create({ data });
  }
}
