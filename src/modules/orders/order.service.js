import { prisma } from '../../config/db.js';
import { ApiError } from '../../utils/apiError.js';
import { CartService } from '../cart/cart.service.js';
import { ServiceZoneService } from '../service-zones/zone.service.js';
import { ORDER_STATUS } from '../../constants/orderStatus.js';
import { PAYMENT_METHODS, PAYMENT_STATUS } from '../../constants/paymentStatus.js';
import { eventEmitter, EVENTS } from '../../events/eventEmitter.js';
import { addJob } from '../../jobs/queue.js';
import { PaymentService } from '../payments/payment.service.js';

export class OrderService {
  static async createOrder(userId, { addressId, paymentMethod = 'ONLINE', couponCode, notes }, idempotencyKey = null) {
    // 1. Fetch address
    const address = await prisma.address.findFirst({
      where: { id: addressId, userId },
    });

    if (!address) {
      throw ApiError.notFound('Delivery address not found.');
    }

    // 2. Check serviceability for the address coordinates
    const serviceCheck = await ServiceZoneService.checkServiceability(
      address.latitude,
      address.longitude
    );

    if (!serviceCheck.serviceable) {
      throw ApiError.badRequest(
        'The selected address is outside our late-night service area in Greater Noida.',
        'ZONE_NOT_SERVICEABLE'
      );
    }

    const serviceZoneId = serviceCheck.serviceZone.id;

    // 3. Fetch user's cart
    const cart = await CartService.getOrCreateCart(userId);
    if (!cart.items || cart.items.length === 0) {
      throw ApiError.badRequest('Your cart is empty. Add products before placing an order.', 'EMPTY_CART');
    }

    // Recalculate with optional override coupon
    const cartData = await prisma.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: {
            variant: {
              include: { product: true },
            },
          },
        },
      },
    });

    if (couponCode) {
      cartData.couponCode = couponCode;
    }
    const breakdownData = await CartService.calculateCartBreakdown(cartData);
    const { subtotal, discount, deliveryFee, tax, finalAmount } = breakdownData.breakdown;

    const orderNumber = `A9-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;

    // 4. Atomically reserve inventory and create order
    const createdOrder = await prisma.$transaction(async (tx) => {
      // Check & reserve inventory for each variant
      for (const item of cartData.items) {
        const inv = await tx.inventory.findUnique({
          where: {
            variantId_serviceZoneId: {
              variantId: item.variantId,
              serviceZoneId,
            },
          },
        });

        if (!inv) {
          throw ApiError.badRequest(
            `Product "${item.variant.product.title}" is out of stock in this zone.`
          );
        }

        const available = inv.quantity - inv.reservedQuantity;
        if (available < item.quantity) {
          throw ApiError.badRequest(
            `Insufficient stock for "${item.variant.product.title}". Only ${available} units available.`
          );
        }

        await tx.inventory.update({
          where: { id: inv.id },
          data: {
            reservedQuantity: { increment: item.quantity },
          },
        });
      }

      const initialStatus = paymentMethod === PAYMENT_METHODS.COD ? ORDER_STATUS.CONFIRMED : ORDER_STATUS.PENDING;
      const initialPaymentStatus = paymentMethod === PAYMENT_METHODS.COD ? PAYMENT_STATUS.PENDING : PAYMENT_STATUS.PENDING;

      const order = await tx.order.create({
        data: {
          orderNumber,
          userId,
          serviceZoneId,
          addressId,
          status: initialStatus,
          paymentMethod,
          paymentStatus: initialPaymentStatus,
          subtotal,
          discount,
          deliveryFee,
          tax,
          totalAmount: finalAmount,
          couponCode: breakdownData.appliedCoupon?.code || null,
          idempotencyKey,
          notes,
          items: {
            create: cartData.items.map((item) => ({
              variantId: item.variantId,
              title: `${item.variant.product.title} (${item.variant.title})`,
              unit: item.variant.unit,
              unitPrice: item.variant.price,
              quantity: item.quantity,
              totalPrice: item.variant.price * item.quantity,
            })),
          },
        },
        include: {
          items: true,
          address: true,
          serviceZone: true,
        },
      });

      // Clear the user's cart
      await tx.cartItem.deleteMany({ where: { cartId: cartData.id } });
      await tx.cart.update({
        where: { id: cartData.id },
        data: { couponCode: null },
      });

      return order;
    });

    // 5. Payment Initiation
    let paymentData = null;
    if (paymentMethod === PAYMENT_METHODS.ONLINE || paymentMethod === PAYMENT_METHODS.MOCK) {
      paymentData = await PaymentService.createPaymentOrder(createdOrder);
    }

    // 6. Schedule auto-cancellation after 15 mins if unpaid
    if (paymentMethod === PAYMENT_METHODS.ONLINE) {
      addJob('order-lifecycle', 'auto-cancel-unpaid', { orderId: createdOrder.id }, {
        delay: 15 * 60 * 1000,
      });
    }

    // 7. Fire initial event
    if (createdOrder.status === ORDER_STATUS.CONFIRMED) {
      eventEmitter.emit(EVENTS.ORDER_CONFIRMED, {
        orderId: createdOrder.id,
        orderNumber: createdOrder.orderNumber,
        userId: createdOrder.userId,
        totalAmount: createdOrder.totalAmount,
      });
    } else {
      eventEmitter.emit(EVENTS.ORDER_CREATED, {
        orderId: createdOrder.id,
        orderNumber: createdOrder.orderNumber,
        userId: createdOrder.userId,
      });
    }

    return {
      order: createdOrder,
      payment: paymentData,
    };
  }

  static async listUserOrders(userId, page = 1, limit = 20, status = null) {
    const skip = (page - 1) * limit;
    const where = { userId };
    if (status) where.status = status;

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          items: true,
          address: true,
          serviceZone: true,
          deliveryAssignments: {
            include: { partner: { select: { id: true, name: true, phone: true } } },
          },
          inspection: true,
        },
      }),
      prisma.order.count({ where }),
    ]);

    return {
      orders,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  static async getOrderById(orderId, userId = null, role = 'CUSTOMER') {
    const where = { id: orderId };
    if (role === 'CUSTOMER' && userId) {
      where.userId = userId;
    }

    const order = await prisma.order.findFirst({
      where,
      include: {
        items: {
          include: {
            inspectionItem: true,
            variant: {
              include: { product: true },
            },
          },
        },
        address: true,
        serviceZone: true,
        payments: true,
        deliveryAssignments: {
          include: {
            partner: {
              select: { id: true, name: true, phone: true, avatarUrl: true },
            },
          },
        },
        inspection: {
          include: {
            items: true,
          },
        },
      },
    });

    if (!order) {
      throw ApiError.notFound('Order not found or unauthorized.');
    }

    return order;
  }

  static async cancelOrder(userId, orderId, reason) {
    const order = await prisma.order.findFirst({
      where: { id: orderId, userId },
      include: { items: true },
    });

    if (!order) {
      throw ApiError.notFound('Order not found.');
    }

    if (![ORDER_STATUS.PENDING, ORDER_STATUS.CONFIRMED].includes(order.status)) {
      throw ApiError.badRequest(
        `Order cannot be cancelled in status "${order.status}". It is already being processed or dispatched.`,
        'ORDER_NOT_CANCELLABLE'
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: orderId },
        data: {
          status: ORDER_STATUS.CANCELLED,
          cancelledReason: reason,
        },
      });

      // Release reserved inventory
      for (const item of order.items) {
        await tx.inventory.updateMany({
          where: {
            variantId: item.variantId,
            serviceZoneId: order.serviceZoneId,
          },
          data: {
            reservedQuantity: { decrement: item.quantity },
          },
        });
      }
    });

    eventEmitter.emit(EVENTS.ORDER_CANCELLED, {
      orderId,
      orderNumber: order.orderNumber,
      userId: order.userId,
      reason,
    });

    return { message: 'Order cancelled successfully and reserved inventory released.' };
  }
}
