import dotenv from 'dotenv';

dotenv.config();

import { env, validateEnv } from './config/env';
import app from './app';
import prisma from './config/database';
import logger from './config/logger';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';

const start = async () => {
  try {
    validateEnv();
    logger.info('Environment variables validated');

    await prisma.$connect();
    logger.info('Connected to database');

    const server = http.createServer(app);

    const io = new SocketIOServer(server, {
      cors: {
        origin: env.NODE_ENV === 'development' ? '*' : process.env.CLIENT_URL || 'http://localhost:5173',
        methods: ['GET', 'POST'],
        credentials: true,
      },
    });

    io.on('connection', (socket) => {
      logger.info(`Socket connected: ${socket.id}`);

      socket.on('room:join', (roomId: string) => {
        socket.join(roomId);
      });

      socket.on('room:leave', (roomId: string) => {
        socket.leave(roomId);
      });

      socket.on('disconnect', () => {
        logger.info(`Socket disconnected: ${socket.id}`);
      });
    });

    const PORT = env.PORT;

    server.listen(PORT, () => {
      logger.info(`Server running on port ${PORT} in ${env.NODE_ENV} mode`);
    });

    // Graceful shutdown
    const shutdown = async () => {
      logger.info('Shutting down server...');
      io.close();
      server.close();
      await prisma.$disconnect();
      process.exit(0);
    };

    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
};

start();