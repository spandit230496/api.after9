import { Router } from 'express';
import { ServiceZoneController } from './zone.controller.js';
import { validate } from '../../middleware/validate.middleware.js';
import { checkServiceabilitySchema } from './zone.validation.js';

const router = Router();

router.post('/check', validate(checkServiceabilitySchema), ServiceZoneController.checkServiceability);
router.get('/', ServiceZoneController.listZones);
router.post('/', ServiceZoneController.createZone);

export default router;
