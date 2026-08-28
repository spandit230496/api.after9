import { prisma } from '../../config/db.js';

export class DeviceService {
  static async registerDevice(userId, platform, pushToken) {
    const device = await prisma.device.upsert({
      where: {
        userId_pushToken: {
          userId,
          pushToken,
        },
      },
      update: {
        platform,
        isActive: true,
        updatedAt: new Date(),
      },
      create: {
        userId,
        platform,
        pushToken,
        isActive: true,
      },
    });

    return device;
  }
}
