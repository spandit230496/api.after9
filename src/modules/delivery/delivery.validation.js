import Joi from 'joi';

export const deliveryOrderIdParamSchema = {
  params: Joi.object({
    orderId: Joi.string().required(),
  }),
};

export const updateDeliveryStatusSchema = {
  params: Joi.object({
    orderId: Joi.string().required(),
  }),
  body: Joi.object({
    status: Joi.string().valid('OUT_FOR_DELIVERY', 'ARRIVED', 'DELIVERED').required(),
  }),
};

export const updateLocationSchema = {
  body: Joi.object({
    latitude: Joi.number().min(-90).max(90).required(),
    longitude: Joi.number().min(-180).max(180).required(),
    orderId: Joi.string().uuid().optional(),
  }),
};
