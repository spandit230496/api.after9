import { DeliveryService } from './delivery.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class DeliveryController {
  static async getOrders(req, res, next) {
    try {
      const orders = await DeliveryService.getPartnerOrders(req.user.id);
      return ApiResponse.success(res, orders);
    } catch (err) {
      next(err);
    }
  }

  static async getOrderDetails(req, res, next) {
    try {
      const order = await DeliveryService.getOrderDetails(req.user.id, req.params.orderId);
      return ApiResponse.success(res, order);
    } catch (err) {
      next(err);
    }
  }

  static async acceptOrder(req, res, next) {
    try {
      const result = await DeliveryService.acceptDelivery(req.user.id, req.params.orderId);
      return ApiResponse.success(res, result);
    } catch (err) {
      next(err);
    }
  }

  static async rejectOrder(req, res, next) {
    try {
      const result = await DeliveryService.rejectDelivery(req.user.id, req.params.orderId, req.body.reason);
      return ApiResponse.success(res, result);
    } catch (err) {
      next(err);
    }
  }

  static async updateStatus(req, res, next) {
    try {
      const result = await DeliveryService.updateDeliveryStatus(
        req.user.id,
        req.params.orderId,
        req.body.status
      );
      return ApiResponse.success(res, result);
    } catch (err) {
      next(err);
    }
  }

  static async updateLocation(req, res, next) {
    try {
      const result = await DeliveryService.updateLocation(req.user.id, req.body);
      return ApiResponse.success(res, result);
    } catch (err) {
      next(err);
    }
  }
}
