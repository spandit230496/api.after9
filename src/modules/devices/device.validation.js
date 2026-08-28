import Joi from 'joi';

export const registerDeviceSchema = {
  body: Joi.object({
    platform: Joi.string().valid('ANDROID', 'IOS', 'WEB').required(),
    pushToken: Joi.string().required(),
  }),
};
