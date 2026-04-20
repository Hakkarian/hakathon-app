import { Router } from 'express';
import * as authController from './auth.controller';
import { authenticate } from './auth.middleware';
import { body } from 'express-validator';

const router = Router();

// Public routes
router.post('/register', [
  body('email').isEmail().normalizeEmail(),
  body('username').trim().isLength({ min: 3, max: 30 }),
  body('password').isLength({ min: 8 }),
], authController.register);

router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').exists(),
], authController.login);

router.post('/refresh', authController.refresh);

// Protected routes
router.post('/logout', authenticate, authController.logout);
router.post('/logout-all', authenticate, authController.logoutAll);
router.get('/sessions', authenticate, authController.getSessions);
router.delete('/sessions/:sessionId', authenticate, authController.deleteSession);
router.post('/change-password', authenticate, [
  body('currentPassword').exists(),
  body('newPassword').isLength({ min: 8 }),
], authController.changePassword);
router.delete('/account', authenticate, [
  body('password').exists(),
], authController.deleteAccount);

export default router;
