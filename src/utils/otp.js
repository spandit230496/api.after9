import crypto from 'crypto';
import { config } from '../config/env.js';

export function generateOTP(length = 6) {
  if (config.otp.mockEnabled) {
    return config.otp.mockCode;
  }
  const digits = '0123456789';
  let otp = '';
  const randomBytes = crypto.randomBytes(length);
  for (let i = 0; i < length; i++) {
    otp += digits[randomBytes[i] % 10];
  }
  return otp;
}

export function sanitizePhone(phone) {
  if (!phone) return '';
  let clean = phone.replace(/[\s-]/g, '');
  if (!clean.startsWith('+')) {
    if (clean.length === 10) {
      clean = '+91' + clean;
    } else if (clean.startsWith('91') && clean.length === 12) {
      clean = '+' + clean;
    }
  }
  return clean;
}
