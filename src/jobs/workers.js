import { Worker } from 'bullmq';
import { config } from '../config/env.js';
import { logger } from '../config/logger.js';
import { isRedisConnected } from '../config/redis.js';
import { prisma } from '../config/db.js';
import { ORDER_STATUS } from '../constants/orderStatus.js';
import { eventEmitter, EVENTS } from '../events/eventEmitter.js';

let orderWorker = null;
let notificationWorker = null;

export function initWorkers() {
  if (!isRedisConnected) {
    logger.info('Redis not connected; background workers deferred.');
    return;
  }

  const connection = { url: config.redisUrl };

  try {
    orderWorker = new Worker(
      'order-lifecycle',
      async (job) => {
        logger.info(`Processing background job: ${job.name} (ID: ${job.id})`);
        
        if (job.name === 'auto-cancel-unpaid') {
          const { orderId } = job.data;
          const order = await prisma.order.findUnique({
            where: { id: orderId },
            include: { items: true },
          });

          if (order && order.status === ORDER_STATUS.PENDING && order.paymentStatus === 'PENDING') {
            // Cancel order and release reserved inventory
            await prisma.$transaction(async (tx) => {
              await tx.order.update({
                where: { id: orderId },
                data: {
                  status: ORDER_STATUS.CANCELLED,
                  cancelledReason: 'Payment window expired (15 minutes).',
                },
              });

              for (const item of order.items) {
                await tx.inventory.updateMany({
                  where: {
                    variantId: item.variantId,
                    serviceZoneId: order.serviceZoneId,
                  },
                  data: {
                    reservedQuantity: { decrement: item.quantity },
                  },
                });
              }
            });

            eventEmitter.emit(EVENTS.ORDER_CANCELLED, {
              orderId,
              userId: order.userId,
              reason: 'Payment timeout',
            });
            logger.info(`Order ${order.orderNumber} auto-cancelled due to payment timeout.`);
          }
        }
      },
      { connection }
    );

    orderWorker.on('failed', (job, err) => {
      logger.error(`Job ${job.name} failed: ${err.message}`);
    });
  } catch (err) {
    logger.warn(`Could not start BullMQ workers: ${err.message}`);
  }
}
