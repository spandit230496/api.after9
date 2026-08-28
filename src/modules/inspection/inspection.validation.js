import Joi from 'joi';

export const inspectionOrderIdParamSchema = {
  params: Joi.object({
    orderId: Joi.string().required(),
  }),
};

export const inspectionItemActionParamSchema = {
  params: Joi.object({
    orderId: Joi.string().required(),
    itemId: Joi.string().required(),
  }),
};

export const rejectItemSchema = {
  params: Joi.object({
    orderId: Joi.string().required(),
    itemId: Joi.string().required(),
  }),
  body: Joi.object({
    reason: Joi.string()
      .valid('DAMAGED', 'EXPIRED', 'WRONG_ITEM', 'MISSING_SEAL', 'NOT_NEEDED', 'OTHER')
      .required(),
    notes: Joi.string().max(250).allow('', null).optional(),
    evidenceImageUrl: Joi.string().uri().allow('', null).optional(),
  }),
};
