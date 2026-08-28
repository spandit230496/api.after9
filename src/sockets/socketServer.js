import { Server } from 'socket.io';
import { verifySocketToken } from '../middleware/auth.middleware.js';
import { logger } from '../config/logger.js';
import { eventEmitter, EVENTS } from '../events/eventEmitter.js';
import { prisma } from '../config/db.js';

let ioInstance = null;

export function initSocketServer(httpServer, corsOrigin = '*') {
  const io = new Server(httpServer, {
    cors: {
      origin: corsOrigin,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    pingInterval: 10000,
    pingTimeout: 5000,
  });

  // JWT Authentication Handshake Middleware
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.replace('Bearer ', '');
      if (!token) {
        return next(new Error('Authentication token required'));
      }

      const decoded = verifySocketToken(token);
      socket.user = decoded;
      next();
    } catch (err) {
      logger.warn(`Socket connection rejected: ${err.message}`);
      next(new Error('Unauthorized socket connection'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.user;
    logger.info(`Socket connected: ${socket.id} (User: ${user.id}, Role: ${user.role})`);

    // Auto-join personal room
    socket.join(`user:${user.id}`);

    if (user.role === 'DELIVERY_PARTNER') {
      socket.join(`delivery-partner:${user.id}`);
      socket.join('delivery-partners:pool');
    }

    if (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN') {
      socket.join('admin:orders');
      socket.join('admin:riders');
    }

    // Join specific order room for tracking
    socket.on('join:order', async (orderId) => {
      try {
        if (!orderId) return;

        // Security check: User must own the order or be rider/admin
        if (user.role === 'CUSTOMER') {
          const order = await prisma.order.findUnique({
            where: { id: orderId },
            select: { userId: true },
          });
          if (!order || order.userId !== user.id) {
            return socket.emit('error', { message: 'Unauthorized to track this order' });
          }
        }

        socket.join(`order:${orderId}`);
        logger.debug(`Socket ${socket.id} joined room order:${orderId}`);
        socket.emit('joined:order', { orderId });
      } catch (err) {
        logger.error(`Error joining order room: ${err.message}`);
      }
    });

    socket.on('leave:order', (orderId) => {
      socket.leave(`order:${orderId}`);
      logger.debug(`Socket ${socket.id} left room order:${orderId}`);
    });

    // Delivery Partner sends live GPS location updates
    socket.on('rider:location', async (data) => {
      if (user.role !== 'DELIVERY_PARTNER') return;
      const { latitude, longitude, orderId } = data;
      if (!latitude || !longitude) return;

      const locationPayload = {
        partnerId: user.id,
        orderId,
        latitude,
        longitude,
        timestamp: new Date().toISOString(),
      };

      // Broadcast to specific order room
      if (orderId) {
        io.to(`order:${orderId}`).emit('RIDER_LOCATION_UPDATED', locationPayload);
      }

      // Broadcast to admin dashboard
      io.to('admin:riders').emit('RIDER_LOCATION_UPDATED', locationPayload);
    });

    socket.on('disconnect', (reason) => {
      logger.info(`Socket disconnected: ${socket.id} (${reason})`);
    });
  });

  // Wire App Events to Socket.IO Broadcasts
  eventEmitter.on(EVENTS.ORDER_CONFIRMED, (data) => {
    io.to(`order:${data.orderId}`).emit('ORDER_CONFIRMED', data);
    io.to(`user:${data.userId}`).emit('ORDER_CONFIRMED', data);
    io.to('admin:orders').emit('ORDER_CONFIRMED', data);
  });

  eventEmitter.on(EVENTS.ORDER_PACKED, (data) => {
    io.to(`order:${data.orderId}`).emit('ORDER_PACKED', data);
    io.to(`user:${data.userId}`).emit('ORDER_PACKED', data);
    io.to('admin:orders').emit('ORDER_PACKED', data);
  });

  eventEmitter.on(EVENTS.ORDER_ASSIGNED, (data) => {
    io.to(`order:${data.orderId}`).emit('RIDER_ASSIGNED', data);
    io.to(`delivery-partner:${data.partnerId}`).emit('DELIVERY_ASSIGNED', data);
    io.to('admin:orders').emit('RIDER_ASSIGNED', data);
  });

  eventEmitter.on(EVENTS.ORDER_OUT_FOR_DELIVERY, (data) => {
    io.to(`order:${data.orderId}`).emit('OUT_FOR_DELIVERY', data);
    io.to(`user:${data.userId}`).emit('OUT_FOR_DELIVERY', data);
    io.to('admin:orders').emit('OUT_FOR_DELIVERY', data);
  });

  eventEmitter.on(EVENTS.ORDER_ARRIVED, (data) => {
    io.to(`order:${data.orderId}`).emit('DELIVERY_ARRIVED', data);
    io.to(`user:${data.userId}`).emit('DELIVERY_ARRIVED', data);
    io.to('admin:orders').emit('DELIVERY_ARRIVED', data);
  });

  eventEmitter.on(EVENTS.INSPECTION_STARTED, (data) => {
    io.to(`order:${data.orderId}`).emit('INSPECTION_STARTED', data);
    io.to(`user:${data.userId}`).emit('INSPECTION_STARTED', data);
  });

  eventEmitter.on(EVENTS.INSPECTION_ITEM_ACCEPTED, (data) => {
    io.to(`order:${data.orderId}`).emit('ITEM_ACCEPTED', data);
  });

  eventEmitter.on(EVENTS.INSPECTION_ITEM_REJECTED, (data) => {
    io.to(`order:${data.orderId}`).emit('ITEM_REJECTED', data);
  });

  eventEmitter.on(EVENTS.INSPECTION_COMPLETED, (data) => {
    io.to(`order:${data.orderId}`).emit('INSPECTION_COMPLETED', data);
    io.to(`user:${data.userId}`).emit('INSPECTION_COMPLETED', data);
  });

  eventEmitter.on(EVENTS.ORDER_DELIVERED, (data) => {
    io.to(`order:${data.orderId}`).emit('ORDER_DELIVERED', data);
    io.to(`user:${data.userId}`).emit('ORDER_DELIVERED', data);
    io.to('admin:orders').emit('ORDER_DELIVERED', data);
  });

  eventEmitter.on(EVENTS.ORDER_CANCELLED, (data) => {
    io.to(`order:${data.orderId}`).emit('ORDER_CANCELLED', data);
    io.to(`user:${data.userId}`).emit('ORDER_CANCELLED', data);
    io.to('admin:orders').emit('ORDER_CANCELLED', data);
  });

  eventEmitter.on(EVENTS.RIDER_LOCATION_UPDATED, (data) => {
    if (data.orderId) {
      io.to(`order:${data.orderId}`).emit('RIDER_LOCATION_UPDATED', data);
    }
    io.to('admin:riders').emit('RIDER_LOCATION_UPDATED', data);
  });

  ioInstance = io;
  return io;
}

export function getIO() {
  return ioInstance;
}
