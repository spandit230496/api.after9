import { ServiceZoneService } from './zone.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class ServiceZoneController {
  static async checkServiceability(req, res, next) {
    try {
      const { latitude, longitude } = req.body;
      const result = await ServiceZoneService.checkServiceability(
        parseFloat(latitude),
        parseFloat(longitude)
      );
      return ApiResponse.success(res, result);
    } catch (err) {
      next(err);
    }
  }

  static async listZones(req, res, next) {
    try {
      const zones = await ServiceZoneService.listZones();
      return ApiResponse.success(res, zones);
    } catch (err) {
      next(err);
    }
  }

  static async createZone(req, res, next) {
    try {
      const created = await ServiceZoneService.createZone(req.body);
      return ApiResponse.created(res, created);
    } catch (err) {
      next(err);
    }
  }
}
