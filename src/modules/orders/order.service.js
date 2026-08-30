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
  static async createOrder(userId, body, idempotencyKey = null) {
    const {
      addressId,
      items: rawItems,
      total,
      subtotal: rawSubtotal,
      deliveryFee: rawDeliveryFee,
      tip = 0,
      discount = 0,
      sector,
      paymentMethod = 'ONLINE',
      couponCode,
      notes,
    } = body;

    // 1. Resolve User
    let activeUserId = userId;
    if (!activeUserId) {
      let defaultUser = await prisma.user.findFirst({ where: { role: 'CUSTOMER' } });
      if (!defaultUser) {
        defaultUser = await prisma.user.create({
          data: {
            phone: '+919876543210',
            name: 'Midnight Owl',
            email: 'owl@after9.dev',
            role: 'CUSTOMER',
          },
        });
      }
      activeUserId = defaultUser.id;
    }

    // 2. Resolve Service Zone
    let zone = await prisma.serviceZone.findFirst({ where: { isActive: true } });
    if (!zone) {
      let city = await prisma.city.findFirst();
      if (!city) {
        city = await prisma.city.create({
          data: { name: 'Greater Noida', slug: 'greater-noida', state: 'Uttar Pradesh' },
        });
      }
      zone = await prisma.serviceZone.create({
        data: {
          cityId: city.id,
          name: 'Greater Noida Central Zone',
          slug: 'greater-noida-zone-1',
          centerLat: 28.4744,
          centerLng: 77.504,
          radiusKm: 15,
          operatingStart: '21:00',
          operatingEnd: '06:00',
        },
      });
    }
    const serviceZoneId = zone.id;

    // 3. Resolve Address
    let address = null;
    if (addressId) {
      address = await prisma.address.findUnique({ where: { id: addressId } }).catch(() => null);
    }
    if (!address) {
      address = await prisma.address.findFirst({ where: { userId: activeUserId } });
      if (!address) {
        address = await prisma.address.create({
          data: {
            userId: activeUserId,
            label: 'Night Delivery Address',
            addressLine1: sector || 'Pari Chowk Central Hub',
            city: 'Greater Noida',
            pincode: '201310',
            latitude: 28.4744,
            longitude: 77.504,
            isDefault: true,
          },
        });
      }
    }

    // 4. Resolve Order Items
    let orderItemsData = [];
    let subtotalCalc = 0;

    if (rawItems && Array.isArray(rawItems) && rawItems.length > 0) {
      // Direct checkout from frontend
      for (const item of rawItems) {
        const qty = Number(item.quantity || 1);
        const itemPrice = Number(item.price || item.unitPrice || 99);
        const lineTotal = itemPrice * qty;
        subtotalCalc += lineTotal;

        // Try to link to real ProductVariant in MySQL
        let variant = null;
        if (item.selectedVariant?.id || item.variantId) {
          variant = await prisma.productVariant.findUnique({
            where: { id: item.selectedVariant?.id || item.variantId },
          }).catch(() => null);
        }

        if (!variant) {
          variant = await prisma.productVariant.findFirst({
            where: {
              OR: [
                { id: item.id },
                { sku: item.sku || '' },
                { title: item.name || item.title || '' },
              ],
            },
          }).catch(() => null);
        }

        // If no variant in DB, find any variant or create a fallback product & variant
        if (!variant) {
          let category = await prisma.category.findFirst();
          if (!category) {
            category = await prisma.category.create({
              data: { name: 'Late Night Essentials', slug: 'late-night-essentials' },
            });
          }

          const fallbackProduct = await prisma.product.create({
            data: {
              title: item.name || item.title || 'Night Drop Item',
              slug: `product-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              categoryId: category.id,
              imageUrl: item.imageUrl || item.image || 'https://images.unsplash.com/photo-1541781774459-bb2af2f05b55?auto=format&fit=crop&w=600&q=80',
            },
          });

          variant = await prisma.productVariant.create({
            data: {
              productId: fallbackProduct.id,
              sku: `SKU-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              title: item.selectedVariant?.title || 'Standard',
              unit: item.unit || '1 unit',
              price: itemPrice,
              mrp: item.mrp || itemPrice,
            },
          });

          await prisma.inventory.create({
            data: {
              variantId: variant.id,
              serviceZoneId,
              quantity: 100,
              reservedQuantity: 0,
            },
          });
        }

        orderItemsData.push({
          variantId: variant.id,
          title: item.name || item.title || variant.title,
          unit: item.unit || variant.unit || '1 unit',
          unitPrice: itemPrice,
          quantity: qty,
          totalPrice: lineTotal,
        });
      }
    } else {
      // Cart-based checkout from DB
      const cart = await CartService.getOrCreateCart(activeUserId);
      if (!cart.items || cart.items.length === 0) {
        throw ApiError.badRequest('Your cart is empty. Add products before placing an order.', 'EMPTY_CART');
      }

      const cartData = await prisma.cart.findUnique({
        where: { userId: activeUserId },
        include: {
          items: {
            include: {
              variant: { include: { product: true } },
            },
          },
        },
      });

      for (const item of cartData.items) {
        const lineTotal = item.variant.price * item.quantity;
        subtotalCalc += lineTotal;
        orderItemsData.push({
          variantId: item.variantId,
          title: `${item.variant.product.title} (${item.variant.title})`,
          unit: item.variant.unit,
          unitPrice: item.variant.price,
          quantity: item.quantity,
          totalPrice: lineTotal,
        });
      }

      // Clear the user's DB cart
      await prisma.cartItem.deleteMany({ where: { cartId: cartData.id } }).catch(() => {});
    }

    const calculatedSubtotal = rawSubtotal !== undefined ? Number(rawSubtotal) : subtotalCalc;
    const calculatedDeliveryFee = rawDeliveryFee !== undefined ? Number(rawDeliveryFee) : (calculatedSubtotal >= 199 ? 0 : 29);
    const calculatedDiscount = Number(discount || 0);
    const calculatedTotal = total !== undefined ? Number(total) : Math.max(0, calculatedSubtotal + calculatedDeliveryFee + Number(tip) - calculatedDiscount);

    const orderNumber = `A9-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;

    // 5. Transaction: Create Order, Inspection, Payment
    const createdOrder = await prisma.$transaction(async (tx) => {
      const order = await tx.order.create({
        data: {
          orderNumber,
          userId: activeUserId,
          serviceZoneId,
          addressId: address.id,
          status: ORDER_STATUS.CONFIRMED,
          paymentMethod: String(paymentMethod).toUpperCase().includes('COD') ? PAYMENT_METHODS.COD : PAYMENT_METHODS.ONLINE,
          paymentStatus: PAYMENT_STATUS.SUCCESS,
          subtotal: calculatedSubtotal,
          discount: calculatedDiscount,
          deliveryFee: calculatedDeliveryFee,
          tax: 0,
          totalAmount: calculatedTotal,
          couponCode: couponCode || null,
          idempotencyKey,
          notes,
          items: {
            create: orderItemsData,
          },
        },
        include: {
          items: true,
          address: true,
          serviceZone: true,
        },
      });

      // Create Doorstep Open-Box Inspection record
      await tx.inspection.create({
        data: {
          orderId: order.id,
          status: 'PENDING',
          items: {
            create: order.items.map((it) => ({
              orderItemId: it.id,
              status: 'PENDING',
            })),
          },
        },
      });

      // Create Payment record
      await tx.payment.create({
        data: {
          orderId: order.id,
          amount: order.totalAmount,
          status: PAYMENT_STATUS.SUCCESS,
          gateway: String(paymentMethod).toUpperCase().includes('COD') ? PAYMENT_METHODS.COD : PAYMENT_METHODS.ONLINE,
          gatewayPaymentId: `TXN-${Date.now()}`,
        },
      });

      return order;
    });

    // 6. Emit real-time events for Live Admin Dashboard and Sockets
    try {
      eventEmitter.emit(EVENTS.ORDER_CONFIRMED, {
        orderId: createdOrder.id,
        orderNumber: createdOrder.orderNumber,
        userId: createdOrder.userId,
        totalAmount: createdOrder.totalAmount,
      });
    } catch (e) {
      // Non-blocking
    }

    return createdOrder;
  }

  static async listUserOrders(userId, page = 1, limit = 50, status = null, role = 'CUSTOMER') {
    const skip = (page - 1) * limit;
    const where = {};
    if (role === 'CUSTOMER' && userId) {
      where.userId = userId;
    }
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
          user: { select: { id: true, name: true, phone: true, email: true } },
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
