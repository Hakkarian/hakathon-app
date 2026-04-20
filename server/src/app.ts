import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { env } from './config/env';
import { errorHandler } from './utils/errorHandler';
import { authenticate as supabaseAuthenticate } from './middleware/supabaseAuth';

// Routes
import supabaseAuthRoutes from './modules/auth/supabase.routes';
import userRoutes from './modules/users/user.routes';
import friendRoutes from './modules/friends/friend.routes';
import roomRoutes from './modules/rooms/room.routes';
import messageRoutes from './modules/messages/message.routes';
import uploadRoutes from './modules/uploads/upload.routes';

const app = express();

// Security middleware
app.use(helmet());
app.use(cors({
  origin: env.NODE_ENV === 'development' ? '*' : process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: env.NODE_ENV === 'development' ? 1000 : 100,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

// Stricter rate limit for auth routes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many authentication attempts' },
});

// Body parsing
app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Health check (must be before auth middleware)
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Static files (uploads)
// Static files (uploads) - serve with proper URL path
app.use('/uploads', express.static(path.resolve(env.UPLOAD_DIR)));

// Also serve uploads under /api/uploads for consistency
app.use('/api/uploads', express.static(path.resolve(env.UPLOAD_DIR)));

// API Routes - Auth routes don't need JWT verification (using Supabase Auth)
app.use('/api/auth', authLimiter, supabaseAuthRoutes);

// Supabase Auth: Verify JWT on all protected routes
app.use(supabaseAuthenticate);
app.use('/api/users', userRoutes);
app.use('/api/friends', friendRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/uploads', uploadRoutes);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Error handler
app.use(errorHandler);

export default app;
