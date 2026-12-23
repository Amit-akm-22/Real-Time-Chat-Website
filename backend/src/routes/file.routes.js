import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { getFileById, uploadFiles } from '../controllers/file.controller.js';
import protect from '../middleware/auth.middleware.js';
import { uploadChatFilesMiddleware } from '../middleware/upload.middleware.js';
import { validate } from '../middleware/validate.middleware.js';

const router = Router();

const idParamSchema = {
  params: z.object({
    id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid file ID'),
  }),
};

router.use(protect);

router.post('/upload', uploadChatFilesMiddleware, uploadFiles);
router.get('/:id', validate(idParamSchema), getFileById);

export default router;
