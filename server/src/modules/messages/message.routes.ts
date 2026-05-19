import { Router } from 'express';
import { authenticate } from '../../middleware/supabaseAuth';
import * as messageController from './message.controller';

const router = Router();

router.use(authenticate);

router.get('/room/:roomId', messageController.getMessages);
router.post('/room/:roomId', messageController.sendMessage);
router.patch('/:messageId', messageController.editMessage);
router.delete('/:messageId', messageController.deleteMessage);
router.post('/:messageId/react', messageController.addReaction);
router.delete('/:messageId/react', messageController.removeReaction);

export default router;