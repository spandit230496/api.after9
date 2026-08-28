import Joi from 'joi';

export const createAddressSchema = {
  body: Joi.object({
    label: Joi.string().valid('Home', 'Work', 'Hostel', 'Other').default('Home'),
    addressLine1: Joi.string().required(),
    addressLine2: Joi.string().allow('', null).optional(),
    landmark: Joi.string().allow('', null).optional(),
    city: Joi.string().default('Greater Noida'),
    pincode: Joi.string().required(),
    latitude: Joi.number().required(),
    longitude: Joi.number().required(),
    isDefault: Joi.boolean().default(false),
  }),
};

export const updateAddressSchema = {
  params: Joi.object({
    id: Joi.string().uuid().required(),
  }),
  body: Joi.object({
    label: Joi.string().valid('Home', 'Work', 'Hostel', 'Other').optional(),
    addressLine1: Joi.string().optional(),
    addressLine2: Joi.string().allow('', null).optional(),
    landmark: Joi.string().allow('', null).optional(),
    city: Joi.string().optional(),
    pincode: Joi.string().optional(),
    latitude: Joi.number().optional(),
    longitude: Joi.number().optional(),
    isDefault: Joi.boolean().optional(),
  }),
};

export const addressIdParamSchema = {
  params: Joi.object({
    id: Joi.string().uuid().required(),
  }),
};
