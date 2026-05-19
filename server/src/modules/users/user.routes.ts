import { Router } from 'express';
import { authenticate } from '../../middleware/supabaseAuth';
import * as userController from './user.controller';

const router = Router();

router.use(authenticate);

router.get('/me', userController.getMe);
router.patch('/me', userController.updateMe);
router.get('/search', userController.searchUsers);
router.get('/:userId', userController.getUser);

export default router;