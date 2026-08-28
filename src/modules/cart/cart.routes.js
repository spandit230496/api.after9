import { Router } from 'express';
import { CartController } from './cart.controller.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import {
  addItemToCartSchema,
  updateCartItemSchema,
  cartItemParamSchema,
  applyCouponSchema,
} from './cart.validation.js';

const router = Router();

router.use(authenticate);

router.get('/', CartController.getCart);
router.post('/items', validate(addItemToCartSchema), CartController.addItem);
router.patch('/items/:itemId', validate(updateCartItemSchema), CartController.updateItem);
router.delete('/items/:itemId', validate(cartItemParamSchema), CartController.removeItem);
router.delete('/', CartController.clearCart);

router.post('/coupon', validate(applyCouponSchema), CartController.applyCoupon);
router.delete('/coupon', CartController.removeCoupon);

export default router;
