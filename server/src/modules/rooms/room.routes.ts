import { Router } from 'express';
import { authenticate } from '../../middleware/supabaseAuth';
import * as roomController from './room.controller';

const router = Router();

router.use(authenticate);

router.get('/my', roomController.getMyRooms);
router.get('/public', roomController.getPublicRooms);
router.post('/', roomController.createRoom);
router.get('/:roomId', roomController.getRoom);
router.post('/:roomId/join', roomController.joinRoom);
router.post('/:roomId/leave', roomController.leaveRoom);
router.patch('/:roomId', roomController.updateRoom);
router.delete('/:roomId', roomController.deleteRoom);
router.get('/:roomId/members', roomController.getMembers);

export default router;