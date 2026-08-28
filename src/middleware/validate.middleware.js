import { ApiError } from '../utils/apiError.js';

export function validate(schema) {
  return (req, res, next) => {
    const toValidate = {};
    if (schema.body) toValidate.body = req.body;
    if (schema.query) toValidate.query = req.query;
    if (schema.params) toValidate.params = req.params;

    for (const key of Object.keys(toValidate)) {
      if (schema[key]) {
        const { error, value } = schema[key].validate(toValidate[key], {
          abortEarly: false,
          stripUnknown: true,
        });

        if (error) {
          const details = error.details.map((d) => ({
            field: d.path.join('.'),
            message: d.message.replace(/['"]/g, ''),
          }));
          return next(ApiError.unprocessable('Request validation failed', 'VALIDATION_FAILED', details));
        }

        // Replace with validated & sanitized value
        req[key] = value;
      }
    }

    next();
  };
}
