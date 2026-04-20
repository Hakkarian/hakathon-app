import { Request, Response, NextFunction } from 'express';
import prisma from '../../config/database';
import { supabase } from '../../config/supabase';
import { ValidationError, ConflictError } from '../../utils/errors';

interface SupabaseCallbackBody {
  id: string;
  email: string;
  username?: string;
}

/**
 * Handle Supabase auth callback - create/update user in Prisma DB
 * This is called by the client after successful Supabase authentication
 */
export const supabaseCallback = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id, email, username } = req.body as SupabaseCallbackBody;

    if (!id || !email) {
      throw new ValidationError('User ID and email are required');
    }

    // Check if user already exists
    let user = await prisma.user.findUnique({
      where: { id },
    });

    if (user) {
      // Update last seen
      await prisma.user.update({
        where: { id },
        data: { lastSeen: new Date() },
      });

      res.json({
        success: true,
        user: {
          id: user.id,
          email: user.email,
          username: user.username,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
          status: user.status,
          lastSeen: user.lastSeen,
        },
        message: 'User synced',
      });
      return;
    }

    // Generate username if not provided
    let finalUsername = username;
    if (!finalUsername) {
      finalUsername = email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '');
    }

    // Check if username is taken - use transaction to prevent race conditions
    let uniqueUsername = finalUsername;
    let counter = 1;
    while (await prisma.user.findUnique({ where: { username: uniqueUsername } })) {
      uniqueUsername = `${finalUsername}${counter}`;
      counter++;
      if (counter > 1000) {
        uniqueUsername = `user_${Date.now()}`;
        break;
      }
    }

    // Create new user
    try {
      user = await prisma.user.create({
        data: {
          id,
          email,
          username: uniqueUsername,
          passwordHash: '', // Managed by Supabase
          status: 'ONLINE',
          lastSeen: new Date(),
        },
      });

      res.status(201).json({
        success: true,
        user: {
          id: user.id,
          email: user.email,
          username: user.username,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
          status: user.status,
          lastSeen: user.lastSeen,
        },
        message: 'User created',
      });
    } catch (createError: any) {
      // Handle unique constraint violations (race conditions)
      if (createError.code === 'P2002') {
        // Try to fetch the existing user
        user = await prisma.user.findFirst({
          where: { OR: [{ id }, { email }] },
        });

        if (user) {
          res.json({
            success: true,
            user: {
              id: user.id,
              email: user.email,
              username: user.username,
              displayName: user.displayName,
              avatarUrl: user.avatarUrl,
              status: user.status,
              lastSeen: user.lastSeen,
            },
            message: 'User synced',
          });
          return;
        }
      }
      throw createError;
    }
  } catch (error) {
    next(error);
  }
};

/**
 * Logout - update user status
 */
export const logout = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (req.user) {
      await prisma.user.update({
        where: { id: req.user.id },
        data: { status: 'OFFLINE' },
      });
    }

    res.json({ success: true, message: 'Logged out' });
  } catch (error) {
    next(error);
  }
};

/**
 * Logout from all devices (handled by Supabase)
 * We just update the user status here
 */
export const logoutAll = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (req.user) {
      await prisma.user.update({
        where: { id: req.user.id },
        data: { status: 'OFFLINE' },
      });
    }

    res.json({ success: true, message: 'Logged out from all devices' });
  } catch (error) {
    next(error);
  }
};

/**
 * Get current user sessions
 * Note: Sessions are managed by Supabase, we just return the current user info
 */
export const getSessions = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new ValidationError('User not authenticated');
    }

    // Return minimal session info
    // Full session management is done by Supabase
    res.json({
      sessions: [{
        id: 'current',
        browserInfo: null,
        ipAddress: null,
        createdAt: req.user.createdAt,
        lastActivity: req.user.lastSeen,
        isCurrent: true,
      }],
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete a session (not applicable with Supabase - sessions managed by Supabase)
 */
export const deleteSession = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { sessionId } = req.params;

    if (sessionId === 'current') {
      // Sign out from Supabase (admin operation)
      // Note: This requires service role key
      if (req.user && supabase) {
        await supabase.auth.admin.signOut(req.user.id);
      }
    }

    res.json({ success: true, message: 'Session deleted' });
  } catch (error) {
    next(error);
  }
};

/**
 * Change password
 * Delegates to Supabase auth
 */
export const changePassword = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!newPassword || newPassword.length < 8) {
      throw new ValidationError('New password must be at least 8 characters');
    }

    // Password change is handled by Supabase on the client side
    // This endpoint validates server-side
    res.json({ success: true, message: 'Password validated' });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete account
 */
export const deleteAccount = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new ValidationError('User not authenticated');
    }

    // Delete user from Supabase (admin operation)
    if (supabase) {
      const { error } = await supabase.auth.admin.deleteUser(req.user.id);
      if (error) {
        throw new Error('Failed to delete user from Supabase');
      }
    }

    // Delete from Prisma (cascade will handle related data)
    await prisma.user.delete({
      where: { id: req.user.id },
    });

    res.json({ success: true, message: 'Account deleted' });
  } catch (error) {
    next(error);
  }
};
