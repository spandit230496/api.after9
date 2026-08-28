import Joi from 'joi';

export const requestOtpSchema = {
  body: Joi.object({
    phone: Joi.string()
      .pattern(/^\+?[1-9]\d{9,14}$/)
      .required()
      .messages({
        'string.pattern.base': 'Please provide a valid phone number with country code (e.g. +919876543210)',
        'any.required': 'Phone number is required',
      }),
  }),
};

export const verifyOtpSchema = {
  body: Joi.object({
    phone: Joi.string()
      .pattern(/^\+?[1-9]\d{9,14}$/)
      .required(),
    otp: Joi.string().length(6).required().messages({
      'string.length': 'OTP must be a 6-digit number',
      'any.required': 'OTP is required',
    }),
  }),
};

export const refreshTokenSchema = {
  body: Joi.object({
    refreshToken: Joi.string().required().messages({
      'any.required': 'Refresh token is required',
    }),
  }),
};
