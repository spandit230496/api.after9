import { prisma } from '../../config/db.js';
import { ApiError } from '../../utils/apiError.js';

export class AddressService {
  static async listUserAddresses(userId) {
    return await prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  }

  static async createAddress(userId, data) {
    // If setting default, unset others first
    if (data.isDefault) {
      await prisma.address.updateMany({
        where: { userId },
        data: { isDefault: false },
      });
    } else {
      // If this is the user's first address, make it default automatically
      const count = await prisma.address.count({ where: { userId } });
      if (count === 0) {
        data.isDefault = true;
      }
    }

    return await prisma.address.create({
      data: {
        userId,
        ...data,
      },
    });
  }

  static async updateAddress(userId, addressId, data) {
    const address = await prisma.address.findFirst({
      where: { id: addressId, userId },
    });

    if (!address) {
      throw ApiError.notFound('Address not found or does not belong to you.');
    }

    if (data.isDefault) {
      await prisma.address.updateMany({
        where: { userId },
        data: { isDefault: false },
      });
    }

    return await prisma.address.update({
      where: { id: addressId },
      data,
    });
  }

  static async deleteAddress(userId, addressId) {
    const address = await prisma.address.findFirst({
      where: { id: addressId, userId },
    });

    if (!address) {
      throw ApiError.notFound('Address not found or does not belong to you.');
    }

    await prisma.address.delete({
      where: { id: addressId },
    });

    // If deleted address was default, set next available address as default
    if (address.isDefault) {
      const nextAddress = await prisma.address.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });
      if (nextAddress) {
        await prisma.address.update({
          where: { id: nextAddress.id },
          data: { isDefault: true },
        });
      }
    }

    return { message: 'Address deleted successfully.' };
  }
}
