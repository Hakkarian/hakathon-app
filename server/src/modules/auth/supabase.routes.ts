import { Router } from 'express';
import * as supabaseController from './supabase.controller';
import { authenticate } from '../../middleware/supabaseAuth';

const router = Router();

// Public routes
router.post('/supabase-callback', supabaseController.supabaseCallback);

// Protected routes (require Supabase JWT)
router.post('/logout', authenticate, supabaseController.logout);
router.post('/logout-all', authenticate, supabaseController.logoutAll);
router.get('/sessions', authenticate, supabaseController.getSessions);
router.delete('/sessions/:sessionId', authenticate, supabaseController.deleteSession);
router.post('/change-password', authenticate, supabaseController.changePassword);
router.delete('/account', authenticate, supabaseController.deleteAccount);

export default router;
