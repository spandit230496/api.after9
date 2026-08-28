import { v2 as cloudinary } from 'cloudinary';
import { config } from './env.js';
import { logger } from './logger.js';

// Configure Cloudinary SDK
cloudinary.config({
  cloud_name: config.cloudinary.cloudName,
  api_key: config.cloudinary.apiKey,
  api_secret: config.cloudinary.apiSecret,
  secure: true,
});

export const isCloudinaryConfigured = Boolean(
  config.cloudinary.cloudName && config.cloudinary.apiKey && config.cloudinary.apiSecret
);

if (isCloudinaryConfigured) {
  logger.info(`☁️ Cloudinary configured successfully for cloud: ${config.cloudinary.cloudName}`);
} else {
  logger.warn('☁️ Cloudinary credentials not fully set. Using local file storage as fallback.');
}

export { cloudinary };
