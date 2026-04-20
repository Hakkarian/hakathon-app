import prisma from '../../config/database';
import { hashPassword, comparePassword } from '../../utils/hash';
import { generateTokens, verifyRefreshToken } from '../../utils/jwt';
import { ValidationError, UnauthorizedError, ConflictError, NotFoundError } from '../../utils/errors';
import type { TokenPayload } from '../../utils/jwt';

interface RegisterData {
  email: string;
  username: string;
  password: string;
}

interface LoginData {
  email: string;
  password: string;
  browserInfo?: string;
  ipAddress?: string;
}

interface AuthResult {
  user: {
    id: string;
    username: string;
    email: string;
    displayName: string | null;
    avatarUrl: string | null;
    status: string;
  };
  accessToken: string;
  refreshToken: string;
}

export const register = async (data: RegisterData): Promise<AuthResult> => {
  const { email, username, password } = data;

  // Validate input
  if (!email || !username || !password) {
    throw new ValidationError('Email, username, and password are required');
  }

  if (password.length < 8) {
    throw new ValidationError('Password must be at least 8 characters');
  }

  if (username.length < 3 || username.length > 30) {
    throw new ValidationError('Username must be between 3 and 30 characters');
  }

  if (!/^[a-zA-Z0-9_]+$/.test(username)) {
    throw new ValidationError('Username can only contain letters, numbers, and underscores');
  }

  // Check if email exists
  const existingEmail = await prisma.user.findUnique({ where: { email } });
  if (existingEmail) {
    throw new ConflictError('Email already registered');
  }

  // Check if username exists
  const existingUsername = await prisma.user.findUnique({ where: { username } });
  if (existingUsername) {
    throw new ConflictError('Username already taken');
  }

  // Hash password
  const passwordHash = await hashPassword(password);

  // Create user
  const user = await prisma.user.create({
    data: {
      email,
      username,
      passwordHash,
      status: 'OFFLINE',
    },
  });

  // Generate tokens
  const payload: TokenPayload = { userId: user.id, username: user.username };
  const { accessToken, refreshToken } = generateTokens(payload);

  // Calculate expiration
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

  // Create session
  await prisma.session.create({
    data: {
      userId: user.id,
      token: accessToken,
      refreshToken,
      expiresAt,
    },
  });

  return {
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      status: user.status,
    },
    accessToken,
    refreshToken,
  };
};

export const login = async (data: LoginData): Promise<AuthResult> => {
  const { email, password, browserInfo, ipAddress } = data;

  if (!email || !password) {
    throw new ValidationError('Email and password are required');
  }

  // Find user
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new UnauthorizedError('Invalid credentials');
  }

  // Verify password
  const isValid = await comparePassword(password, user.passwordHash);
  if (!isValid) {
    throw new UnauthorizedError('Invalid credentials');
  }

  // Generate tokens
  const payload: TokenPayload = { userId: user.id, username: user.username };
  const { accessToken, refreshToken } = generateTokens(payload);

  // Calculate expiration
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);

  // Create session
  await prisma.session.create({
    data: {
      userId: user.id,
      token: accessToken,
      refreshToken,
      browserInfo,
      ipAddress,
      expiresAt,
    },
  });

  return {
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      status: user.status,
    },
    accessToken,
    refreshToken,
  };
};

export const logout = async (token: string): Promise<void> => {
  await prisma.session.deleteMany({
    where: { token },
  });
};

export const logoutAll = async (userId: string, exceptToken?: string): Promise<void> => {
  await prisma.session.deleteMany({
    where: {
      userId,
      ...(exceptToken && { token: { not: exceptToken } }),
    },
  });
};

export const refreshToken = async (refreshTokenStr: string): Promise<AuthResult> => {
  try {
    const { userId } = verifyRefreshToken(refreshTokenStr);

    const session = await prisma.session.findFirst({
      where: { refreshToken: refreshTokenStr },
      include: { user: true },
    });

    if (!session) {
      throw new UnauthorizedError('Invalid refresh token');
    }

    if (session.expiresAt < new Date()) {
      throw new UnauthorizedError('Session expired');
    }

    // Delete old session
    await prisma.session.delete({ where: { id: session.id } });

    // Generate new tokens
    const payload: TokenPayload = { userId: session.user.id, username: session.user.username };
    const { accessToken, refreshToken: newRefreshToken } = generateTokens(payload);

    // Calculate expiration
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    // Create new session
    await prisma.session.create({
      data: {
        userId: session.user.id,
        token: accessToken,
        refreshToken: newRefreshToken,
        browserInfo: session.browserInfo,
        ipAddress: session.ipAddress,
        expiresAt,
      },
    });

    return {
      user: {
        id: session.user.id,
        username: session.user.username,
        email: session.user.email,
        displayName: session.user.displayName,
        avatarUrl: session.user.avatarUrl,
        status: session.user.status,
      },
      accessToken,
      refreshToken: newRefreshToken,
    };
  } catch {
    throw new UnauthorizedError('Invalid refresh token');
  }
};

export const getSessions = async (userId: string): Promise<Array<{
  id: string;
  browserInfo: string | null;
  ipAddress: string | null;
  createdAt: Date;
  lastActivity: Date;
  isCurrent: boolean;
}>> => {
  const sessions = await prisma.session.findMany({
    where: { userId },
    orderBy: { lastActivity: 'desc' },
  });

  return sessions.map((session) => ({
    id: session.id,
    browserInfo: session.browserInfo,
    ipAddress: session.ipAddress,
    createdAt: session.createdAt,
    lastActivity: session.lastActivity,
    isCurrent: false, // Will be set by controller
  }));
};

export const deleteSession = async (userId: string, sessionId: string): Promise<void> => {
  const session = await prisma.session.findFirst({
    where: { id: sessionId, userId },
  });

  if (!session) {
    throw new NotFoundError('Session not found');
  }

  await prisma.session.delete({ where: { id: sessionId } });
};

export const changePassword = async (
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> => {
  if (!currentPassword || !newPassword) {
    throw new ValidationError('Current password and new password are required');
  }

  if (newPassword.length < 8) {
    throw new ValidationError('New password must be at least 8 characters');
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new NotFoundError('User not found');
  }

  const isValid = await comparePassword(currentPassword, user.passwordHash);
  if (!isValid) {
    throw new UnauthorizedError('Current password is incorrect');
  }

  const newHash = await hashPassword(newPassword);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: newHash },
  });
};

export const deleteAccount = async (userId: string, password: string): Promise<void> => {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new NotFoundError('User not found');
  }

  const isValid = await comparePassword(password, user.passwordHash);
  if (!isValid) {
    throw new UnauthorizedError('Password is incorrect');
  }

  // This will cascade delete owned rooms, messages, files, etc.
  await prisma.user.delete({ where: { id: userId } });
};
