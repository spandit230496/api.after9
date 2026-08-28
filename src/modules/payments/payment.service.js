import crypto from 'crypto';
import Razorpay from 'razorpay';
import { prisma } from '../../config/db.js';
import { config } from '../../config/env.js';
import { ApiError } from '../../utils/apiError.js';
import { PAYMENT_STATUS } from '../../constants/paymentStatus.js';
import { ORDER_STATUS } from '../../constants/orderStatus.js';
import { eventEmitter, EVENTS } from '../../events/eventEmitter.js';
import { logger } from '../../config/logger.js';

let razorpayInstance = null;
try {
  if (config.razorpay.keyId && config.razorpay.keySecret) {
    razorpayInstance = new Razorpay({
      key_id: config.razorpay.keyId,
      key_secret: config.razorpay.keySecret,
    });
  }
} catch (e) {
  logger.warn(`Razorpay client init warning: ${e.message}`);
}

export class PaymentService {
  static async createPaymentOrder(order) {
    const amountInPaise = Math.round(order.totalAmount * 100);
    let gatewayOrderId = `order_mock_${Date.now()}_${Math.random().toString(36).substring(7)}`;

    if (razorpayInstance && !config.otp.mockEnabled) {
      try {
        const rzpOrder = await razorpayInstance.orders.create({
          amount: amountInPaise,
          currency: 'INR',
          receipt: order.orderNumber,
          payment_capture: 1,
        });
        gatewayOrderId = rzpOrder.id;
      } catch (err) {
        logger.warn(`Razorpay create order API error: ${err.message}. Falling back to mock order.`);
      }
    }

    // Upsert payment record
    const payment = await prisma.payment.create({
      data: {
        orderId: order.id,
        gateway: order.paymentMethod,
        gatewayOrderId,
        amount: order.totalAmount,
        status: PAYMENT_STATUS.PENDING,
      },
    });

    return {
      paymentId: payment.id,
      paymentOrderId: gatewayOrderId,
      amount: amountInPaise,
      currency: 'INR',
      key: config.razorpay.keyId,
      orderNumber: order.orderNumber,
    };
  }

  static async verifyPayment(userId, { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature }) {
    const order = await prisma.order.findFirst({
      where: { id: orderId, userId },
      include: { items: true },
    });

    if (!order) {
      throw ApiError.notFound('Order not found.');
    }

    if (order.paymentStatus === PAYMENT_STATUS.SUCCESS) {
      return { success: true, message: 'Payment already verified.', orderId: order.id };
    }

    // Verify signature
    let isValid = false;
    if (config.otp.mockEnabled && razorpaySignature.startsWith('mock_')) {
      isValid = true;
    } else {
      const generatedSignature = crypto
        .createHmac('sha256', config.razorpay.keySecret)
        .update(`${razorpayOrderId}|${razorpayPaymentId}`)
        .digest('hex');

      isValid = generatedSignature === razorpaySignature;
    }

    if (!isValid) {
      await prisma.payment.updateMany({
        where: { orderId: order.id, gatewayOrderId: razorpayOrderId },
        data: { status: PAYMENT_STATUS.FAILED },
      });
      throw ApiError.badRequest('Invalid payment signature verification failed.', 'PAYMENT_VERIFICATION_FAILED');
    }

    // Mark payment success & order confirmed in transaction
    await prisma.$transaction(async (tx) => {
      await tx.payment.updateMany({
        where: { orderId: order.id },
        data: {
          status: PAYMENT_STATUS.SUCCESS,
          gatewayPaymentId,
          signature: razorpaySignature,
          updatedAt: new Date(),
        },
      });

      await tx.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: PAYMENT_STATUS.SUCCESS,
          status: ORDER_STATUS.CONFIRMED,
        },
      });
    });

    eventEmitter.emit(EVENTS.PAYMENT_SUCCESS, {
      orderId: order.id,
      orderNumber: order.orderNumber,
      userId: order.userId,
      amount: order.totalAmount,
    });

    eventEmitter.emit(EVENTS.ORDER_CONFIRMED, {
      orderId: order.id,
      orderNumber: order.orderNumber,
      userId: order.userId,
      totalAmount: order.totalAmount,
    });

    return {
      success: true,
      message: 'Payment verified and order confirmed successfully.',
      orderId: order.id,
      orderNumber: order.orderNumber,
    };
  }

  static async mockPaymentSuccess(userId, orderId) {
    const order = await prisma.order.findFirst({
      where: { id: orderId, userId },
      include: { items: true },
    });

    if (!order) {
      throw ApiError.notFound('Order not found.');
    }

    const mockPaymentId = `pay_mock_${Date.now()}`;
    const mockSignature = `mock_sig_${Date.now()}`;

    await prisma.$transaction(async (tx) => {
      await tx.payment.updateMany({
        where: { orderId: order.id },
        data: {
          status: PAYMENT_STATUS.SUCCESS,
          gatewayPaymentId: mockPaymentId,
          signature: mockSignature,
          updatedAt: new Date(),
        },
      });

      await tx.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: PAYMENT_STATUS.SUCCESS,
          status: ORDER_STATUS.CONFIRMED,
        },
      });
    });

    eventEmitter.emit(EVENTS.ORDER_CONFIRMED, {
      orderId: order.id,
      orderNumber: order.orderNumber,
      userId: order.userId,
      totalAmount: order.totalAmount,
    });

    return {
      success: true,
      message: 'Mock payment approved successfully.',
      orderId: order.id,
      orderNumber: order.orderNumber,
    };
  }

  static async handleWebhook(signature, body) {
    const expectedSignature = crypto
      .createHmac('sha256', config.razorpay.webhookSecret)
      .update(JSON.stringify(body))
      .digest('hex');

    if (signature !== expectedSignature) {
      throw ApiError.badRequest('Invalid webhook signature');
    }

    const event = body.event;
    logger.info(`Razorpay Webhook received: ${event}`);

    if (event === 'payment.captured') {
      const paymentEntity = body.payload.payment.entity;
      const rzpOrderId = paymentEntity.order_id;

      const payment = await prisma.payment.findFirst({
        where: { gatewayOrderId: rzpOrderId },
        include: { order: true },
      });

      if (payment && payment.status !== PAYMENT_STATUS.SUCCESS) {
        await prisma.$transaction(async (tx) => {
          await tx.payment.update({
            where: { id: payment.id },
            data: {
              status: PAYMENT_STATUS.SUCCESS,
              gatewayPaymentId: paymentEntity.id,
              rawResponse: body,
            },
          });

          await tx.order.update({
            where: { id: payment.orderId },
            data: {
              paymentStatus: PAYMENT_STATUS.SUCCESS,
              status: ORDER_STATUS.CONFIRMED,
            },
          });
        });

        eventEmitter.emit(EVENTS.ORDER_CONFIRMED, {
          orderId: payment.orderId,
          userId: payment.order.userId,
        });
      }
    }

    return { received: true };
  }
}
