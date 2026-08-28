import { cacheService } from '../config/redis.js';
import { logger } from '../config/logger.js';

export function idempotencyMiddleware(ttlSeconds = 86400) {
  return async (req, res, next) => {
    const idempotencyKey = req.headers['idempotency-key'] || req.headers['x-idempotency-key'];

    if (!idempotencyKey) {
      return next();
    }

    const cacheKey = `idempotency:${req.user?.id || 'anon'}:${idempotencyKey}`;

    try {
      const cached = await cacheService.get(cacheKey);
      if (cached) {
        logger.info(`Idempotent replay served for key: ${idempotencyKey}`);
        const parsed = JSON.parse(cached);
        return res.status(parsed.status).json(parsed.body);
      }

      // Intercept res.json to cache response
      const originalJson = res.json.bind(res);
      res.json = (body) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          cacheService.set(
            cacheKey,
            JSON.stringify({
              status: res.statusCode,
              body,
            }),
            ttlSeconds
          ).catch((e) => {
            logger.warn(`Failed to store idempotency response: ${e.message}`);
          });
        }
        return originalJson(body);
      };

      next();
    } catch (err) {
      logger.warn(`Idempotency middleware error: ${err.message}. Continuing request.`);
      next();
    }
  };
}
