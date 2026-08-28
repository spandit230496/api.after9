import { AddressService } from './address.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class AddressController {
  static async listAddresses(req, res, next) {
    try {
      const addresses = await AddressService.listUserAddresses(req.user.id);
      return ApiResponse.success(res, addresses);
    } catch (err) {
      next(err);
    }
  }

  static async createAddress(req, res, next) {
    try {
      const address = await AddressService.createAddress(req.user.id, req.body);
      return ApiResponse.created(res, address);
    } catch (err) {
      next(err);
    }
  }

  static async updateAddress(req, res, next) {
    try {
      const address = await AddressService.updateAddress(req.user.id, req.params.id, req.body);
      return ApiResponse.success(res, address);
    } catch (err) {
      next(err);
    }
  }

  static async deleteAddress(req, res, next) {
    try {
      const result = await AddressService.deleteAddress(req.user.id, req.params.id);
      return ApiResponse.success(res, result);
    } catch (err) {
      next(err);
    }
  }
}
