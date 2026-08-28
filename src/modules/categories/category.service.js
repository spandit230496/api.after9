import { prisma } from '../../config/db.js';

export class CategoryService {
  static async listCategories() {
    return await prisma.category.findMany({
      where: { isActive: true },
      orderBy: { displayOrder: 'asc' },
      include: {
        _count: {
          select: { products: true },
        },
      },
    });
  }
}
