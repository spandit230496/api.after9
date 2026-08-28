import { prisma } from '../../config/db.js';
import { ApiError } from '../../utils/apiError.js';

export class CartService {
  static async getOrCreateCart(userId) {
    let cart = await prisma.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: {
            variant: {
              include: {
                product: {
                  select: { id: true, title: true, imageUrl: true, slug: true, isNightDrop: true },
                },
              },
            },
          },
        },
      },
    });

    if (!cart) {
      cart = await prisma.cart.create({
        data: { userId },
        include: {
          items: {
            include: {
              variant: {
                include: {
                  product: {
                    select: { id: true, title: true, imageUrl: true, slug: true, isNightDrop: true },
                  },
                },
              },
            },
          },
        },
      });
    }

    return this.calculateCartBreakdown(cart);
  }

  static async addItem(userId, variantId, quantity = 1) {
    const variant = await prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { product: true },
    });

    if (!variant || !variant.isActive || !variant.product.isActive) {
      throw ApiError.notFound('Product variant is unavailable.');
    }

    let cart = await prisma.cart.findUnique({
      where: { userId },
    });

    if (!cart) {
      cart = await prisma.cart.create({ data: { userId } });
    }

    // Check existing item in cart
    const existingItem = await prisma.cartItem.findUnique({
      where: {
        cartId_variantId: {
          cartId: cart.id,
          variantId,
        },
      },
    });

    if (existingItem) {
      await prisma.cartItem.update({
        where: { id: existingItem.id },
        data: { quantity: existingItem.quantity + quantity },
      });
    } else {
      await prisma.cartItem.create({
        data: {
          cartId: cart.id,
          variantId,
          quantity,
        },
      });
    }

    return await this.getOrCreateCart(userId);
  }

  static async updateItemQuantity(userId, itemId, quantity) {
    const cart = await prisma.cart.findUnique({ where: { userId } });
    if (!cart) throw ApiError.notFound('Cart not found.');

    const cartItem = await prisma.cartItem.findFirst({
      where: { id: itemId, cartId: cart.id },
    });

    if (!cartItem) throw ApiError.notFound('Cart item not found.');

    if (quantity <= 0) {
      await prisma.cartItem.delete({ where: { id: itemId } });
    } else {
      await prisma.cartItem.update({
        where: { id: itemId },
        data: { quantity },
      });
    }

    return await this.getOrCreateCart(userId);
  }

  static async removeItem(userId, itemId) {
    const cart = await prisma.cart.findUnique({ where: { userId } });
    if (!cart) throw ApiError.notFound('Cart not found.');

    await prisma.cartItem.deleteMany({
      where: { id: itemId, cartId: cart.id },
    });

    return await this.getOrCreateCart(userId);
  }

  static async clearCart(userId) {
    const cart = await prisma.cart.findUnique({ where: { userId } });
    if (cart) {
      await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
      await prisma.cart.update({
        where: { id: cart.id },
        data: { couponCode: null },
      });
    }
    return await this.getOrCreateCart(userId);
  }

  static async applyCoupon(userId, couponCode) {
    const coupon = await prisma.coupon.findUnique({
      where: { code: couponCode },
    });

    if (!coupon || !coupon.isActive) {
      throw ApiError.badRequest('Invalid or expired coupon code.', 'INVALID_COUPON');
    }

    const cart = await prisma.cart.findUnique({ where: { userId } });
    if (!cart) throw ApiError.notFound('Cart not found.');

    await prisma.cart.update({
      where: { id: cart.id },
      data: { couponCode: coupon.code },
    });

    return await this.getOrCreateCart(userId);
  }

  static async removeCoupon(userId) {
    const cart = await prisma.cart.findUnique({ where: { userId } });
    if (cart) {
      await prisma.cart.update({
        where: { id: cart.id },
        data: { couponCode: null },
      });
    }
    return await this.getOrCreateCart(userId);
  }

  static async calculateCartBreakdown(cart) {
    let subtotal = 0;
    const formattedItems = [];

    for (const item of cart.items || []) {
      const itemTotal = item.variant.price * item.quantity;
      subtotal += itemTotal;

      formattedItems.push({
        id: item.id,
        variantId: item.variantId,
        productTitle: item.variant.product.title,
        variantTitle: item.variant.title,
        unit: item.variant.unit,
        imageUrl: item.variant.product.imageUrl,
        price: item.variant.price,
        mrp: item.variant.mrp,
        quantity: item.quantity,
        totalPrice: itemTotal,
      });
    }

    // Coupon discount computation
    let discount = 0;
    let appliedCoupon = null;

    if (cart.couponCode && subtotal > 0) {
      const coupon = await prisma.coupon.findUnique({
        where: { code: cart.couponCode, isActive: true },
      });

      if (coupon && subtotal >= coupon.minOrderAmount) {
        if (coupon.discountType === 'PERCENTAGE') {
          discount = (subtotal * coupon.discountValue) / 100;
          if (coupon.maxDiscount && discount > coupon.maxDiscount) {
            discount = coupon.maxDiscount;
          }
        } else {
          discount = Math.min(coupon.discountValue, subtotal);
        }
        appliedCoupon = {
          code: coupon.code,
          description: coupon.description,
          discountAmount: Math.round(discount * 100) / 100,
        };
      }
    }

    // Delivery Fee: Free above Rs. 199, else Rs. 29 for late-night delivery
    const deliveryFee = subtotal === 0 || subtotal >= 199 ? 0 : 29;

    // GST/Tax: 5% on discounted subtotal
    const taxableAmount = Math.max(0, subtotal - discount);
    const tax = Math.round(taxableAmount * 0.05 * 100) / 100;

    const finalAmount = Math.max(0, Math.round((taxableAmount + deliveryFee + tax) * 100) / 100);

    return {
      id: cart.id,
      items: formattedItems,
      totalItems: formattedItems.reduce((acc, i) => acc + i.quantity, 0),
      breakdown: {
        subtotal: Math.round(subtotal * 100) / 100,
        discount: Math.round(discount * 100) / 100,
        deliveryFee,
        tax,
        finalAmount,
      },
      appliedCoupon,
    };
  }
}
