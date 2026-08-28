import { Router } from 'express';
import { UploadController } from './upload.controller.js';
import { uploadMiddleware } from './upload.service.js';
import { authenticate } from '../../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.post('/', uploadMiddleware.single('file'), UploadController.uploadImage);

export default router;
