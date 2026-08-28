import { InspectionService } from './inspection.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class InspectionController {
  static async getInspection(req, res, next) {
    try {
      const result = await InspectionService.getInspectionState(
        req.user.id,
        req.params.orderId,
        req.user.role
      );
      return ApiResponse.success(res, result);
    } catch (err) {
      next(err);
    }
  }

  static async acceptItem(req, res, next) {
    try {
      const result = await InspectionService.acceptItem(
        req.user.id,
        req.params.orderId,
        req.params.itemId,
        req.user.role
      );
      return ApiResponse.success(res, result);
    } catch (err) {
      next(err);
    }
  }

  static async rejectItem(req, res, next) {
    try {
      const result = await InspectionService.rejectItem(
        req.user.id,
        req.params.orderId,
        req.params.itemId,
        req.body,
        req.user.role
      );
      return ApiResponse.success(res, result);
    } catch (err) {
      next(err);
    }
  }

  static async completeInspection(req, res, next) {
    try {
      const result = await InspectionService.completeInspection(
        req.user.id,
        req.params.orderId,
        req.user.role
      );
      return ApiResponse.success(res, result);
    } catch (err) {
      next(err);
    }
  }
}
