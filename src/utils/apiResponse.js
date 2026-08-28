export class ApiResponse {
  static success(res, data = {}, meta = null, statusCode = 200) {
    const response = {
      success: true,
      data,
    };
    if (meta) {
      response.meta = meta;
    }
    return res.status(statusCode).json(response);
  }

  static created(res, data = {}, meta = null) {
    return this.success(res, data, meta, 201);
  }

  static error(res, code = 'INTERNAL_ERROR', message = 'An unexpected error occurred.', details = null, statusCode = 500) {
    const response = {
      success: false,
      error: {
        code,
        message,
      },
    };
    if (details) {
      response.error.details = details;
    }
    return res.status(statusCode).json(response);
  }
}
