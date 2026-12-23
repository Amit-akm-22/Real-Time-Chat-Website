import { Router } from 'express';
import { z } from 'zod';
import {
  getMe,
  getSessionStatus,
  login,
  logout,
  logoutAll,
  refresh,
  register,
  updateProfile,
} from '../controllers/auth.controller.js';
import protect from '../middleware/auth.middleware.js';
import { authLimiter } from '../middleware/rateLimit.middleware.js';
import { validate } from '../middleware/validate.middleware.js';

const router = Router();

const registerSchema = {
  body: z
    .object({
      name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
      username: z
        .string()
        .trim()
        .toLowerCase()
        .min(3, 'Username must be at least 3 characters')
        .max(30, 'Username cannot exceed 30 characters')
        .regex(/^[a-z0-9_]+$/, 'Username may only contain letters, numbers, and underscores'),
      email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
      password: z
        .string()
        .min(8, 'Password must be at least 8 characters')
        .max(128, 'Password is too long'),
      confirmPassword: z.string().optional(),
    })
    .refine(
      (data) => !data.confirmPassword || data.password === data.confirmPassword,
      {
        message: 'Passwords do not match',
        path: ['confirmPassword'],
      }
    ),
};

const loginSchema = {
  body: z
    .object({
      identifier: z.string().trim().min(1).optional(),
      email: z.string().trim().min(1).optional(),
      username: z.string().trim().min(1).optional(),
      password: z.string().min(1, 'Password is required'),
      rememberMe: z.boolean().optional().default(true),
    })
    .refine((data) => Boolean(data.identifier || data.email || data.username), {
      message: 'Email or username is required',
      path: ['identifier'],
    }),
};

const updateProfileSchema = {
  body: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60).optional(),
    bio: z.string().trim().max(160, 'Bio cannot exceed 160 characters').optional(),
    avatar: z
      .string()
      .trim()
      .max(500)
      .refine(
        (val) => val === '' || /^https?:\/\/.+/.test(val),
        'Avatar must be a valid http/https URL'
      )
      .optional(),
  }),
};

router.post('/register', authLimiter, validate(registerSchema), register);
router.post('/login', authLimiter, validate(loginSchema), login);
router.get('/session', getSessionStatus);
router.post('/refresh', authLimiter, refresh);
router.post('/logout', logout);
router.post('/logout-all', protect, logoutAll);
router.get('/me', protect, getMe);
router.patch('/me', protect, validate(updateProfileSchema), updateProfile);

export default router;
