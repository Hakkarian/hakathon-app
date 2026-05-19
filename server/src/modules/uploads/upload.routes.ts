import { Router } from 'express';
import { authenticate } from '../../middleware/supabaseAuth';
import * as uploadController from './upload.controller';

const router = Router();

router.use(authenticate);

router.post('/', uploadController.uploadFile);
router.get('/:fileId', uploadController.getFile);

export default router;