import { Request, Response, NextFunction } from 'express';
import prisma from '../config/database';

/**
 * Development auth middleware - bypasses authentication
 * Uses a default test user for all requests
 */
export const devAuth = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // Find or create a default test user
    let user = await prisma.user.findFirst({
      where: { username: 'devuser' },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          id: 'dev-user-001',
          email: 'dev@chatapp.local',
          username: 'devuser',
          displayName: 'Developer',
          passwordHash: '',
          status: 'ONLINE',
        },
      });
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Optional dev auth - doesn't throw if no user
 */
export const devAuthOptional = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await prisma.user.findFirst({
      where: { username: 'devuser' },
    });

    if (user) {
      req.user = user;
    }

    next();
  } catch {
    next();
  }
};

// Export alias for compatibility
export const authenticate = devAuth;
export const optionalAuth = devAuthOptional;
