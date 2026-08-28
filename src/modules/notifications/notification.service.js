import { prisma } from '../../config/db.js';
import { logger } from '../../config/logger.js';
import { eventEmitter, EVENTS } from '../../events/eventEmitter.js';

export class NotificationService {
  static async sendPushToUser(userId, { title, body, data = {} }) {
    try {
      const devices = await prisma.device.findMany({
        where: { userId, isActive: true },
      });

      if (devices.length === 0) {
        logger.debug(`[NOTIFICATION] User ${userId} has no registered push devices.`);
        return { sent: 0 };
      }

      logger.info(
        `[NOTIFICATION] Dispatching push to ${devices.length} device(s) for user ${userId}: "${title}" - ${body}`
      );

      // In development / mock mode, log output; extensible to Firebase FCM / Expo SDK
      for (const device of devices) {
        logger.info(` -> [${device.platform}] Push Token: ${device.pushToken} | ${title}: ${body}`);
      }

      return { sent: devices.length };
    } catch (err) {
      logger.error(`Failed to send push notification: ${err.message}`);
    }
  }

  static initEventListeners() {
    eventEmitter.on(EVENTS.ORDER_CONFIRMED, async (data) => {
      await NotificationService.sendPushToUser(data.userId, {
        title: '🌙 Order Confirmed!',
        body: `Your AFTER 9 order #${data.orderNumber || ''} is confirmed and is being packed.`,
        data,
      });
    });

    eventEmitter.on(EVENTS.ORDER_ASSIGNED, async (data) => {
      await NotificationService.sendPushToUser(data.userId, {
        title: '⚡ Rider Assigned!',
        body: 'A delivery partner has been assigned to bring your midnight craving.',
        data,
      });
    });

    eventEmitter.on(EVENTS.ORDER_OUT_FOR_DELIVERY, async (data) => {
      await NotificationService.sendPushToUser(data.userId, {
        title: '🛵 Out for Delivery!',
        body: 'Your order is on the way at breakneck speed.',
        data,
      });
    });

    eventEmitter.on(EVENTS.ORDER_ARRIVED, async (data) => {
      await NotificationService.sendPushToUser(data.userId, {
        title: '📦 Delivery Arrived - Open & Inspect!',
        body: 'Your rider is at your doorstep. Open your box and inspect your items before accepting.',
        data,
      });
    });

    eventEmitter.on(EVENTS.INSPECTION_COMPLETED, async (data) => {
      if (data.rejectedCount > 0) {
        await NotificationService.sendPushToUser(data.userId, {
          title: '🔄 Return & Refund Processed',
          body: `Open-box inspection completed. ${data.rejectedCount} item(s) returned. Refund/adjustment calculated.`,
          data,
        });
      } else {
        await NotificationService.sendPushToUser(data.userId, {
          title: '🎉 Order Completed!',
          body: 'All items accepted! Enjoy your midnight treats.',
          data,
        });
      }
    });
  }
}
