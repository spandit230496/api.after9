import { Router } from 'express';
import { AdminController } from './admin.controller.js';
import { authenticate, authorize } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { ROLES } from '../../constants/roles.js';
import { prisma } from '../../config/db.js';
import {
  updateOrderStatusSchema,
  assignRiderSchema,
  createProductSchema,
  adjustInventorySchema,
  createCouponSchema,
} from './admin.validation.js';

const router = Router();

// Guard for Admin & Super Admin
router.use(authenticate);
router.use(authorize(ROLES.ADMIN, ROLES.SUPER_ADMIN, ROLES.FULFILLMENT_OPERATOR));

// Dashboard & Stats
router.get('/metrics', AdminController.getStats);
router.get('/dashboard/stats', AdminController.getStats);

// Orders & Fulfillment
router.get('/orders', AdminController.listOrders);
router.patch('/orders/:id/status', validate(updateOrderStatusSchema), AdminController.updateStatus);
router.post('/orders/:id/assign-rider', validate(assignRiderSchema), AdminController.assignRider);
router.get('/riders', AdminController.listRiders);

// Commerce & Products
router.post('/products', validate(createProductSchema), AdminController.createProduct);
router.post('/inventory/adjust', validate(adjustInventorySchema), AdminController.adjustInventory);
router.get('/coupons', async (req, res, next) => {
  try {
    const coupons = await prisma.coupon.findMany();
    return res.json({ success: true, data: coupons });
  } catch (err) {
    next(err);
  }
});
router.post('/coupons', validate(createCouponSchema), AdminController.createCoupon);

// Audit & Telemetry
router.get('/audit-logs', (req, res) => {
  res.json({
    success: true,
    data: [
      { id: 'log-1', timestamp: '02:14:02 AM', user: 'Ops Officer (AD)', action: 'DISPATCH_RIDER', details: 'Assigned Rider Vikram Singh to Order #A9-4821', severity: 'SUCCESS' },
      { id: 'log-2', timestamp: '02:08:15 AM', user: 'System Worker', action: 'INVENTORY_REORDER_ALERT', details: 'Doritos Sizzlin Hot Nachos below safety threshold (8 units)', severity: 'WARN' },
      { id: 'log-3', timestamp: '01:54:33 AM', user: 'Ops Officer (AD)', action: 'INSTANT_REFUND_ISSUED', details: 'Open-Box UPI reversal ₹56 credited for Inspection #INSP-899', severity: 'SUCCESS' },
    ],
  });
});

router.get('/analytics/hourly', (req, res) => {
  res.json({
    success: true,
    data: [
      { time: '9 PM', orders: 12, revenue: 3840, slaSpeed: 11.2 },
      { time: '10 PM', orders: 28, revenue: 9120, slaSpeed: 10.4 },
      { time: '11 PM', orders: 45, revenue: 15400, slaSpeed: 9.8 },
      { time: '12 AM', orders: 62, revenue: 21800, slaSpeed: 9.2 },
      { time: '1 AM', orders: 78, revenue: 28450, slaSpeed: 8.9 },
      { time: '2 AM', orders: 54, revenue: 18900, slaSpeed: 9.5 },
      { time: '3 AM', orders: 38, revenue: 13200, slaSpeed: 10.1 },
      { time: '4 AM', orders: 22, revenue: 7600, slaSpeed: 10.8 },
      { time: '5 AM', orders: 14, revenue: 4900, slaSpeed: 11.5 },
    ],
  });
});

export default router;
