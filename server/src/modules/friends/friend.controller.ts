import { Request, Response, NextFunction } from 'express';
import * as friendService from './friend.service';
import { ValidationError } from '../../utils/errors';

export const getFriends = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const friends = await friendService.getFriends(req.user.id);
    res.json({ friends });
  } catch (error) {
    next(error);
  }
};

export const getPendingRequests = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const requests = await friendService.getPendingRequests(req.user.id);
    res.json({ requests });
  } catch (error) {
    next(error);
  }
};

export const sendFriendRequest = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { username, requestText } = req.body;
    if (!username) {
      throw new ValidationError('Username is required');
    }

    const result = await friendService.sendFriendRequest(req.user.id, username, requestText);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
};

export const acceptFriendRequest = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { requestId } = req.params;
    await friendService.acceptFriendRequest(req.user.id, requestId);
    res.json({ message: 'Friend request accepted' });
  } catch (error) {
    next(error);
  }
};

export const rejectFriendRequest = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { requestId } = req.params;
    await friendService.rejectFriendRequest(req.user.id, requestId);
    res.json({ message: 'Friend request rejected' });
  } catch (error) {
    next(error);
  }
};

export const removeFriend = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { friendId } = req.params;
    await friendService.removeFriend(req.user.id, friendId);
    res.json({ message: 'Friend removed' });
  } catch (error) {
    next(error);
  }
};

export const blockUser = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { userId } = req.params;
    await friendService.blockUser(req.user.id, userId);
    res.json({ message: 'User blocked' });
  } catch (error) {
    next(error);
  }
};

export const unblockUser = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { userId } = req.params;
    await friendService.unblockUser(req.user.id, userId);
    res.json({ message: 'User unblocked' });
  } catch (error) {
    next(error);
  }
};

export const getBlockedUsers = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const blocked = await friendService.getBlockedUsers(req.user.id);
    res.json({ blocked });
  } catch (error) {
    next(error);
  }
};
