import { Router } from 'express';
import { OrderController } from './order.controller.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { idempotencyMiddleware } from '../../middleware/idempotency.middleware.js';
import {
  createOrderSchema,
  listOrdersSchema,
  orderIdParamSchema,
  cancelOrderSchema,
} from './order.validation.js';

const router = Router();

router.use(authenticate);

router.post('/', idempotencyMiddleware(86400), validate(createOrderSchema), OrderController.createOrder);
router.get('/', validate(listOrdersSchema), OrderController.listOrders);
router.get('/:id', validate(orderIdParamSchema), OrderController.getOrderById);
router.patch('/:id/status', OrderController.updateStatus);
router.post('/:id/cancel', validate(cancelOrderSchema), OrderController.cancelOrder);

export default router;
