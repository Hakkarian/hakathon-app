import { Request, Response, NextFunction } from 'express';
import prisma from '../config/database';
import { verifySupabaseToken } from '../config/supabase';
import { UnauthorizedError, ValidationError } from '../utils/errors';

/**
 * Middleware to authenticate requests using Supabase JWT
 * Verifies the JWT from Authorization header and attaches user to request
 */
export const supabaseAuthenticate = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('No token provided');
    }

    const token = authHeader.substring(7);

    // Verify with Supabase
    const supabaseUser = await verifySupabaseToken(token);

    if (!supabaseUser) {
      throw new UnauthorizedError('Invalid token');
    }

    // Find or create user in our database
    let user = await prisma.user.findUnique({
      where: { id: supabaseUser.id },
    });

    // Auto-create user if doesn't exist
    if (!user) {
      const username = supabaseUser.user_metadata?.username ||
        supabaseUser.email?.split('@')[0] ||
        `user_${Date.now()}`;

      const sanitizedUsername = username.toLowerCase().replace(/[^a-z0-9_]/g, '');
      let finalUsername = sanitizedUsername;
      let counter = 1;
      while (await prisma.user.findUnique({ where: { username: finalUsername } })) {
        finalUsername = `${sanitizedUsername}${counter}`;
        counter++;
        if (counter > 100) break;
      }

      try {
        user = await prisma.user.create({
          data: {
            id: supabaseUser.id,
            email: supabaseUser.email!,
            username: finalUsername,
            passwordHash: '', // Supabase handles auth
            status: 'ONLINE',
            lastSeen: new Date(),
          },
        });
      } catch {
        // Try to fetch again in case of race condition
        user = await prisma.user.findUnique({ where: { id: supabaseUser.id } });
        if (!user) {
          throw new UnauthorizedError('Failed to create user');
        }
      }
    }

    // Update last seen (fire and forget)
    prisma.user.update({
      where: { id: user.id },
      data: { lastSeen: new Date(), status: 'ONLINE' },
    }).catch(() => {});

    req.user = user!;
    req.token = token;

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Optional auth middleware - doesn't throw if no token
 */
export const supabaseOptionalAuth = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next();
    }

    const token = authHeader.substring(7);

    try {
      const supabaseUser = await verifySupabaseToken(token);

      if (supabaseUser) {
        const user = await prisma.user.findUnique({
          where: { id: supabaseUser.id },
        });

        if (user) {
          req.user = user;
          req.token = token;
        }
      }
    } catch {
      // Ignore token errors for optional auth
    }

    next();
  } catch {
    next();
  }
};

/**
 * WebSocket auth middleware for Socket.io
 */
export const supabaseSocketAuth = async (token: string): Promise<any> => {
  const supabaseUser = await verifySupabaseToken(token);

  if (!supabaseUser) {
    throw new Error('Invalid token');
  }

  let user = await prisma.user.findUnique({
    where: { id: supabaseUser.id },
  });

  if (!user) {
    // Try to create user from Supabase data
    const username =
      supabaseUser.user_metadata?.username ||
      supabaseUser.email?.split('@')[0] ||
      `user_${Date.now()}`;

    const sanitizedUsername = username.toLowerCase().replace(/[^a-z0-9_]/g, '');
    let finalUsername = sanitizedUsername;
    let counter = 1;
    while (await prisma.user.findUnique({ where: { username: finalUsername } })) {
      finalUsername = `${sanitizedUsername}${counter}`;
      counter++;
      if (counter > 100) break;
    }

    try {
      user = await prisma.user.create({
        data: {
          id: supabaseUser.id,
          email: supabaseUser.email!,
          username: finalUsername,
          passwordHash: '',
          status: 'ONLINE',
          lastSeen: new Date(),
        },
      });
    } catch {
      // Try to fetch again in case of race condition
      user = await prisma.user.findUnique({ where: { id: supabaseUser.id } });
      if (!user) {
        throw new Error('User not found');
      }
    }
  }

  // Update last seen (fire and forget)
  prisma.user.update({
    where: { id: user.id },
    data: { lastSeen: new Date(), status: 'ONLINE' },
  }).catch(() => {});

  return user;
};

// Backwards compatibility aliases
export const authenticate = supabaseAuthenticate;
export const optionalAuth = supabaseOptionalAuth;
