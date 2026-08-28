import http from 'http';
import app from './app.js';
import { config } from './config/env.js';
import { logger } from './config/logger.js';
import { prisma } from './config/db.js';
import { initSocketServer } from './sockets/socketServer.js';
import { initWorkers } from './jobs/workers.js';
import { NotificationService } from './modules/notifications/notification.service.js';

const httpServer = http.createServer(app);

// 1. Initialize Real-Time WebSockets
const io = initSocketServer(httpServer, config.corsOrigin);

// 2. Initialize Background Workers & Push Listeners
initWorkers();
NotificationService.initEventListeners();

// 3. Start Listening
const server = httpServer.listen(config.port, () => {
  logger.info(`🌙 =================================================`);
  logger.info(`🚀 AFTER 9 Night-Commerce Backend API is running!`);
  logger.info(`📍 Port: ${config.port}`);
  logger.info(`🌐 Environment: ${config.nodeEnv}`);
  logger.info(`🔗 Base URL: http://localhost:${config.port}${config.apiPrefix}`);
  logger.info(`⚡ Socket.IO Ready: http://localhost:${config.port}`);
  logger.info(`🌙 Operating Hours: ${config.operatingHours.start} - ${config.operatingHours.end}`);
  logger.info(`🌙 =================================================`);
});

// 4. Graceful Shutdown
async function shutdown(signal) {
  logger.info(`Received ${signal}. Shutting down gracefully...`);
  
  server.close(async () => {
    logger.info('HTTP & WebSocket server closed.');
    try {
      await prisma.$disconnect();
      logger.info('Database connection closed.');
    } catch (e) {
      logger.error(`Error disconnecting DB: ${e.message}`);
    }
    process.exit(0);
  });

  // Force close if hung
  setTimeout(() => {
    logger.error('Could not close connections in time, forcefully shutting down.');
    process.exit(1);
  }, 10000);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export { server, io };
