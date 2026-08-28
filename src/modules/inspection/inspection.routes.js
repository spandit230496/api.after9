import { Router } from 'express';
import { InspectionController } from './inspection.controller.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import {
  inspectionOrderIdParamSchema,
  inspectionItemActionParamSchema,
  rejectItemSchema,
} from './inspection.validation.js';

const router = Router();

router.use(authenticate);

router.get('/:orderId/inspection', validate(inspectionOrderIdParamSchema), InspectionController.getInspection);
router.post(
  '/:orderId/inspection/items/:itemId/accept',
  validate(inspectionItemActionParamSchema),
  InspectionController.acceptItem
);
router.post(
  '/:orderId/inspection/items/:itemId/reject',
  validate(rejectItemSchema),
  InspectionController.rejectItem
);
router.post(
  '/:orderId/inspection/complete',
  validate(inspectionOrderIdParamSchema),
  InspectionController.completeInspection
);

export default router;
