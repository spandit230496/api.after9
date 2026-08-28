import { ApiError } from '../utils/apiError.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { logger } from '../config/logger.js';
import { config } from '../config/env.js';

export function errorHandler(err, req, res, next) {
  let { statusCode, code, message, details } = err;

  // Handle specific known error types
  if (!(err instanceof ApiError)) {
    // Prisma errors
    if (err.code === 'P2002') {
      statusCode = 409;
      code = 'RESOURCE_ALREADY_EXISTS';
      message = 'A unique constraint violation occurred.';
      details = err.meta;
    } else if (err.code === 'P2025') {
      statusCode = 404;
      code = 'RESOURCE_NOT_FOUND';
      message = 'The requested record was not found.';
    } else if (err.name === 'ValidationError') {
      statusCode = 422;
      code = 'VALIDATION_ERROR';
      message = err.message;
    } else if (err.type === 'entity.parse.failed') {
      statusCode = 400;
      code = 'INVALID_JSON_BODY';
      message = 'Malformed JSON payload received in request.';
    } else {
      statusCode = statusCode || 500;
      code = code || 'INTERNAL_SERVER_ERROR';
      message = config.isProduction ? 'An unexpected internal server error occurred.' : err.message;
    }
  }

  // Log error
  if (statusCode >= 500) {
    logger.error(`[${req.method}] ${req.originalUrl} - ${err.message}`, { stack: err.stack });
  } else {
    logger.warn(`[${req.method}] ${req.originalUrl} - ${statusCode} ${code}: ${err.message}`);
  }

  return ApiResponse.error(res, code, message, details, statusCode);
}

export function notFoundHandler(req, res) {
  return ApiResponse.error(
    res,
    'ROUTE_NOT_FOUND',
    `Cannot ${req.method} ${req.originalUrl} - Endpoint does not exist.`,
    null,
    404
  );
}
