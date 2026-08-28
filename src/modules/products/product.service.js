import { prisma } from '../../config/db.js';
import { cacheService } from '../../config/redis.js';
import { FuzzySearch } from '../../utils/fuzzySearch.js';
import { ElasticsearchService } from '../../services/elasticsearch.service.js';
import { ApiError } from '../../utils/apiError.js';
import { logger } from '../../config/logger.js';

export class ProductService {
  /**
   * List products with Elasticsearch & Caching
   */
  static async listProducts({
    page = 1,
    limit = 50,
    category,
    serviceZoneId,
    isNightDrop,
    isFeatured,
    search,
    sort = 'newest',
  }) {
    const cacheKey = `cache:products:${page}:${limit}:${category || 'all'}:${serviceZoneId || 'all'}:${isNightDrop ?? 'all'}:${isFeatured ?? 'all'}:${search || 'none'}:${sort}`;

    // 1. Check Cache Layer
    try {
      const cached = await cacheService.get(cacheKey);
      if (cached) {
        return typeof cached === 'string' ? JSON.parse(cached) : cached;
      }
    } catch (e) {}

    // 2. If search query is provided, attempt Elasticsearch DSL query first
    if (search && search.trim()) {
      const esResults = await ElasticsearchService.searchProducts(search, {
        category,
        isNightDrop,
        limit: Number(limit),
      });

      if (esResults && esResults.length > 0) {
        const result = {
          products: esResults,
          meta: {
            page: Number(page),
            limit: Number(limit),
            total: esResults.length,
            totalPages: 1,
            engine: 'elasticsearch',
          },
        };
        try {
          await cacheService.set(cacheKey, result, 60);
        } catch (e) {}
        return result;
      }
    }

    const where = {
      isActive: true,
    };

    if (category && category !== 'all' && category !== 'ALL') {
      where.category = {
        OR: [{ slug: category }, { id: category }],
      };
    }

    if (typeof isNightDrop === 'boolean') {
      where.isNightDrop = isNightDrop;
    }

    if (typeof isFeatured === 'boolean') {
      where.isFeatured = isFeatured;
    }

    let orderBy = [{ createdAt: 'desc' }];
    if (sort === 'popular') {
      orderBy = [{ isFeatured: 'desc' }, { createdAt: 'desc' }];
    }

    // Fetch from database / memory store
    let products = await prisma.product.findMany({
      where,
      orderBy,
      include: {
        category: { select: { id: true, name: true, slug: true } },
        variants: {
          where: { isActive: true },
          include: {
            inventories: serviceZoneId ? { where: { serviceZoneId } } : true,
          },
        },
      },
    });

    // Format products
    let formatted = products.map((p) => {
      const defaultVariant = p.variants?.[0] || null;
      let totalStock = p.stock || 0;
      if (defaultVariant && defaultVariant.inventories) {
        totalStock = defaultVariant.inventories.reduce(
          (acc, inv) => acc + (inv.quantity - (inv.reservedQuantity || 0)),
          0
        );
      }

      return {
        id: p.id,
        title: p.title || p.name,
        name: p.title || p.name,
        slug: p.slug,
        description: p.description,
        imageUrl: p.imageUrl || p.image,
        images: p.images || [p.imageUrl || p.image],
        isNightDrop: p.isNightDrop,
        isFeatured: p.isFeatured,
        category: p.category,
        mrp: p.mrp || (defaultVariant ? defaultVariant.mrp : 0),
        price: p.price || (defaultVariant ? defaultVariant.price : 0),
        available: totalStock > 0,
        stock: totalStock,
        stockZone1: p.stockZone1 || Math.ceil(totalStock / 2),
        stockZone2: p.stockZone2 || Math.floor(totalStock / 2),
        tags: p.tags || [],
        variants: p.variants || [],
      };
    });

    // 3. Apply Fuzzy Typo-Tolerant Search
    if (search && search.trim()) {
      formatted = FuzzySearch.search(formatted, search);
    }

    const total = formatted.length;
    const skip = (page - 1) * limit;
    const paginated = formatted.slice(skip, skip + limit);

    const result = {
      products: paginated,
      meta: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / limit) || 1,
        engine: 'fuzzy-fast-match',
      },
    };

    // 4. Cache response for 60 seconds
    try {
      await cacheService.set(cacheKey, result, 60);
    } catch (e) {}

    return result;
  }

  /**
   * Search endpoint
   */
  static async searchProducts(query, serviceZoneId = null, limit = 20) {
    return await this.listProducts({
      search: query,
      serviceZoneId,
      limit,
      page: 1,
    });
  }

  /**
   * Invalidate product caches when items are added, updated, or removed
   */
  static async invalidateProductCache() {
    try {
      const keys = await cacheService.keys('cache:products:*');
      for (const k of keys) {
        await cacheService.del(k);
      }
    } catch (e) {
      logger.warn(`Cache invalidation error: ${e.message}`);
    }
  }

  static async getProductByIdOrSlug(idOrSlug, serviceZoneId = null) {
    const product = await prisma.product.findFirst({
      where: {
        OR: [{ id: idOrSlug }, { slug: idOrSlug }],
        isActive: true,
      },
    });

    if (!product) {
      throw ApiError.notFound('Product not found or currently unavailable.');
    }

    return product;
  }
}
