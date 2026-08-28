import Redis from 'ioredis';
import { config } from './env.js';
import { logger } from './logger.js';

class InMemoryCache {
  constructor() {
    this.store = new Map();
    this.timeouts = new Map();
  }

  async get(key) {
    return this.store.get(key) || null;
  }

  async set(key, value, mode, duration) {
    this.store.set(key, value);
    if (this.timeouts.has(key)) {
      clearTimeout(this.timeouts.get(key));
    }
    if (mode === 'EX' && duration) {
      const timeout = setTimeout(() => {
        this.store.delete(key);
        this.timeouts.delete(key);
      }, duration * 1000);
      this.timeouts.set(key, timeout);
    }
    return 'OK';
  }

  async setex(key, seconds, value) {
    return this.set(key, value, 'EX', seconds);
  }

  async del(key) {
    if (this.timeouts.has(key)) {
      clearTimeout(this.timeouts.get(key));
      this.timeouts.delete(key);
    }
    const existed = this.store.has(key);
    this.store.delete(key);
    return existed ? 1 : 0;
  }

  async exists(key) {
    return this.store.has(key) ? 1 : 0;
  }

  async keys(pattern) {
    const allKeys = Array.from(this.store.keys());
    if (!pattern || pattern === '*') return allKeys;
    const regex = new RegExp(`^${pattern.replace(/\*/g, '.*')}$`);
    return allKeys.filter((k) => regex.test(k));
  }
}

let redisClient;
let isRedisConnected = false;
const inMemoryFallback = new InMemoryCache();

try {
  redisClient = new Redis(config.redisUrl, {
    maxRetriesPerRequest: 1,
    retryStrategy(times) {
      if (times > 3) {
        return null; // Stop retrying if not found, use in-memory fallback
      }
      return Math.min(times * 100, 1000);
    },
    lazyConnect: true,
  });

  redisClient.on('connect', () => {
    isRedisConnected = true;
    logger.info('Connected to Redis');
  });

  redisClient.on('error', (err) => {
    isRedisConnected = false;
    logger.warn(`Redis connection failed (${err.message}). Using fast in-memory fallback store.`);
  });

  // Attempt initial connect in background
  redisClient.connect().catch((err) => {
    logger.warn(`Redis initial connect warning: ${err.message}. InMemory store active.`);
  });
} catch (e) {
  logger.warn(`Could not create Redis client: ${e.message}. Using in-memory fallback.`);
  redisClient = inMemoryFallback;
}

// Wrapper ensuring transparent caching and operations
export const cacheService = {
  async get(key) {
    try {
      if (isRedisConnected && redisClient?.status === 'ready') {
        return await redisClient.get(key);
      }
    } catch (e) {
      logger.warn(`Redis get error: ${e.message}`);
    }
    return await inMemoryFallback.get(key);
  },

  async set(key, value, expirySeconds = null) {
    const stringVal = typeof value === 'object' ? JSON.stringify(value) : String(value);
    try {
      if (isRedisConnected && redisClient?.status === 'ready') {
        if (expirySeconds) {
          return await redisClient.set(key, stringVal, 'EX', expirySeconds);
        }
        return await redisClient.set(key, stringVal);
      }
    } catch (e) {
      logger.warn(`Redis set error: ${e.message}`);
    }
    return await inMemoryFallback.set(key, stringVal, 'EX', expirySeconds);
  },

  async del(key) {
    try {
      if (isRedisConnected && redisClient?.status === 'ready') {
        await redisClient.del(key);
      }
    } catch (e) {
      logger.warn(`Redis del error: ${e.message}`);
    }
    return await inMemoryFallback.del(key);
  },

  async exists(key) {
    try {
      if (isRedisConnected && redisClient?.status === 'ready') {
        const res = await redisClient.exists(key);
        return res === 1;
      }
    } catch (e) {
      logger.warn(`Redis exists error: ${e.message}`);
    }
    return await inMemoryFallback.exists(key);
  },
};

export { redisClient, isRedisConnected };
