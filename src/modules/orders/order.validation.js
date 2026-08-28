import Joi from 'joi';

export const createOrderSchema = {
  body: Joi.object({
    addressId: Joi.string().uuid().required(),
    paymentMethod: Joi.string().valid('ONLINE', 'COD', 'MOCK').default('ONLINE'),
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
