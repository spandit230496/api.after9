import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { config } from '../../config/env.js';
import { cloudinary, isCloudinaryConfigured } from '../../config/cloudinary.js';
import { ApiError } from '../../utils/apiError.js';
import { logger } from '../../config/logger.js';

// Ensure local upload directory exists as fallback
if (!fs.existsSync(config.upload.dir)) {
  fs.mkdirSync(config.upload.dir, { recursive: true });
}

// Memory storage for direct Cloudinary streaming buffer
const memoryStorage = multer.memoryStorage();

// Disk storage for local fallback
const diskStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, config.upload.dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, `after9-${uniqueSuffix}`);
  },
});

const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'];
  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(ApiError.badRequest('Invalid file format. Only JPEG, PNG, WEBP, and GIF images are allowed.'));
  }
};

export const uploadMiddleware = multer({
  storage: isCloudinaryConfigured ? memoryStorage : diskStorage,
  limits: {
    fileSize: config.upload.maxFileSizeMb * 1024 * 1024,
  },
  fileFilter,
});

export class UploadService {
  /**
   * Upload an image buffer directly to Cloudinary or fallback to local disk URL
   */
  static async uploadImage(req, file) {
    if (isCloudinaryConfigured && file.buffer) {
      try {
        const cloudinaryResult = await new Promise((resolve, reject) => {
          const uploadStream = cloudinary.uploader.upload_stream(
            {
              folder: config.cloudinary.folder,
              resource_type: 'image',
              format: 'webp',
              transformation: [{ quality: 'auto:good' }, { fetch_format: 'auto' }],
            },
            (error, result) => {
              if (error) return reject(error);
              resolve({
                url: result.secure_url,
                publicId: result.public_id,
                format: result.format,
                width: result.width,
                height: result.height,
                bytes: result.bytes,
                provider: 'cloudinary',
              });
            }
          );

          uploadStream.end(file.buffer);
        });

        return cloudinaryResult;
      } catch (err) {
        logger.warn(`Cloudinary upload failed (${err.message}). Gracefully saving to local static storage instead.`);
      }
    }

    // Local Disk Fallback
    const host = req.get('host') || `localhost:${config.port || 5000}`;
    const protocol = req.protocol || 'http';
    const filename = file.filename || `after9-${Date.now()}${path.extname(file.originalname || '.jpg')}`;

    // If memory storage was active, write buffer to local uploads directory
    if (file.buffer) {
      const diskPath = path.join(config.upload.dir, filename);
      fs.writeFileSync(diskPath, file.buffer);
    }

    const fileUrl = `${protocol}://${host}/uploads/${filename}`;
    return {
      url: fileUrl,
      filename,
      originalName: file.originalname || filename,
      mimeType: file.mimetype || 'image/jpeg',
      size: file.size || file.buffer?.length || 0,
      provider: 'local',
    };
  }

  static getFileUrl(req, filename) {
    const host = req.get('host');
    const protocol = req.protocol;
    return `${protocol}://${host}/uploads/${filename}`;
  }
}
