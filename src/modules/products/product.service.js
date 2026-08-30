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
      include: {
        category: true,
        variants: {
          include: { inventories: true },
        },
      },
    });

    if (!product) {
      throw ApiError.notFound('Product not found or currently unavailable.');
    }

    return product;
  }

  /**
   * Create a new Product, Variant, and Zone Inventories in MySQL
   */
  static async createProduct(data) {
    const title = data.title || data.name || 'Untitled Product';
    let slug = data.slug || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    if (!slug) slug = `prod-${Date.now()}`;

    // Ensure unique slug
    const existing = await prisma.product.findUnique({ where: { slug } }).catch(() => null);
    if (existing) {
      slug = `${slug}-${Math.floor(1000 + Math.random() * 9000)}`;
    }

    // Resolve or auto-create Category
    let categoryId = data.categoryId;
    let categoryName = typeof data.category === 'object' ? data.category?.name : data.category;
    if (!categoryId && categoryName) {
      let cat = await prisma.category.findFirst({
        where: {
          OR: [
            { name: categoryName },
            { slug: categoryName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') },
          ],
        },
      }).catch(() => null);

      if (!cat) {
        const catSlug = categoryName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || `cat-${Date.now()}`;
        cat = await prisma.category.create({
          data: {
            name: categoryName,
            slug: catSlug,
            isActive: true,
          },
        }).catch(() => null);
      }
      if (cat) categoryId = cat.id;
    }

    if (!categoryId) {
      let defaultCat = await prisma.category.findFirst().catch(() => null);
      if (!defaultCat) {
        defaultCat = await prisma.category.create({
          data: {
            name: 'General',
            slug: 'general',
            isActive: true,
          },
        }).catch(() => null);
      }
      categoryId = defaultCat?.id || `cat-${Date.now()}`;
    }

    const price = Number(data.price || data.variants?.[0]?.price || 0);
    const mrp = Number(data.mrp || data.variants?.[0]?.mrp || price || 0);
    const sku = data.sku || data.variants?.[0]?.sku || `SKU-${Math.floor(1000 + Math.random() * 9000)}`;
    const unit = data.unit || data.variants?.[0]?.title || '1 Pack';
    const imageUrl = data.imageUrl || data.image || 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=500&auto=format&fit=crop&q=60';
    const stockZone1 = Number(data.stockZone1 ?? 15);
    const stockZone2 = Number(data.stockZone2 ?? 10);

    const createdProduct = await prisma.$transaction(async (tx) => {
      const prod = await tx.product.create({
        data: {
          categoryId,
          title,
          slug,
          description: data.description || '',
          imageUrl,
          images: [imageUrl],
          isNightDrop: Boolean(data.isNightDrop),
          isFeatured: Boolean(data.isFeatured),
          isActive: true,
        },
      });

      const variant = await tx.productVariant.create({
        data: {
          productId: prod.id,
          sku,
          title: unit,
          unit,
          mrp,
          price,
          isActive: true,
        },
      });

      // Ensure service zones exist for inventory allocation
      let zones = await tx.serviceZone.findMany({ take: 2 }).catch(() => []);
      if (zones.length === 0) {
        let city = await tx.city.findFirst().catch(() => null);
        if (!city) {
          city = await tx.city.create({
            data: {
              name: 'Greater Noida',
              slug: 'greater-noida',
              state: 'Uttar Pradesh',
              isActive: true,
            },
          }).catch(() => null);
        }
        if (city) {
          const zone1 = await tx.serviceZone.create({
            data: {
              cityId: city.id,
              name: 'Knowledge Park & Pari Chowk (Zone 1)',
              slug: 'gn-knowledge-park-pari-chowk',
              centerLat: 28.4744,
              centerLng: 77.504,
              radiusKm: 12.0,
              operatingStart: '21:00',
              operatingEnd: '06:00',
              isActive: true,
            },
          }).catch(() => null);
          const zone2 = await tx.serviceZone.create({
            data: {
              cityId: city.id,
              name: 'Alpha & Gamma Sectors (Zone 2)',
              slug: 'gn-alpha-gamma',
              centerLat: 28.467,
              centerLng: 77.513,
              radiusKm: 10.0,
              operatingStart: '21:00',
              operatingEnd: '06:00',
              isActive: true,
            },
          }).catch(() => null);
          zones = [zone1, zone2].filter(Boolean);
        }
      }

      if (zones[0]) {
        await tx.inventory.create({
          data: {
            variantId: variant.id,
            serviceZoneId: zones[0].id,
            quantity: stockZone1,
            reservedQuantity: 0,
          },
        }).catch(() => null);
      }
      if (zones[1]) {
        await tx.inventory.create({
          data: {
            variantId: variant.id,
            serviceZoneId: zones[1].id,
            quantity: stockZone2,
            reservedQuantity: 0,
          },
        }).catch(() => null);
      }

      return prod;
    });

    await this.invalidateProductCache();

    return {
      id: createdProduct.id,
      name: title,
      title,
      slug: createdProduct.slug,
      description: createdProduct.description,
      imageUrl: createdProduct.imageUrl,
      image: createdProduct.imageUrl,
      sku,
      price,
      mrp,
      unit,
      stockZone1,
      stockZone2,
      stock: stockZone1 + stockZone2,
      isNightDrop: createdProduct.isNightDrop,
      isFeatured: createdProduct.isFeatured,
      category: categoryName || 'General',
    };
  }

  /**
   * Update an existing Product in MySQL
   */
  static async updateProduct(id, data) {
    const title = data.title || data.name;
    const price = data.price !== undefined ? Number(data.price) : undefined;
    const mrp = data.mrp !== undefined ? Number(data.mrp) : undefined;
    const unit = data.unit;
    const sku = data.sku;
    const imageUrl = data.imageUrl || data.image;

    const productUpdateData = {};
    if (title) productUpdateData.title = title;
    if (data.description !== undefined) productUpdateData.description = data.description;
    if (imageUrl) {
      productUpdateData.imageUrl = imageUrl;
      productUpdateData.images = [imageUrl];
    }
    if (data.isNightDrop !== undefined) productUpdateData.isNightDrop = Boolean(data.isNightDrop);
    if (data.isFeatured !== undefined) productUpdateData.isFeatured = Boolean(data.isFeatured);

    const updated = await prisma.product.update({
      where: { id },
      data: productUpdateData,
      include: { variants: true },
    });

    if (updated.variants?.[0]) {
      const variantUpdate = {};
      if (price !== undefined) variantUpdate.price = price;
      if (mrp !== undefined) variantUpdate.mrp = mrp;
      if (unit) {
        variantUpdate.unit = unit;
        variantUpdate.title = unit;
      }
      if (sku) variantUpdate.sku = sku;

      if (Object.keys(variantUpdate).length > 0) {
        await prisma.productVariant.update({
          where: { id: updated.variants[0].id },
          data: variantUpdate,
        });
      }
    }

    await this.invalidateProductCache();
    return updated;
  }

  /**
   * Delete Product from MySQL
   */
  static async deleteProduct(id) {
    const deleted = await prisma.product.delete({
      where: { id },
    });
    await this.invalidateProductCache();
    return deleted;
  }
}

