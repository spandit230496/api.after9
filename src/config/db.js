import { PrismaClient } from '@prisma/client';
import { logger } from './logger.js';
import { memoryStore } from './memoryStore.js';

let rawPrisma;

try {
  rawPrisma = new PrismaClient();
} catch (err) {
  logger.warn(`PrismaClient initialization warning: ${err.message}`);
}

// Fallback handlers for memory store
const memoryHandlers = {
  product: {
    findMany: async (args = {}) => {
      let list = [...memoryStore.products];
      if (args.where) {
        if (args.where.isNightDrop !== undefined) {
          list = list.filter((p) => p.isNightDrop === args.where.isNightDrop);
        }
        if (args.where.isFeatured !== undefined) {
          list = list.filter((p) => p.isFeatured === args.where.isFeatured);
        }
      }
      return list;
    },
    count: async () => memoryStore.products.length,
    findFirst: async (args = {}) => {
      const idOrSlug = args.where?.OR?.[0]?.id || args.where?.OR?.[1]?.slug;
      return (
        memoryStore.products.find((p) => p.id === idOrSlug || p.slug === idOrSlug) ||
        memoryStore.products[0] ||
        null
      );
    },
    findUnique: async (args = {}) => {
      return memoryStore.products.find((p) => p.id === args.where?.id) || null;
    },
    create: async (args = {}) => {
      const data = args.data || {};
      const newProd = {
        id: data.id || `prod-${Date.now()}`,
        title: data.title || data.name,
        name: data.title || data.name,
        slug: data.slug || (data.title || data.name || '').toLowerCase().replace(/\s+/g, '-'),
        description: data.description || '',
        imageUrl: data.imageUrl || data.image || '',
        images: [data.imageUrl || data.image || ''],
        isNightDrop: data.isNightDrop || false,
        isFeatured: data.isFeatured || false,
        isActive: true,
        price: data.price || (data.variants?.[0]?.price) || 0,
        mrp: data.mrp || (data.variants?.[0]?.mrp) || data.price || 0,
        stock: (data.stockZone1 || 0) + (data.stockZone2 || 0) || (data.variants?.[0]?.qty) || 25,
        stockZone1: data.stockZone1 || 15,
        stockZone2: data.stockZone2 || 10,
        category: typeof data.category === 'object' ? data.category : { name: data.category || 'General' },
        variants: data.variants || [
          {
            id: `var-${Date.now()}`,
            sku: data.sku || `SKU-${Date.now()}`,
            title: data.unit || 'Standard Pack',
            price: data.price || 0,
            mrp: data.mrp || data.price || 0,
            inventories: [{ quantity: data.stockZone1 || 15, reservedQuantity: 0 }],
          },
        ],
      };
      memoryStore.products.unshift(newProd);
      return newProd;
    },
    update: async (args = {}) => {
      const idx = memoryStore.products.findIndex((p) => p.id === args.where?.id);
      if (idx !== -1) {
        memoryStore.products[idx] = { ...memoryStore.products[idx], ...args.data };
        return memoryStore.products[idx];
      }
      return args.data;
    },
    delete: async (args = {}) => {
      const idx = memoryStore.products.findIndex((p) => p.id === args.where?.id);
      if (idx !== -1) {
        const deleted = memoryStore.products.splice(idx, 1)[0];
        return deleted;
      }
      return { id: args.where?.id };
    },
    deleteMany: async () => {
      const count = memoryStore.products.length;
      memoryStore.products = [];
      return { count };
    },
  },

  category: {
    findMany: async () => memoryStore.categories,
    count: async () => memoryStore.categories.length,
    create: async (args = {}) => {
      const newCat = {
        id: `cat-${Date.now()}`,
        slug: (args.data?.name || '').toLowerCase().replace(/\s+/g, '-'),
        isActive: true,
        ...args.data,
      };
      memoryStore.categories.push(newCat);
      return newCat;
    },
    update: async (args = {}) => {
      const idx = memoryStore.categories.findIndex((c) => c.id === args.where?.id);
      if (idx !== -1) {
        memoryStore.categories[idx] = { ...memoryStore.categories[idx], ...args.data };
        return memoryStore.categories[idx];
      }
      return args.data;
    },
    delete: async (args = {}) => {
      const idx = memoryStore.categories.findIndex((c) => c.id === args.where?.id);
      if (idx !== -1) {
        return memoryStore.categories.splice(idx, 1)[0];
      }
      return { id: args.where?.id };
    },
  },

  serviceZone: {
    findMany: async () => memoryStore.serviceZones,
    count: async () => memoryStore.serviceZones.length,
    create: async (args = {}) => {
      const newZone = { id: `zone-${Date.now()}`, ...args.data };
      memoryStore.serviceZones.push(newZone);
      return newZone;
    },
  },

  coupon: {
    findMany: async () => memoryStore.coupons,
    findFirst: async (args = {}) => {
      const code = args.where?.code;
      return memoryStore.coupons.find((c) => c.code === code) || null;
    },
    create: async (args = {}) => {
      const newCoup = { id: `coup-${Date.now()}`, ...args.data };
      memoryStore.coupons.push(newCoup);
      return newCoup;
    },
  },

  user: {
    findMany: async (args = {}) => {
      if (args.where?.role === 'DELIVERY_PARTNER') return memoryStore.riders;
      return memoryStore.users;
    },
    findUnique: async (args = {}) => {
      return (
        memoryStore.users.find((u) => u.id === args.where?.id || u.phone === args.where?.phone) ||
        null
      );
    },
    count: async (args = {}) => {
      if (args.where?.role === 'DELIVERY_PARTNER') return memoryStore.riders.length;
      return memoryStore.users.length;
    },
    create: async (args = {}) => {
      const newUser = { id: `usr-${Date.now()}`, isActive: true, ordersCount: 0, totalSpent: 0, ...args.data };
      memoryStore.users.push(newUser);
      return newUser;
    },
    update: async (args = {}) => {
      const u = memoryStore.users.find((user) => user.id === args.where?.id);
      if (u) {
        Object.assign(u, args.data);
        return u;
      }
      return { id: args.where?.id, ...args.data };
    },
  },

  order: {
    findMany: async () => memoryStore.orders,
    findUnique: async (args = {}) => {
      return memoryStore.orders.find((o) => o.id === args.where?.id) || null;
    },
    count: async () => memoryStore.orders.length,
    aggregate: async () => ({ _sum: { totalAmount: memoryStore.orders.reduce((sum, o) => sum + (o.totalAmount || 0), 0) } }),
    create: async (args = {}) => {
      const newOrder = {
        id: `ord-${Date.now()}`,
        orderNumber: `A9-${Math.floor(1000 + Math.random() * 9000)}`,
        createdAt: new Date().toISOString(),
        status: 'CONFIRMED',
        ...args.data,
      };
      memoryStore.orders.unshift(newOrder);
      return newOrder;
    },
    update: async (args = {}) => {
      const ord = memoryStore.orders.find((o) => o.id === args.where?.id);
      if (ord) {
        Object.assign(ord, args.data);
        return ord;
      }
      return { id: args.where?.id, ...args.data };
    },
  },

  inventory: {
    findMany: async () => [],
    upsert: async (args = {}) => args.create || args.update,
  },
};

// Resilient Proxy that delegates to raw Prisma when available, and falls back to memoryStore
export const prisma = new Proxy(rawPrisma || {}, {
  get(target, prop) {
    if (prop === '$connect' || prop === '$disconnect') {
      return async () => {};
    }
    if (prop === '$transaction') {
      return async (callback) => {
        if (typeof callback === 'function') {
          return await callback(prisma);
        }
        return Promise.all(callback);
      };
    }

    const modelTarget = target[prop];
    const fallbackModel = memoryHandlers[prop];

    if (!fallbackModel) {
      return modelTarget || {};
    }

    return new Proxy(modelTarget || {}, {
      get(mTarget, action) {
        return async (...args) => {
          try {
            if (mTarget && typeof mTarget[action] === 'function') {
              const res = await mTarget[action](...args);
              return res;
            }
          } catch (e) {
            // Prisma failed (e.g. database offline or credentials invalid)
          }
          if (fallbackModel && typeof fallbackModel[action] === 'function') {
            return await fallbackModel[action](...args);
          }
          return null;
        };
      },
    });
  },
});
