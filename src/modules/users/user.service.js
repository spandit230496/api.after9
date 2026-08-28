import { prisma } from '../../config/db.js';
import { ApiError } from '../../utils/apiError.js';

export class UserService {
  static async getProfile(userId) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        phone: true,
        name: true,
        email: true,
        role: true,
        avatarUrl: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        addresses: {
          orderBy: { isDefault: 'desc' },
        },
      },
    });

    if (!user) {
      throw ApiError.notFound('User not found.');
    }

    return user;
  }

  static async updateProfile(userId, updateData) {
    if (updateData.email) {
      const existing = await prisma.user.findFirst({
        where: {
          email: updateData.email,
          NOT: { id: userId },
        },
      });
      if (existing) {
        throw ApiError.conflict('This email address is already in use.');
      }
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: {
        id: true,
        phone: true,
        name: true,
        email: true,
        role: true,
        avatarUrl: true,
        updatedAt: true,
      },
    });

    return updatedUser;
  }
}
