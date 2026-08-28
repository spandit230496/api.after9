import { prisma } from '../../config/db.js';
import { ApiError } from '../../utils/apiError.js';

export class ReturnService {
  static async listUserReturns(userId) {
    return await prisma.inspection.findMany({
      where: {
        order: { userId },
        rejectedCount: { gt: 0 },
      },
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            createdAt: true,
            status: true,
            totalAmount: true,
          },
        },
        items: {
          where: { status: 'REJECTED' },
          include: { orderItem: true },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  static async getReturnDetail(userId, orderId) {
    const inspection = await prisma.inspection.findFirst({
      where: {
        orderId,
        order: { userId },
      },
      include: {
        order: true,
        items: {
          where: { status: 'REJECTED' },
          include: { orderItem: true },
        },
      },
    });

    if (!inspection) {
      throw ApiError.notFound('Return records not found for this order.');
    }

    return inspection;
  }
}
