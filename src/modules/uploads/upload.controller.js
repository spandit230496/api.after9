import { UploadService } from './upload.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';
import { ApiError } from '../../utils/apiError.js';

export class UploadController {
  static async uploadImage(req, res, next) {
    try {
      if (!req.file) {
        throw ApiError.badRequest('Please upload an image file under the field "file".');
      }

      const result = await UploadService.uploadImage(req, req.file);

      return ApiResponse.created(res, {
        url: result.url,
        publicId: result.publicId,
        provider: result.provider,
        format: result.format,
        width: result.width,
        height: result.height,
        size: result.size,
        originalName: result.originalName || req.file.originalname,
      });
    } catch (err) {
      next(err);
    }
  }
}
