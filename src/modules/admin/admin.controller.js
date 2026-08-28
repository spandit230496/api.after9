import { AdminService } from './admin.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class AdminController {
  static async getStats(req, res, next) {
    try {
      const stats = await AdminService.getDashboardStats();
      return ApiResponse.success(res, stats);
    } catch (err) {
      next(err);
    }
  }

  static async listOrders(req, res, next) {
    try {
      const { page, limit, status, search, serviceZoneId } = req.query;
      const result = await AdminService.listOrders({
        page: page ? parseInt(page, 10) : 1,
        limit: limit ? parseInt(limit, 10) : 20,
        status,
        search,
        serviceZoneId,
      });
      return ApiResponse.success(res, result.orders, result.meta);
    } catch (err) {
      next(err);
    }
  }

  static async updateStatus(req, res, next) {
    try {
      const updated = await AdminService.updateOrderStatus(req.params.id, req.body.status);
      return ApiResponse.success(res, updated);
    } catch (err) {
      next(err);
    }
  }

  static async assignRider(req, res, next) {
    try {
      const assignment = await AdminService.assignRider(req.params.id, req.body.partnerId);
      return ApiResponse.success(res, assignment);
    } catch (err) {
      next(err);
    }
  }

  static async listRiders(req, res, next) {
    try {
      const riders = await AdminService.listRiders();
      return ApiResponse.success(res, riders);
    } catch (err) {
      next(err);
    }
  }

  static async createProduct(req, res, next) {
    try {
      const product = await AdminService.createProduct(req.body);
      return ApiResponse.created(res, product);
    } catch (err) {
      next(err);
    }
  }

  static async adjustInventory(req, res, next) {
    try {
      const inv = await AdminService.adjustInventory(
        req.body.variantId,
        req.body.serviceZoneId,
        req.body.quantity
      );
      return ApiResponse.success(res, inv);
    } catch (err) {
      next(err);
    }
  }

  static async createCoupon(req, res, next) {
    try {
      const coupon = await AdminService.createCoupon(req.body);
      return ApiResponse.created(res, coupon);
    } catch (err) {
      next(err);
    }
  }
}
