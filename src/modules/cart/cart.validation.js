import Joi from 'joi';

export const addItemToCartSchema = {
  body: Joi.object({
    productVariantId: Joi.string().required().messages({
      'any.required': 'productVariantId is required',
    }),
    quantity: Joi.number().integer().min(1).max(50).default(1),
  }),
};

export const updateCartItemSchema = {
  params: Joi.object({
    itemId: Joi.string().required(),
  }),
  body: Joi.object({
    quantity: Joi.number().integer().min(0).max(50).required(),
  }),
};

export const cartItemParamSchema = {
  params: Joi.object({
    itemId: Joi.string().required(),
  }),
};

export const applyCouponSchema = {
  body: Joi.object({
    couponCode: Joi.string().trim().uppercase().required(),
  }),
};
