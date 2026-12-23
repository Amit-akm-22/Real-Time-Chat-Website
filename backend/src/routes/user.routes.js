import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import {
  getCommunityStats,
  getOnlineUsers,
  getUserById,
  getUsers,
  searchUsers,
} from '../controllers/user.controller.js';
import protect from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';

const router = Router();

const objectIdParam = {
  params: z.object({
    id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid user ID'),
  }),
};

router.use(protect);

router.get('/', getUsers);
router.get('/search', searchUsers);
router.get('/online', getOnlineUsers);
router.get('/stats', getCommunityStats);
router.get('/:id', validate(objectIdParam), getUserById);

export default router;
