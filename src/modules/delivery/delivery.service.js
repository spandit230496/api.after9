import { prisma } from '../../config/db.js';
import { ApiError } from '../../utils/apiError.js';
import { ORDER_STATUS } from '../../constants/orderStatus.js';
import { eventEmitter, EVENTS } from '../../events/eventEmitter.js';

export class DeliveryService {
  static async getPartnerOrders(partnerId) {
    return await prisma.deliveryAssignment.findMany({
      where: { partnerId },
      orderBy: { createdAt: 'desc' },
      include: {
        order: {
          include: {
            address: true,
            items: true,
            user: { select: { id: true, name: true, phone: true } },
          },
        },
      },
    });
  }

  static async getOrderDetails(partnerId, orderId) {
    const assignment = await prisma.deliveryAssignment.findFirst({
      where: { partnerId, orderId },
      include: {
        order: {
          include: {
            address: true,
            items: true,
            user: { select: { id: true, name: true, phone: true } },
            inspection: { include: { items: true } },
          },
        },
      },
    });

    if (!assignment) {
      throw ApiError.notFound('Assigned order not found.');
    }

    return assignment;
  }

  static async acceptDelivery(partnerId, orderId) {
    const assignment = await prisma.deliveryAssignment.findFirst({
      where: { partnerId, orderId },
      include: { order: true },
    });

    if (!assignment) {
      throw ApiError.notFound('Assignment not found.');
    }

    await prisma.$transaction([
      prisma.deliveryAssignment.update({
        where: { id: assignment.id },
        data: {
          status: 'ACCEPTED',
          acceptedAt: new Date(),
        },
      }),
      prisma.order.update({
        where: { id: orderId },
        data: { status: ORDER_STATUS.ASSIGNED },
      }),
    ]);

    eventEmitter.emit(EVENTS.ORDER_ASSIGNED, {
      orderId,
      partnerId,
      userId: assignment.order.userId,
    });

    return { message: 'Order accepted for delivery.' };
  }

  static async rejectDelivery(partnerId, orderId, reason) {
    const assignment = await prisma.deliveryAssignment.findFirst({
      where: { partnerId, orderId },
    });

    if (!assignment) {
      throw ApiError.notFound('Assignment not found.');
    }

    await prisma.deliveryAssignment.update({
      where: { id: assignment.id },
      data: {
        status: 'REJECTED',
        rejectedAt: new Date(),
      },
    });

    return { message: 'Order delivery assignment rejected.' };
  }

  static async updateDeliveryStatus(partnerId, orderId, targetStatus) {
    const assignment = await prisma.deliveryAssignment.findFirst({
      where: { partnerId, orderId },
      include: { order: { include: { items: true } } },
    });

    if (!assignment) {
      throw ApiError.notFound('Assignment not found.');
    }

    const order = assignment.order;

    if (targetStatus === 'OUT_FOR_DELIVERY') {
      await prisma.order.update({
        where: { id: orderId },
        data: { status: ORDER_STATUS.OUT_FOR_DELIVERY },
      });

      eventEmitter.emit(EVENTS.ORDER_OUT_FOR_DELIVERY, {
        orderId,
        userId: order.userId,
      });
    } else if (targetStatus === 'ARRIVED') {
      await prisma.$transaction([
        prisma.deliveryAssignment.update({
          where: { id: assignment.id },
          data: { arrivedAt: new Date(), status: 'ARRIVED' },
        }),
        prisma.order.update({
          where: { id: orderId },
          data: { status: ORDER_STATUS.ARRIVED },
        }),
        // Initialize Open-Box Inspection record if not present
        prisma.inspection.upsert({
          where: { orderId },
          create: {
            orderId,
            status: 'PENDING',
            items: {
              create: order.items.map((item) => ({
                orderItemId: item.id,
                status: 'PENDING',
              })),
            },
          },
          update: {},
        }),
      ]);

      eventEmitter.emit(EVENTS.ORDER_ARRIVED, {
        orderId,
        userId: order.userId,
      });
    } else if (targetStatus === 'DELIVERED') {
      await prisma.$transaction([
        prisma.deliveryAssignment.update({
          where: { id: assignment.id },
          data: { deliveredAt: new Date(), status: 'COMPLETED' },
        }),
        prisma.order.update({
          where: { id: orderId },
          data: { status: ORDER_STATUS.DELIVERED },
        }),
      ]);

      eventEmitter.emit(EVENTS.ORDER_DELIVERED, {
        orderId,
        userId: order.userId,
      });
    }

    return { message: `Order status updated to ${targetStatus}` };
  }

  static async updateLocation(partnerId, { latitude, longitude, orderId }) {
    if (orderId) {
      await prisma.deliveryAssignment.updateMany({
        where: { partnerId, orderId },
        data: {
          lastLatitude: latitude,
          lastLongitude: longitude,
        },
      });
    }

    eventEmitter.emit(EVENTS.RIDER_LOCATION_UPDATED, {
      partnerId,
      orderId,
      latitude,
      longitude,
      timestamp: new Date().toISOString(),
    });

    return { success: true };
  }
}
