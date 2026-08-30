import { CategoryService } from './category.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';
import { prisma } from '../../config/db.js';

export class CategoryController {
  static async listCategories(req, res, next) {
    try {
      const categories = await CategoryService.listCategories();
      return ApiResponse.success(res, categories);
    } catch (err) {
      next(err);
    }
  }

  static async createCategory(req, res, next) {
    try {
      const name = req.body.name || 'New Category';
      let slug = req.body.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      if (!slug) slug = `cat-${Date.now()}`;

      // Check unique slug
      const existing = await prisma.category.findUnique({ where: { slug } }).catch(() => null);
      if (existing) {
        slug = `${slug}-${Math.floor(1000 + Math.random() * 9000)}`;
      }

      const created = await prisma.category.create({
        data: {
          name,
          slug,
          description: req.body.description || req.body.subtitle || null,
          imageUrl: req.body.imageUrl || null,
          isActive: req.body.isActive !== undefined ? Boolean(req.body.isActive) : true,
          displayOrder: Number(req.body.displayOrder || 0),
        },
      });

      return ApiResponse.created(res, {
        ...created,
        icon: req.body.icon || '🛍️',
        badge: req.body.badge || 'Live Stock',
        itemCount: '0 SKUs',
      });
    } catch (err) {
      next(err);
    }
  }

  static async updateCategory(req, res, next) {
    try {
      const updateData = {};
      if (req.body.name) updateData.name = req.body.name;
      if (req.body.slug) updateData.slug = req.body.slug;
      if (req.body.description !== undefined) updateData.description = req.body.description;
      if (req.body.imageUrl !== undefined) updateData.imageUrl = req.body.imageUrl;
      if (req.body.isActive !== undefined) updateData.isActive = Boolean(req.body.isActive);

      const updated = await prisma.category.update({
        where: { id: req.params.id },
        data: updateData,
      });
      return ApiResponse.success(res, updated);
    } catch (err) {
      next(err);
    }
  }

  static async deleteCategory(req, res, next) {
    try {
      const deleted = await prisma.category.delete({
        where: { id: req.params.id },
      });
      return ApiResponse.success(res, deleted);
    } catch (err) {
      next(err);
    }
  }
}
