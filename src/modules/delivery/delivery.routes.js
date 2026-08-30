import { Router } from 'express';
import { DeliveryController } from './delivery.controller.js';
import { authenticate, authorize } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { ROLES } from '../../constants/roles.js';
import { prisma } from '../../config/db.js';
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

// Admin Fleet Endpoints
router.get('/partners', async (req, res, next) => {
  try {
    const riders = await prisma.user.findMany({
      where: { role: 'DELIVERY_PARTNER', isActive: true },
      select: {
        id: true,
        name: true,
        phone: true,
        avatarUrl: true,
        deliveryAssignments: {
          where: { status: { in: ['ASSIGNED', 'ACCEPTED', 'ARRIVED'] } },
          include: { order: { select: { id: true, orderNumber: true, status: true } } },
        },
      },
    });
    return res.json({ success: true, data: riders });
  } catch (err) {
    next(err);
  }
});

router.post('/assignments', async (req, res, next) => {
  try {
    const { orderId, riderId, partnerId } = req.body;
    const pId = partnerId || riderId;
    const assignment = await prisma.deliveryAssignment.create({
      data: {
        orderId,
        partnerId: pId,
        status: 'ASSIGNED',
      },
    });
    await prisma.order.update({
      where: { id: orderId },
      data: { status: 'ASSIGNED' },
    });
    return res.json({ success: true, data: assignment });
  } catch (err) {
    next(err);
  }
});

export default router;
