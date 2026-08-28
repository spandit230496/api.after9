import { CartService } from './cart.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class CartController {
  static async getCart(req, res, next) {
    try {
      const cart = await CartService.getOrCreateCart(req.user.id);
      return ApiResponse.success(res, cart);
    } catch (err) {
      next(err);
    }
  }

  static async addItem(req, res, next) {
    try {
      const cart = await CartService.addItem(
        req.user.id,
        req.body.productVariantId,
        req.body.quantity
      );
      return ApiResponse.success(res, cart);
    } catch (err) {
      next(err);
    }
  }

  static async updateItem(req, res, next) {
    try {
      const cart = await CartService.updateItemQuantity(
        req.user.id,
        req.params.itemId,
        req.body.quantity
      );
      return ApiResponse.success(res, cart);
    } catch (err) {
      next(err);
    }
  }

  static async removeItem(req, res, next) {
    try {
      const cart = await CartService.removeItem(req.user.id, req.params.itemId);
      return ApiResponse.success(res, cart);
    } catch (err) {
      next(err);
    }
  }

  static async clearCart(req, res, next) {
    try {
      const cart = await CartService.clearCart(req.user.id);
      return ApiResponse.success(res, cart);
    } catch (err) {
      next(err);
    }
  }

  static async applyCoupon(req, res, next) {
    try {
      const cart = await CartService.applyCoupon(req.user.id, req.body.couponCode);
      return ApiResponse.success(res, cart);
    } catch (err) {
      next(err);
    }
  }

  static async removeCoupon(req, res, next) {
    try {
      const cart = await CartService.removeCoupon(req.user.id);
      return ApiResponse.success(res, cart);
    } catch (err) {
      next(err);
    }
  }
}
