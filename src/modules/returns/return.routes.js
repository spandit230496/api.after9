import { Router } from 'express';
import { ReturnController } from './return.controller.js';
import { authenticate } from '../../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/', ReturnController.listReturns);
router.get('/:orderId', ReturnController.getReturn);

export default router;
