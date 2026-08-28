import { Router } from 'express';
import { PaymentController } from './payment.controller.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import {
  createPaymentSchema,
  verifyPaymentSchema,
  mockPaymentSchema,
} from './payment.validation.js';

const router = Router();

// Webhook endpoint (Raw body or verified without auth header)
router.post('/webhook', PaymentController.webhook);

// Protected routes
router.use(authenticate);

router.post('/create', validate(createPaymentSchema), PaymentController.createPayment);
router.post('/verify', validate(verifyPaymentSchema), PaymentController.verifyPayment);
router.post('/mock-success', validate(mockPaymentSchema), PaymentController.mockSuccess);

export default router;
