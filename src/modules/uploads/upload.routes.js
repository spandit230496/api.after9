import { Router } from 'express';
import { UploadController } from './upload.controller.js';
import { uploadMiddleware } from './upload.service.js';
import { optionalAuth } from '../../middleware/auth.middleware.js';

const router = Router();

router.use(optionalAuth);

// Support both POST /api/v1/uploads and POST /api/v1/uploads/image
router.post('/', uploadMiddleware.single('file'), UploadController.uploadImage);
router.post('/image', uploadMiddleware.single('file'), UploadController.uploadImage);

export default router;
