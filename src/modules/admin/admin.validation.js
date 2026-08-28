import Joi from 'joi';

export const updateOrderStatusSchema = {
  params: Joi.object({
    id: Joi.string().required(),
  }),
  body: Joi.object({
    status: Joi.string()
      .valid('CONFIRMED', 'PACKED', 'ASSIGNED', 'OUT_FOR_DELIVERY', 'ARRIVED', 'DELIVERED', 'CANCELLED', 'RETURNED')
      .required(),
  }),
};

export const assignRiderSchema = {
  params: Joi.object({
    id: Joi.string().required(),
  }),
  body: Joi.object({
    partnerId: Joi.string().uuid().required(),
  }),
};

export const createProductSchema = {
  body: Joi.object({
    categoryId: Joi.string().uuid().required(),
    title: Joi.string().min(2).max(150).required(),
    slug: Joi.string().min(2).max(150).required(),
    description: Joi.string().allow('', null).optional(),
    imageUrl: Joi.string().uri().required(),
    images: Joi.array().items(Joi.string().uri()).default([]),
    isNightDrop: Joi.boolean().default(false),
    isFeatured: Joi.boolean().default(false),
    variants: Joi.array()
      .items(
        Joi.object({
          sku: Joi.string().required(),
          title: Joi.string().required(),
          unit: Joi.string().allow('', null).optional(),
          mrp: Joi.number().positive().required(),
          price: Joi.number().positive().required(),
          initialStock: Joi.number().integer().min(0).default(50),
          serviceZoneId: Joi.string().uuid().optional(),
        })
      )
      .min(1)
      .required(),
  }),
};

export const adjustInventorySchema = {
  body: Joi.object({
    variantId: Joi.string().uuid().required(),
    serviceZoneId: Joi.string().uuid().required(),
    quantity: Joi.number().integer().min(0).required(),
  }),
};

export const createCouponSchema = {
  body: Joi.object({
    code: Joi.string().uppercase().min(3).max(20).required(),
    description: Joi.string().allow('', null).optional(),
    discountType: Joi.string().valid('PERCENTAGE', 'FLAT').required(),
    discountValue: Joi.number().positive().required(),
    minOrderAmount: Joi.number().min(0).default(0),
    maxDiscount: Joi.number().positive().allow(null).optional(),
  }),
};
