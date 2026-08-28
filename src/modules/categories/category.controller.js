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
      const created = await prisma.category.create({ data: req.body });
      return ApiResponse.created(res, created);
    } catch (err) {
      next(err);
    }
  }

  static async updateCategory(req, res, next) {
    try {
      const updated = await prisma.category.update({
        where: { id: req.params.id },
        data: req.body,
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
