import Joi from 'joi';

export const listProductsSchema = {
  query: Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),
    category: Joi.string().optional(),
    serviceZoneId: Joi.string().uuid().optional(),
    isNightDrop: Joi.boolean().optional(),
    isFeatured: Joi.boolean().optional(),
    search: Joi.string().allow('', null).optional(),
    sort: Joi.string().valid('price_asc', 'price_desc', 'newest', 'popular').default('newest'),
  }),
};

export const searchProductsSchema = {
  query: Joi.object({
    q: Joi.string().min(1).required(),
    serviceZoneId: Joi.string().uuid().optional(),
    limit: Joi.number().integer().min(1).max(50).default(20),
  }),
};

export const productIdParamSchema = {
  params: Joi.object({
    id: Joi.string().required(),
  }),
};
