import Joi from 'joi';

export const createOrderSchema = {
  body: Joi.object({
    addressId: Joi.string().allow('', null).optional(),
    items: Joi.array().optional(),
    total: Joi.number().optional(),
    subtotal: Joi.number().optional(),
    deliveryFee: Joi.number().optional(),
    tip: Joi.number().optional(),
    discount: Joi.number().optional(),
    sector: Joi.string().allow('', null).optional(),
    paymentMethod: Joi.string().allow('', null).default('ONLINE'),
    couponCode: Joi.string().allow('', null).optional(),
    notes: Joi.string().max(250).allow('', null).optional(),
  }),
};

export const listOrdersSchema = {
  query: Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(50).default(20),
    status: Joi.string().optional(),
  }),
};

export const orderIdParamSchema = {
  params: Joi.object({
    id: Joi.string().required(),
  }),
};

export const cancelOrderSchema = {
  params: Joi.object({
    id: Joi.string().required(),
  }),
  body: Joi.object({
    reason: Joi.string().min(3).max(250).required(),
  }),
};
