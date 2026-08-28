import { Router } from 'express';
import { DeviceController } from './device.controller.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { registerDeviceSchema } from './device.validation.js';

const router = Router();

router.use(authenticate);

router.post('/', validate(registerDeviceSchema), DeviceController.registerDevice);

export default router;
