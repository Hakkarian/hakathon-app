import { Request, Response, NextFunction } from 'express';
import prisma from '../../config/database';
import { ValidationError, NotFoundError, ForbiddenError, ConflictError } from '../../utils/errors';

export const getMyRooms = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new NotFoundError('User not found');
    }

    const rooms = await prisma.roomMember.findMany({
      where: { userId: req.user.id },
      include: {
        room: {
          include: {
            members: { include: { user: { select: { id: true, username: true, displayName: true, avatarUrl: true, status: true } } } },
            _count: { select: { members: true } },
          },
        },
      },
      orderBy: { joinedAt: 'desc' },
    });

    res.json({ rooms: rooms.map((m) => m.room) });
  } catch (error) {
    next(error);
  }
};

export const getPublicRooms = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { page = '1', limit = '20' } = req.query;
    const skip = (parseInt(page as string, 10) - 1) * parseInt(limit as string, 10);

    const [rooms, total] = await Promise.all([
      prisma.room.findMany({
        where: { isPrivate: false, isArchived: false },
        include: { _count: { select: { members: true } }, owner: { select: { id: true, username: true, displayName: true } } },
        skip,
        take: parseInt(limit as string, 10),
        orderBy: { createdAt: 'desc' },
      }),
      prisma.room.count({ where: { isPrivate: false, isArchived: false } }),
    ]);

    res.json({ rooms, total, page: parseInt(page as string, 10), limit: parseInt(limit as string, 10) });
  } catch (error) {
    next(error);
  }
};

export const createRoom = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new NotFoundError('User not found');
    }

    const { name, description, isPrivate, maxMembers } = req.body;

    if (!name || name.trim().length < 2) {
      throw new ValidationError('Room name must be at least 2 characters');
    }

    const existing = await prisma.room.findUnique({ where: { name: name.trim() } });
    if (existing) {
      throw new ConflictError('Room name already taken');
    }

    const room = await prisma.room.create({
      data: {
        name: name.trim(),
        description,
        isPrivate: isPrivate ?? false,
        maxMembers,
        ownerId: req.user.id,
        members: {
          create: { userId: req.user.id, role: 'OWNER' },
        },
      },
      include: { members: { include: { user: { select: { id: true, username: true, displayName: true, avatarUrl: true } } } } },
    });

    res.status(201).json({ room });
  } catch (error) {
    next(error);
  }
};

export const getRoom = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { roomId } = req.params;

    const room = await prisma.room.findUnique({
      where: { id: roomId },
      include: {
        members: { include: { user: { select: { id: true, username: true, displayName: true, avatarUrl: true, status: true } } } },
        owner: { select: { id: true, username: true, displayName: true } },
        _count: { select: { members: true } },
      },
    });

    if (!room) {
      throw new NotFoundError('Room not found');
    }

    if (room.isPrivate) {
      if (!req.user) throw new ForbiddenError('Access denied');
      const member = await prisma.roomMember.findUnique({
        where: { roomId_userId: { roomId, userId: req.user.id } },
      });
      if (!member) throw new ForbiddenError('Not a member of this room');
    }

    res.json({ room });
  } catch (error) {
    next(error);
  }
};

export const joinRoom = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new NotFoundError('User not found');

    const { roomId } = req.params;

    const room = await prisma.room.findUnique({ where: { id: roomId } });
    if (!room) throw new NotFoundError('Room not found');
    if (room.isPrivate) throw new ForbiddenError('Cannot join private room without invitation');

    const existing = await prisma.roomMember.findUnique({
      where: { roomId_userId: { roomId, userId: req.user.id } },
    });
    if (existing) throw new ConflictError('Already a member');

    if (room.maxMembers) {
      const memberCount = await prisma.roomMember.count({ where: { roomId } });
      if (memberCount >= room.maxMembers) throw new ConflictError('Room is full');
    }

    const member = await prisma.roomMember.create({
      data: { roomId, userId: req.user.id, role: 'MEMBER' },
      include: { user: { select: { id: true, username: true, displayName: true, avatarUrl: true } } },
    });

    res.status(201).json({ member });
  } catch (error) {
    next(error);
  }
};

export const leaveRoom = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new NotFoundError('User not found');

    const { roomId } = req.params;

    const member = await prisma.roomMember.findUnique({
      where: { roomId_userId: { roomId, userId: req.user.id } },
    });
    if (!member) throw new NotFoundError('Not a member of this room');

    if (member.role === 'OWNER') throw new ForbiddenError('Owner cannot leave. Transfer ownership or delete the room');

    await prisma.roomMember.delete({ where: { id: member.id } });

    res.json({ message: 'Left room successfully' });
  } catch (error) {
    next(error);
  }
};

export const updateRoom = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new NotFoundError('User not found');

    const { roomId } = req.params;
    const { name, description, isPrivate, maxMembers } = req.body;

    const member = await prisma.roomMember.findUnique({
      where: { roomId_userId: { roomId, userId: req.user.id } },
    });
    if (!member || !['OWNER', 'ADMIN'].includes(member.role)) {
      throw new ForbiddenError('Only room admins can update the room');
    }

    const room = await prisma.room.update({
      where: { id: roomId },
      data: { ...(name !== undefined && { name }), ...(description !== undefined && { description }), ...(isPrivate !== undefined && { isPrivate }), ...(maxMembers !== undefined && { maxMembers }) },
      include: { members: { include: { user: { select: { id: true, username: true, displayName: true } } } } },
    });

    res.json({ room });
  } catch (error) {
    next(error);
  }
};

export const deleteRoom = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new NotFoundError('User not found');

    const { roomId } = req.params;

    const room = await prisma.room.findUnique({ where: { id: roomId } });
    if (!room) throw new NotFoundError('Room not found');
    if (room.ownerId !== req.user.id) throw new ForbiddenError('Only the room owner can delete the room');

    await prisma.room.delete({ where: { id: roomId } });

    res.json({ message: 'Room deleted' });
  } catch (error) {
    next(error);
  }
};

export const getMembers = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { roomId } = req.params;

    const members = await prisma.roomMember.findMany({
      where: { roomId },
      include: { user: { select: { id: true, username: true, displayName: true, avatarUrl: true, status: true } } },
      orderBy: { joinedAt: 'asc' },
    });

    res.json({ members });
  } catch (error) {
    next(error);
  }
};