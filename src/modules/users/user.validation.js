import Joi from 'joi';

export const updateProfileSchema = {
  body: Joi.object({
    name: Joi.string().min(2).max(100).optional(),
    email: Joi.string().email().optional(),
    avatarUrl: Joi.string().uri().allow(null, '').optional(),
  }),
};
