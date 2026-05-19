import { Request, Response, NextFunction } from 'express';
import prisma from '../../config/database';
import { ValidationError, NotFoundError, ForbiddenError } from '../../utils/errors';

export const getMessages = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new NotFoundError('User not found');

    const { roomId } = req.params;
    const { cursor, limit = '50' } = req.query;

    const member = await prisma.roomMember.findUnique({
      where: { roomId_userId: { roomId, userId: req.user.id } },
    });
    if (!member) throw new ForbiddenError('Not a member of this room');

    const messages = await prisma.message.findMany({
      where: {
        roomId,
        isDeleted: false,
        ...(cursor ? { createdAt: { lt: new Date(cursor as string) } } : {}),
      },
      include: {
        sender: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
        files: true,
        reactions: { include: { user: { select: { id: true, username: true } } } },
        replyTo: { include: { sender: { select: { id: true, username: true, displayName: true } } } },
      },
      orderBy: { createdAt: 'desc' },
      take: parseInt(limit as string, 10) + 1,
    });

    const hasMore = messages.length > parseInt(limit as string, 10);
    if (hasMore) messages.pop();

    res.json({ messages: messages.reverse(), hasMore });
  } catch (error) {
    next(error);
  }
};

export const sendMessage = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new NotFoundError('User not found');

    const { roomId } = req.params;
    const { content, type = 'TEXT', replyToId } = req.body;

    if (!content || !content.trim()) throw new ValidationError('Message content is required');

    const member = await prisma.roomMember.findUnique({
      where: { roomId_userId: { roomId, userId: req.user.id } },
    });
    if (!member) throw new ForbiddenError('Not a member of this room');

    const message = await prisma.message.create({
      data: {
        roomId,
        senderId: req.user.id,
        content: content.trim(),
        type,
        ...(replyToId && { replyToId }),
      },
      include: {
        sender: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
        reactions: true,
      },
    });

    res.status(201).json({ message });
  } catch (error) {
    next(error);
  }
};

export const editMessage = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new NotFoundError('User not found');

    const { messageId } = req.params;
    const { content } = req.body;

    if (!content || !content.trim()) throw new ValidationError('Message content is required');

    const message = await prisma.message.findUnique({ where: { id: messageId } });
    if (!message) throw new NotFoundError('Message not found');
    if (message.senderId !== req.user.id) throw new ForbiddenError('Can only edit your own messages');

    const updated = await prisma.message.update({
      where: { id: messageId },
      data: { content: content.trim(), editedAt: new Date(), editCount: { increment: 1 } },
      include: { sender: { select: { id: true, username: true, displayName: true, avatarUrl: true } } },
    });

    res.json({ message: updated });
  } catch (error) {
    next(error);
  }
};

export const deleteMessage = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new NotFoundError('User not found');

    const { messageId } = req.params;

    const message = await prisma.message.findUnique({ where: { id: messageId } });
    if (!message) throw new NotFoundError('Message not found');

    // Only sender or room admin/owner can delete
    if (message.senderId !== req.user.id) {
      const member = await prisma.roomMember.findUnique({
        where: { roomId_userId: { roomId: message.roomId, userId: req.user.id } },
      });
      if (!member || !['OWNER', 'ADMIN'].includes(member.role)) {
        throw new ForbiddenError('Not authorized to delete this message');
      }
    }

    await prisma.message.update({
      where: { id: messageId },
      data: { isDeleted: true, deletedAt: new Date(), deletedBy: req.user.id },
    });

    res.json({ message: 'Message deleted' });
  } catch (error) {
    next(error);
  }
};

export const addReaction = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new NotFoundError('User not found');

    const { messageId } = req.params;
    const { emoji } = req.body;

    if (!emoji) throw new ValidationError('Emoji is required');

    const message = await prisma.message.findUnique({ where: { id: messageId } });
    if (!message) throw new NotFoundError('Message not found');

    const reaction = await prisma.messageReaction.create({
      data: { messageId, userId: req.user.id, emoji },
      include: { user: { select: { id: true, username: true } } },
    });

    res.status(201).json({ reaction });
  } catch (error) {
    next(error);
  }
};

export const removeReaction = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) throw new NotFoundError('User not found');

    const { messageId } = req.params;
    const { emoji } = req.body;

    if (!emoji) throw new ValidationError('Emoji is required');

    await prisma.messageReaction.deleteMany({
      where: { messageId, userId: req.user.id, emoji },
    });

    res.json({ message: 'Reaction removed' });
  } catch (error) {
    next(error);
  }
};