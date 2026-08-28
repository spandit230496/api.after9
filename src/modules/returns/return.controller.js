import { ReturnService } from './return.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class ReturnController {
  static async listReturns(req, res, next) {
    try {
      const returns = await ReturnService.listUserReturns(req.user.id);
      return ApiResponse.success(res, returns);
    } catch (err) {
      next(err);
    }
  }

  static async getReturn(req, res, next) {
    try {
      const detail = await ReturnService.getReturnDetail(req.user.id, req.params.orderId);
      return ApiResponse.success(res, detail);
    } catch (err) {
      next(err);
    }
  }
}
