import { Queue } from 'bullmq';
import { config } from '../config/env.js';
import { logger } from '../config/logger.js';
import { isRedisConnected } from '../config/redis.js';

let orderQueue = null;
let notificationQueue = null;

try {
  const connection = {
    url: config.redisUrl,
  };

  orderQueue = new Queue('order-lifecycle', { connection });
  notificationQueue = new Queue('notifications', { connection });

  orderQueue.on('error', (err) => {
    logger.warn(`BullMQ order queue warning: ${err.message}`);
  });
  notificationQueue.on('error', (err) => {
    logger.warn(`BullMQ notification queue warning: ${err.message}`);
  });
} catch (err) {
  logger.warn(`Could not initialize BullMQ queues: ${err.message}. Using sync direct dispatcher.`);
}

export async function addJob(queueName, jobName, data, options = {}) {
  try {
    if (queueName === 'order-lifecycle' && orderQueue && isRedisConnected) {
      return await orderQueue.add(jobName, data, options);
    }
    if (queueName === 'notifications' && notificationQueue && isRedisConnected) {
      return await notificationQueue.add(jobName, data, options);
    }
  } catch (err) {
    logger.warn(`Queue job add failed (${queueName}/${jobName}): ${err.message}`);
  }
}

export { orderQueue, notificationQueue };
