import Joi from 'joi';

export const createPaymentSchema = {
  body: Joi.object({
    orderId: Joi.string().uuid().required(),
  }),
};

export const verifyPaymentSchema = {
  body: Joi.object({
    orderId: Joi.string().uuid().required(),
    razorpayOrderId: Joi.string().required(),
    razorpayPaymentId: Joi.string().required(),
    razorpaySignature: Joi.string().required(),
  }),
};

export const mockPaymentSchema = {
  body: Joi.object({
    orderId: Joi.string().uuid().required(),
  }),
};
