import rateLimit from 'express-rate-limit';
import { ApiResponse } from '../utils/apiResponse.js';

export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'production' ? 1000 : 10000,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    // Skip rate limiter for local dev and admin requests
    return process.env.NODE_ENV !== 'production' || req.path.startsWith('/admin');
  },
  handler: (req, res) => {
    return ApiResponse.error(res, 'RATE_LIMIT_EXCEEDED', 'Too many requests from this IP, please try again later.', null, 429);
  },
});

export const otpRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: process.env.NODE_ENV === 'production' ? 10 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV !== 'production',
  handler: (req, res) => {
    return ApiResponse.error(res, 'OTP_RATE_LIMIT_EXCEEDED', 'Too many OTP requests. Please wait a minute before trying again.', null, 429);
  },
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 50 : 500,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV !== 'production',
  handler: (req, res) => {
    return ApiResponse.error(res, 'AUTH_RATE_LIMIT_EXCEEDED', 'Too many authentication attempts. Please try again later.', null, 429);
  },
});
