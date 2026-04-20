import { Request, Response, NextFunction } from 'express';
import prisma from '../../config/database';
import { verifyAccessToken } from '../../utils/jwt';
import { UnauthorizedError } from '../../utils/errors';

export const authenticate = async (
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
    console.log('Auth middleware: token received');

    try {
      const payload = verifyAccessToken(token);
      console.log('Auth middleware: token verified, userId:', payload.userId);

      const session = await prisma.session.findUnique({
        where: { token },
        include: { user: true },
      });
      console.log('Auth middleware: session found:', !!session);

      if (!session) {
        throw new UnauthorizedError('Invalid session');
      }

      if (session.expiresAt < new Date()) {
        throw new UnauthorizedError('Session expired');
      }

      if (!session.user) {
        throw new UnauthorizedError('User not found');
      }

      req.user = session.user;
      req.session = session;
      console.log('Auth middleware: user set, proceeding');

      // Update last activity
      await prisma.session.update({
        where: { id: session.id },
        data: { lastActivity: new Date() },
      });

      next();
    } catch (jwtError) {
      console.error('Auth middleware error:', jwtError);
      throw new UnauthorizedError('Invalid token');
    }
  } catch (error) {
    next(error);
  }
};

export const optionalAuth = async (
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

    const payload = verifyAccessToken(token);
    const session = await prisma.session.findUnique({
      where: { token },
      include: { user: true },
    });

    if (session && session.user && session.expiresAt > new Date()) {
      req.user = session.user;
      req.session = session;
    }

    next();
  } catch {
    next();
  }
};
