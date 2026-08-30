import { OrderService } from './order.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class OrderController {
  static async createOrder(req, res, next) {
    try {
      const idempotencyKey = req.headers['idempotency-key'] || req.headers['x-idempotency-key'];
      const result = await OrderService.createOrder(
        req.user.id,
        req.body,
        idempotencyKey
      );
      return ApiResponse.created(res, result);
    } catch (err) {
      next(err);
    }
  }

  static async listOrders(req, res, next) {
    try {
      const { page, limit, status } = req.query;
      const result = await OrderService.listUserOrders(
        req.user.id,
        page ? parseInt(page, 10) : 1,
        limit ? parseInt(limit, 10) : 50,
        status,
        req.user?.role || 'CUSTOMER'
      );
      return ApiResponse.success(res, result.orders, result.meta);
    } catch (err) {
      next(err);
    }
  }

  static async getOrderById(req, res, next) {
    try {
      const order = await OrderService.getOrderById(
        req.params.id,
        req.user.id,
        req.user.role
      );
      return ApiResponse.success(res, order);
    } catch (err) {
      next(err);
    }
  }

  static async cancelOrder(req, res, next) {
    try {
      const result = await OrderService.cancelOrder(
        req.user.id,
        req.params.id,
        req.body.reason
      );
      return ApiResponse.success(res, result);
    } catch (err) {
      next(err);
    }
  }

  static async updateStatus(req, res, next) {
    try {
      const { id } = req.params;
      const { status } = req.body;

      let normalizedStatus = String(status || '').toUpperCase();
      if (normalizedStatus === 'PLACED') normalizedStatus = 'CONFIRMED';
      if (normalizedStatus === 'PACKING') normalizedStatus = 'PACKED';
      if (normalizedStatus === 'READY' || normalizedStatus === 'READY_FOR_PICKUP') normalizedStatus = 'ASSIGNED';
      if (normalizedStatus === 'OPEN_BOX' || normalizedStatus === 'OPEN_BOX_INSPECTION') normalizedStatus = 'INSPECTING';

      const existing = await prisma.order.findFirst({
        where: {
          OR: [{ id }, { orderNumber: id }],
        },
      });

      if (!existing) {
        return ApiResponse.error(res, 'Order not found', 404);
      }

      const updated = await prisma.order.update({
        where: { id: existing.id },
        data: { status: normalizedStatus },
        include: {
          items: true,
          address: true,
          serviceZone: true,
          user: { select: { id: true, name: true, phone: true } },
          deliveryAssignments: {
            include: { partner: true },
          },
          inspection: true,
        },
      });

      return ApiResponse.success(res, updated);
    } catch (err) {
      next(err);
    }
  }
}
