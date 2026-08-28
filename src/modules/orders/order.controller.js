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
        limit ? parseInt(limit, 10) : 20,
        status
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
}
