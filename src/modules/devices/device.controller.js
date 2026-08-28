import { DeviceService } from './device.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class DeviceController {
  static async registerDevice(req, res, next) {
    try {
      const device = await DeviceService.registerDevice(
        req.user.id,
        req.body.platform,
        req.body.pushToken
      );
      return ApiResponse.created(res, device);
    } catch (err) {
      next(err);
    }
  }
}
