import prisma from '../../config/database';
import { NotFoundError, ConflictError, ValidationError } from '../../utils/errors';

export const getFriends = async (userId: string) => {
  const friends = await prisma.friend.findMany({
    where: {
      OR: [
        { userId, status: 'ACCEPTED' },
        { friendId: userId, status: 'ACCEPTED' },
      ],
    },
    include: {
      user: { select: { id: true, username: true, displayName: true, avatarUrl: true, status: true } },
      friend: { select: { id: true, username: true, displayName: true, avatarUrl: true, status: true } },
    },
  });

  return friends.map((f) => ({
    id: f.id,
    status: f.status,
    createdAt: f.createdAt,
    friend: f.userId === userId ? f.friend : f.user,
  }));
};

export const getPendingRequests = async (userId: string) => {
  const requests = await prisma.friend.findMany({
    where: {
      friendId: userId,
      status: 'PENDING',
    },
    include: {
      user: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
    },
  });

  return requests;
};

export const sendFriendRequest = async (userId: string, username: string, requestText?: string) => {
  if (!username) throw new ValidationError('Username is required');

  const targetUser = await prisma.user.findUnique({ where: { username } });
  if (!targetUser) throw new NotFoundError('User not found');

  if (targetUser.id === userId) throw new ValidationError('Cannot add yourself as a friend');

  const existing = await prisma.friend.findFirst({
    where: {
      OR: [
        { userId, friendId: targetUser.id },
        { userId: targetUser.id, friendId: userId },
      ],
    },
  });

  if (existing) {
    if (existing.status === 'ACCEPTED') throw new ConflictError('Already friends');
    if (existing.status === 'PENDING') throw new ConflictError('Friend request already pending');
    if (existing.status === 'BLOCKED') throw new ConflictError('Cannot send friend request');
  }

  const friendRequest = await prisma.friend.create({
    data: { userId, friendId: targetUser.id, requestText },
    include: {
      user: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
      friend: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
    },
  });

  return friendRequest;
};

export const acceptFriendRequest = async (userId: string, requestId: string) => {
  const request = await prisma.friend.findUnique({ where: { id: requestId } });
  if (!request) throw new NotFoundError('Friend request not found');
  if (request.friendId !== userId) throw new ValidationError('Not your friend request');
  if (request.status !== 'PENDING') throw new ValidationError('Request is not pending');

  return prisma.friend.update({
    where: { id: requestId },
    data: { status: 'ACCEPTED' },
  });
};

export const rejectFriendRequest = async (userId: string, requestId: string) => {
  const request = await prisma.friend.findUnique({ where: { id: requestId } });
  if (!request) throw new NotFoundError('Friend request not found');
  if (request.friendId !== userId) throw new ValidationError('Not your friend request');

  await prisma.friend.delete({ where: { id: requestId } });
};

export const removeFriend = async (userId: string, friendId: string) => {
  const friendship = await prisma.friend.findFirst({
    where: {
      OR: [
        { userId, friendId },
        { userId: friendId, friendId: userId },
      ],
      status: 'ACCEPTED',
    },
  });

  if (!friendship) throw new NotFoundError('Friendship not found');

  await prisma.friend.delete({ where: { id: friendship.id } });
};

export const blockUser = async (blockerId: string, blockedId: string) => {
  const existing = await prisma.block.findUnique({
    where: { blockerId_blockedId: { blockerId, blockedId } },
  });

  if (existing) throw new ConflictError('User already blocked');

  await prisma.$transaction([
    prisma.block.create({ data: { blockerId, blockedId } }),
    prisma.friend.deleteMany({
      where: {
        OR: [
          { userId: blockerId, friendId: blockedId },
          { userId: blockedId, friendId: blockerId },
        ],
      },
    }),
  ]);
};

export const unblockUser = async (blockerId: string, blockedId: string) => {
  const block = await prisma.block.findUnique({
    where: { blockerId_blockedId: { blockerId, blockedId } },
  });

  if (!block) throw new NotFoundError('Block not found');

  await prisma.block.delete({ where: { id: block.id } });
};

export const getBlockedUsers = async (userId: string) => {
  return prisma.block.findMany({
    where: { blockerId: userId },
    include: { blocked: { select: { id: true, username: true, displayName: true, avatarUrl: true } } },
  });
};