import { Router } from 'express';
import { DeliveryController } from './delivery.controller.js';
import { authenticate, authorize } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { ROLES } from '../../constants/roles.js';
import {
  deliveryOrderIdParamSchema,
  updateDeliveryStatusSchema,
  updateLocationSchema,
} from './delivery.validation.js';

const router = Router();

// Restricted to Delivery Partners and Admins
router.use(authenticate);
router.use(authorize(ROLES.DELIVERY_PARTNER, ROLES.ADMIN, ROLES.SUPER_ADMIN));

router.get('/orders', DeliveryController.getOrders);
router.get('/orders/:orderId', validate(deliveryOrderIdParamSchema), DeliveryController.getOrderDetails);
router.post('/orders/:orderId/accept', validate(deliveryOrderIdParamSchema), DeliveryController.acceptOrder);
router.post('/orders/:orderId/reject', validate(deliveryOrderIdParamSchema), DeliveryController.rejectOrder);
router.post('/orders/:orderId/status', validate(updateDeliveryStatusSchema), DeliveryController.updateStatus);
router.post('/location', validate(updateLocationSchema), DeliveryController.updateLocation);

export default router;
