import { PaymentService } from './payment.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';
import { prisma } from '../../config/db.js';
import { ApiError } from '../../utils/apiError.js';

export class PaymentController {
  static async createPayment(req, res, next) {
    try {
      const order = await prisma.order.findFirst({
        where: { id: req.body.orderId, userId: req.user.id },
      });
      if (!order) throw ApiError.notFound('Order not found.');

      const payment = await PaymentService.createPaymentOrder(order);
      return ApiResponse.success(res, payment);
    } catch (err) {
      next(err);
    }
  }

  static async verifyPayment(req, res, next) {
    try {
      const result = await PaymentService.verifyPayment(req.user.id, req.body);
      return ApiResponse.success(res, result);
    } catch (err) {
      next(err);
    }
  }

  static async mockSuccess(req, res, next) {
    try {
      const result = await PaymentService.mockPaymentSuccess(req.user.id, req.body.orderId);
      return ApiResponse.success(res, result);
    } catch (err) {
      next(err);
    }
  }

  static async webhook(req, res, next) {
    try {
      const signature = req.headers['x-razorpay-signature'];
      const result = await PaymentService.handleWebhook(signature, req.body);
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
}
