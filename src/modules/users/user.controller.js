import { UserService } from './user.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class UserController {
  static async getMe(req, res, next) {
    try {
      const user = await UserService.getProfile(req.user.id);
      return ApiResponse.success(res, user);
    } catch (err) {
      next(err);
    }
  }

  static async updateMe(req, res, next) {
    try {
      const updated = await UserService.updateProfile(req.user.id, req.body);
      return ApiResponse.success(res, updated);
    } catch (err) {
      next(err);
    }
  }

  static async listUsers(req, res, next) {
    try {
      const users = await UserService.listUsers(req.query.role);
      return ApiResponse.success(res, users);
    } catch (err) {
      next(err);
    }
  }

  static async createUser(req, res, next) {
    try {
      const created = await UserService.createUser(req.body);
      return ApiResponse.created(res, created);
    } catch (err) {
      next(err);
    }
  }

  static async updateUser(req, res, next) {
    try {
      const updated = await UserService.updateUserById(req.params.id, req.body);
      return ApiResponse.success(res, updated);
    } catch (err) {
      next(err);
    }
  }
}
