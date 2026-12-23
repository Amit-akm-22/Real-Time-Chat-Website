import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { createMessage, getMessagesByTarget } from '../controllers/message.controller.js';
import protect from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';

const router = Router();

const getMessagesSchema = {
  params: z.object({
    conversationId: z
      .string()
      .refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid conversation or room ID'),
  }),
};

const attachmentRefSchema = z.union([
  z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid attachment ID'),
  z.object({
    fileId: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid fileId'),
  }),
]);

const createMessageSchema = {
  body: z
    .object({
      conversationId: z
        .string()
        .refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid conversationId')
        .optional()
        .nullable(),
      roomId: z
        .string()
        .refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid roomId')
        .optional()
        .nullable(),
      content: z
        .string()
        .trim()
        .max(4000, 'Message cannot exceed 4000 characters')
        .optional()
        .default(''),
      messageType: z.enum(['text', 'image', 'file', 'system']).optional().default('text'),
      attachments: z.array(attachmentRefSchema).max(4).optional().default([]),
      clientMessageId: z.string().trim().max(100).optional().nullable(),
    })
    .refine((data) => Boolean(data.conversationId) !== Boolean(data.roomId), {
      message: 'Provide either conversationId or roomId, not both.',
      path: ['conversationId'],
    })
    .refine(
      (data) => Boolean(data.content?.trim()) || (Array.isArray(data.attachments) && data.attachments.length > 0),
      {
        message: 'Message content or at least one attachment is required.',
        path: ['content'],
      }
    ),
};

router.use(protect);

router.get('/:conversationId', validate(getMessagesSchema), getMessagesByTarget);
router.post('/', validate(createMessageSchema), createMessage);

export default router;
