import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import {
  createRoom,
  getRoomById,
  getRoomMembers,
  getRoomMessages,
  getRooms,
  joinRoom,
  joinRoomByCode,
  leaveRoom,
  markRoomAsRead,
} from '../controllers/room.controller.js';
import protect from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';

const router = Router();

const idParamSchema = {
  params: z.object({
    id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid room ID'),
  }),
};

const createRoomSchema = {
  body: z.object({
    name: z.string().trim().min(2, 'Room name must be at least 2 characters').max(60),
    description: z.string().trim().max(300, 'Description cannot exceed 300 characters').optional(),
    isPrivate: z.boolean().optional().default(false),
  }),
};

const joinByCodeSchema = {
  body: z.object({
    roomCode: z.string().trim().min(4, 'Room code is required').max(20),
  }),
};

const joinRoomSchema = {
  params: idParamSchema.params,
  body: z
    .object({
      roomCode: z.string().trim().max(20).optional(),
    })
    .optional(),
};

router.use(protect);

router.post('/', validate(createRoomSchema), createRoom);
router.get('/', getRooms);
router.post('/join-by-code', validate(joinByCodeSchema), joinRoomByCode);
router.get('/:id', validate(idParamSchema), getRoomById);
router.post('/:id/join', validate(joinRoomSchema), joinRoom);
router.post('/:id/leave', validate(idParamSchema), leaveRoom);
router.get('/:id/members', validate(idParamSchema), getRoomMembers);
router.get('/:id/messages', validate(idParamSchema), getRoomMessages);
router.patch('/:id/read', validate(idParamSchema), markRoomAsRead);

export default router;
