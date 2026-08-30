import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import { fileURLToPath } from 'url';

import { config } from './config/env.js';
import { logger } from './config/logger.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import { apiRateLimiter } from './middleware/rateLimiter.middleware.js';
import { ApiResponse } from './utils/apiResponse.js';

// Route imports
import authRoutes from './modules/auth/auth.routes.js';
import userRoutes from './modules/users/user.routes.js';
import deviceRoutes from './modules/devices/device.routes.js';
import addressRoutes from './modules/addresses/address.routes.js';
import zoneRoutes from './modules/service-zones/zone.routes.js';
import categoryRoutes from './modules/categories/category.routes.js';
import productRoutes from './modules/products/product.routes.js';
import cartRoutes from './modules/cart/cart.routes.js';
import orderRoutes from './modules/orders/order.routes.js';
import paymentRoutes from './modules/payments/payment.routes.js';
import deliveryRoutes from './modules/delivery/delivery.routes.js';
import inspectionRoutes from './modules/inspection/inspection.routes.js';
import returnRoutes from './modules/returns/return.routes.js';
import uploadRoutes from './modules/uploads/upload.routes.js';
import inventoryRoutes from './modules/inventory/inventory.routes.js';
import adminRoutes from './modules/admin/admin.routes.js';

const app = express();

// Security and utility middlewares
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({ origin: config.corsOrigin, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

if (!config.isProduction) {
  app.use(morgan('dev'));
}

app.use(apiRateLimiter);

// Static uploads serving
app.use('/uploads', express.static(path.resolve(config.upload.dir)));

import { prisma } from './config/db.js';
import { isRedisConnected } from './config/redis.js';
import { isElasticsearchConnected } from './config/elasticsearch.js';

// Health check endpoints
const getHealthStatus = async () => {
  let dbStatus = 'disconnected';
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbStatus = 'connected';
  } catch (e) {
    dbStatus = 'error: ' + e.message;
  }

  return {
    status: dbStatus === 'connected' ? 'healthy' : 'degraded',
    platform: 'AFTER 9 Night-Commerce Backend API',
    database: dbStatus,
    redis: isRedisConnected ? 'connected' : 'fallback (in-memory cache)',
    elasticsearch: isElasticsearchConnected ? 'connected' : 'fallback (in-memory fuzzy search)',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  };
};

app.get('/health', async (req, res) => {
  const health = await getHealthStatus();
  return res.status(health.status === 'healthy' ? 200 : 503).json({ success: true, data: health });
});

app.get(`${config.apiPrefix}/health`, async (req, res) => {
  const health = await getHealthStatus();
  return res.status(health.status === 'healthy' ? 200 : 503).json({ success: true, data: health });
});

// Mount /api/v1 modular REST routes
const apiRouter = express.Router();

apiRouter.use('/auth', authRoutes);
apiRouter.use('/users', userRoutes);
apiRouter.use('/devices', deviceRoutes);
apiRouter.use('/addresses', addressRoutes);
apiRouter.use('/serviceability', zoneRoutes);
apiRouter.use('/service-zones', zoneRoutes);
apiRouter.use('/categories', categoryRoutes);
apiRouter.use('/products', productRoutes);
apiRouter.use('/cart', cartRoutes);
apiRouter.use('/orders', orderRoutes);
apiRouter.use('/orders', inspectionRoutes); // inspect items under /orders/:orderId/inspection
apiRouter.use('/payments', paymentRoutes);
apiRouter.use('/delivery', deliveryRoutes);
apiRouter.use('/returns', returnRoutes);
apiRouter.use('/uploads', uploadRoutes);
apiRouter.use('/inventory', inventoryRoutes);
apiRouter.use('/admin', adminRoutes);

app.use(config.apiPrefix, apiRouter);

// Catch 404 & Global Error handling
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
