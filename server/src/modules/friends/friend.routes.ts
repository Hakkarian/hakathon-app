import { Router } from 'express';
import { authenticate } from '../../middleware/supabaseAuth';
import * as friendController from './friend.controller';

const router = Router();

router.use(authenticate);

router.get('/', friendController.getFriends);
router.get('/pending', friendController.getPendingRequests);
router.post('/request', friendController.sendFriendRequest);
router.post('/accept/:requestId', friendController.acceptFriendRequest);
router.post('/reject/:requestId', friendController.rejectFriendRequest);
router.delete('/:friendId', friendController.removeFriend);
router.post('/block/:userId', friendController.blockUser);
router.post('/unblock/:userId', friendController.unblockUser);
router.get('/blocked', friendController.getBlockedUsers);

export default router;