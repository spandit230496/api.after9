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

  static async listUsers(role = null) {
    const where = {};
    if (role) where.role = role;
    return await prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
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
        _count: { select: { orders: true } },
      },
    });
  }

  static async createUser(userData) {
    return await prisma.user.create({
      data: {
        phone: userData.phone || `+91${Math.floor(6000000000 + Math.random() * 3999999999)}`,
        name: userData.name || 'New Customer',
        email: userData.email || null,
        role: userData.role || 'CUSTOMER',
        isActive: userData.isActive !== undefined ? Boolean(userData.isActive) : true,
      },
    });
  }

  static async updateUserById(userId, updateData) {
    return await prisma.user.update({
      where: { id: userId },
      data: updateData,
    });
  }
}
