import { prisma } from '../../config/db.js';
import { ApiError } from '../../utils/apiError.js';
import { ORDER_STATUS } from '../../constants/orderStatus.js';
import { eventEmitter, EVENTS } from '../../events/eventEmitter.js';
import { PAYMENT_STATUS } from '../../constants/paymentStatus.js';

export class InspectionService {
  static async getInspectionState(userId, orderId, role = 'CUSTOMER') {
    const where = { id: orderId };
    if (role === 'CUSTOMER') {
      where.userId = userId;
    }

    const order = await prisma.order.findFirst({
      where,
      include: {
        items: true,
        inspection: {
          include: {
            items: {
              include: { orderItem: true },
            },
          },
        },
      },
    });

    if (!order) {
      throw ApiError.notFound('Order not found.');
    }

    // Auto-create inspection record if not exists
    let inspection = order.inspection;
    if (!inspection) {
      inspection = await prisma.inspection.create({
        data: {
          orderId: order.id,
          status: 'PENDING',
          items: {
            create: order.items.map((item) => ({
              orderItemId: item.id,
              status: 'PENDING',
            })),
          },
        },
        include: {
          items: {
            include: { orderItem: true },
          },
        },
      });
    }

    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      orderStatus: order.status,
      paymentMethod: order.paymentMethod,
      totalAmount: order.totalAmount,
      inspectionStatus: inspection.status,
      acceptedCount: inspection.acceptedCount,
      rejectedCount: inspection.rejectedCount,
      totalRefundAmount: inspection.totalRefundAmount,
      codAdjustedAmount: inspection.codAdjustedAmount,
      items: inspection.items.map((i) => ({
        id: i.id,
        orderItemId: i.orderItemId,
        title: i.orderItem.title,
        unit: i.orderItem.unit,
        unitPrice: i.orderItem.unitPrice,
        quantity: i.orderItem.quantity,
        totalPrice: i.orderItem.totalPrice,
        status: i.status,
        reason: i.reason,
        notes: i.notes,
        refundAmount: i.refundAmount,
        evidenceImageUrl: i.evidenceImageUrl,
      })),
    };
  }

  static async acceptItem(userId, orderId, orderItemId, role = 'CUSTOMER') {
    const where = { id: orderId };
    if (role === 'CUSTOMER') where.userId = userId;

    const order = await prisma.order.findFirst({
      where,
      include: { inspection: { include: { items: true } } },
    });

    if (!order) throw ApiError.notFound('Order not found.');

    const inspection = order.inspection;
    if (!inspection) throw ApiError.badRequest('Inspection not initialized.');

    const inspectionItem = inspection.items.find((i) => i.orderItemId === orderItemId);
    if (!inspectionItem) throw ApiError.notFound('Item not found in inspection.');

    await prisma.inspectionItem.update({
      where: { id: inspectionItem.id },
      data: {
        status: 'ACCEPTED',
        reason: null,
        notes: null,
        refundAmount: 0,
      },
    });

    eventEmitter.emit(EVENTS.INSPECTION_ITEM_ACCEPTED, {
      orderId,
      orderItemId,
    });

    return {
      orderItemId,
      status: 'ACCEPTED',
      refundAmount: 0,
    };
  }

  static async rejectItem(userId, orderId, orderItemId, { reason, notes, evidenceImageUrl }, role = 'CUSTOMER') {
    const where = { id: orderId };
    if (role === 'CUSTOMER') where.userId = userId;

    const order = await prisma.order.findFirst({
      where,
      include: {
        items: true,
        inspection: { include: { items: true } },
      },
    });

    if (!order) throw ApiError.notFound('Order not found.');

    const targetOrderItem = order.items.find((i) => i.id === orderItemId);
    if (!targetOrderItem) throw ApiError.notFound('Order item not found.');

    const inspection = order.inspection;
    if (!inspection) throw ApiError.badRequest('Inspection not initialized.');

    const inspectionItem = inspection.items.find((i) => i.orderItemId === orderItemId);
    if (!inspectionItem) throw ApiError.notFound('Item not found in inspection.');

    const refundAmount = targetOrderItem.totalPrice;

    await prisma.inspectionItem.update({
      where: { id: inspectionItem.id },
      data: {
        status: 'REJECTED',
        reason,
        notes,
        evidenceImageUrl,
        refundAmount,
      },
    });

    eventEmitter.emit(EVENTS.INSPECTION_ITEM_REJECTED, {
      orderId,
      orderItemId,
      reason,
      refundAmount,
    });

    return {
      orderItemId,
      status: 'REJECTED',
      reason,
      refundAmount,
    };
  }

  static async completeInspection(userId, orderId, role = 'CUSTOMER') {
    const where = { id: orderId };
    if (role === 'CUSTOMER') where.userId = userId;

    const order = await prisma.order.findFirst({
      where,
      include: {
        items: true,
        inspection: { include: { items: { include: { orderItem: true } } } },
      },
    });

    if (!order) throw ApiError.notFound('Order not found.');
    if (!order.inspection) throw ApiError.badRequest('Inspection not started.');

    const items = order.inspection.items;
    const hasPending = items.some((i) => i.status === 'PENDING');
    if (hasPending) {
      throw ApiError.badRequest('Please accept or reject all items before completing open-box inspection.');
    }

    const acceptedItems = items.filter((i) => i.status === 'ACCEPTED');
    const rejectedItems = items.filter((i) => i.status === 'REJECTED');

    const totalRefund = rejectedItems.reduce((acc, i) => acc + (i.refundAmount || i.orderItem.totalPrice), 0);
    const finalBillAmount = Math.max(0, order.totalAmount - totalRefund);

    let finalOrderStatus = ORDER_STATUS.DELIVERED;
    if (acceptedItems.length === 0) {
      finalOrderStatus = ORDER_STATUS.RETURNED;
    }

    await prisma.$transaction(async (tx) => {
      await tx.inspection.update({
        where: { id: order.inspection.id },
        data: {
          status: 'COMPLETED',
          acceptedCount: acceptedItems.length,
          rejectedCount: rejectedItems.length,
          totalRefundAmount: totalRefund,
          codAdjustedAmount: finalBillAmount,
          completedAt: new Date(),
        },
      });

      await tx.order.update({
        where: { id: order.id },
        data: {
          status: finalOrderStatus,
          ...(totalRefund > 0 && order.paymentStatus === PAYMENT_STATUS.SUCCESS && {
            paymentStatus:
              acceptedItems.length === 0 ? PAYMENT_STATUS.REFUNDED : PAYMENT_STATUS.PARTIALLY_REFUNDED,
          }),
        },
      });

      // Update Delivery Assignment to completed
      await tx.deliveryAssignment.updateMany({
        where: { orderId: order.id },
        data: {
          status: 'COMPLETED',
          deliveredAt: new Date(),
        },
      });
    });

    eventEmitter.emit(EVENTS.INSPECTION_COMPLETED, {
      orderId: order.id,
      orderNumber: order.orderNumber,
      userId: order.userId,
      finalOrderStatus,
      acceptedCount: acceptedItems.length,
      rejectedCount: rejectedItems.length,
      totalRefundAmount: totalRefund,
      payableAmount: finalBillAmount,
    });

    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      status: finalOrderStatus,
      summary: {
        totalItems: items.length,
        acceptedItems: acceptedItems.length,
        rejectedItems: rejectedItems.length,
        originalTotal: order.totalAmount,
        refundAmount: totalRefund,
        finalPayable: finalBillAmount,
        isInstantReturnInitiated: rejectedItems.length > 0,
      },
    };
  }
}
