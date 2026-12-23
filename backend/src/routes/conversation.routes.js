import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import {
  acceptConversation,
  createOrGetDirectConversation,
  getConversationById,
  getConversationMessages,
  getConversations,
  markConversationAsRead,
  toggleFavouriteConversation,
} from '../controllers/conversation.controller.js';
import protect from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';

const router = Router();

const idParamSchema = {
  params: z.object({
    id: z
      .string()
      .refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid conversation ID'),
  }),
};

const directConversationSchema = {
  body: z
    .object({
      recipientId: z.string().optional(),
      userId: z.string().optional(),
    })
    .refine(
      (data) => {
        const id = data.recipientId || data.userId;
        return Boolean(id && mongoose.Types.ObjectId.isValid(id));
      },
      { message: 'Valid recipient user ID is required', path: ['recipientId'] }
    ),
};

router.use(protect);

router.get('/', getConversations);
router.post('/direct', validate(directConversationSchema), createOrGetDirectConversation);
router.get('/:id', validate(idParamSchema), getConversationById);
router.get('/:id/messages', validate(idParamSchema), getConversationMessages);
router.patch('/:id/favourite', validate(idParamSchema), toggleFavouriteConversation);
router.patch('/:id/accept', validate(idParamSchema), acceptConversation);
router.patch('/:id/read', validate(idParamSchema), markConversationAsRead);

export default router;
