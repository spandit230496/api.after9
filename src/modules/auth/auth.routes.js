import { Router } from 'express';
import { AuthController } from './auth.controller.js';
import { validate } from '../../middleware/validate.middleware.js';
import { otpRateLimiter, authRateLimiter } from '../../middleware/rateLimiter.middleware.js';
import { requestOtpSchema, verifyOtpSchema, refreshTokenSchema } from './auth.validation.js';

const router = Router();

router.post('/signup', otpRateLimiter, AuthController.signup);
router.post('/request-otp', otpRateLimiter, validate(requestOtpSchema), AuthController.requestOtp);
router.post('/verify-otp', authRateLimiter, validate(verifyOtpSchema), AuthController.verifyOtp);
router.post('/refresh-token', validate(refreshTokenSchema), AuthController.refreshToken);
router.post('/logout', AuthController.logout);

export default router;
