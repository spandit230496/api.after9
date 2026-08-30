import { ProductService } from './product.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';
import { prisma } from '../../config/db.js';

export class ProductController {
  static async listProducts(req, res, next) {
    try {
      const { page, limit, category, serviceZoneId, isNightDrop, isFeatured, search, sort } = req.query;
      const result = await ProductService.listProducts({
        page: page ? parseInt(page, 10) : 1,
        limit: limit ? parseInt(limit, 10) : 100,
        category,
        serviceZoneId,
        isNightDrop: isNightDrop !== undefined ? isNightDrop === 'true' || isNightDrop === true : undefined,
        isFeatured: isFeatured !== undefined ? isFeatured === 'true' || isFeatured === true : undefined,
        search,
        sort,
      });

      return ApiResponse.success(res, result.products, result.meta);
    } catch (err) {
      next(err);
    }
  }

  static async searchProducts(req, res, next) {
    try {
      const { q, serviceZoneId, limit } = req.query;
      const result = await ProductService.searchProducts(
        q,
        serviceZoneId,
        limit ? parseInt(limit, 10) : 20
      );
      return ApiResponse.success(res, result.products, result.meta);
    } catch (err) {
      next(err);
    }
  }

  static async getProductById(req, res, next) {
    try {
      const { serviceZoneId } = req.query;
      const product = await ProductService.getProductByIdOrSlug(req.params.id, serviceZoneId);
      return ApiResponse.success(res, product);
    } catch (err) {
      next(err);
    }
  }

  static async createProduct(req, res, next) {
    try {
      const created = await ProductService.createProduct(req.body);
      return ApiResponse.created(res, created);
    } catch (err) {
      next(err);
    }
  }

  static async updateProduct(req, res, next) {
    try {
      const updated = await ProductService.updateProduct(req.params.id, req.body);
      return ApiResponse.success(res, updated);
    } catch (err) {
      next(err);
    }
  }

  static async deleteProduct(req, res, next) {
    try {
      const deleted = await ProductService.deleteProduct(req.params.id);
      return ApiResponse.success(res, deleted);
    } catch (err) {
      next(err);
    }
  }
}
