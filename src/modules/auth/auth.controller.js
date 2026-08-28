import { AuthService } from './auth.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class AuthController {
  static async requestOtp(req, res, next) {
    try {
      const result = await AuthService.requestOtp(req.body.phone);
      return ApiResponse.success(res, result, null, 200);
    } catch (err) {
      next(err);
    }
  }

  static async signup(req, res, next) {
    try {
      const result = await AuthService.signup(req.body);
      return ApiResponse.success(res, result, 'Verification OTP sent to your phone.', 200);
    } catch (err) {
      next(err);
    }
  }

  static async verifyOtp(req, res, next) {
    try {
      const result = await AuthService.verifyOtp(req.body.phone, req.body.otp, {
        name: req.body.name,
        email: req.body.email,
        sector: req.body.sector,
        referralCode: req.body.referralCode,
      });
      return ApiResponse.success(res, result, null, 200);
    } catch (err) {
      next(err);
    }
  }

  static async refreshToken(req, res, next) {
    try {
      const result = await AuthService.refreshToken(req.body.refreshToken);
      return ApiResponse.success(res, result, null, 200);
    } catch (err) {
      next(err);
    }
  }

  static async logout(req, res, next) {
    try {
      await AuthService.logout(req.body.refreshToken);
      return ApiResponse.success(res, { message: 'Logged out successfully.' }, null, 200);
    } catch (err) {
      next(err);
    }
  }
}
