import { Router } from 'express';
import { InventoryController } from './inventory.controller.js';
import { optionalAuth } from '../../middleware/auth.middleware.js';

const router = Router();

router.use(optionalAuth);

router.get('/', InventoryController.listInventory);
router.patch('/:productId', InventoryController.updateStock);

export default router;
