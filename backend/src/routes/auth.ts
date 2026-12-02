import { Router, Response } from 'express';
import { z } from 'zod';
import { asyncHandler, ValidationError } from '../middleware/errorHandler';
import { authenticate, AuthenticatedRequest, requireRefreshToken } from '../middleware/auth';
import {
  registerUser,
  loginUser,
  refreshTokens,
  logoutUser,
  getUserById,
  updateUser,
  changePassword,
  generateTokens,
} from '../services/auth';
import pino from 'pino';

const logger = pino({ name: 'auth-routes' });

const router = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  name: z.string().min(1).max(100).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

const updateProfileSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  email: z.string().email().optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string(),
  newPassword: z.string().min(8).max(128),
});

router.post('/register', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const data = registerSchema.parse(req.body);
  const user = await registerUser(data.email, data.password, data.name);
  const tokens = generateTokens(user.id, user.email);

  // Set refresh token as httpOnly cookie
  res.cookie('refreshToken', tokens.refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: '/api/auth',
  });

  res.status(201).json({
    user,
    accessToken: tokens.accessToken,
    expiresIn: tokens.expiresIn,
  });
}));

router.post('/login', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const data = loginSchema.parse(req.body);
  const result = await loginUser(data.email, data.password);

  if (!result) {
    throw new ValidationError('Invalid email or password');
  }

  const { user, tokens } = result;

  res.cookie('refreshToken', tokens.refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/auth',
  });

  res.json({
    user,
    accessToken: tokens.accessToken,
    expiresIn: tokens.expiresIn,
  });
}));

router.post('/refresh', requireRefreshToken, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const refreshToken = req.cookies?.refreshToken || req.body?.refreshToken;
  const tokens = await refreshTokens(refreshToken!);

  if (!tokens) {
    throw new ValidationError('Invalid or expired refresh token');
  }

  res.cookie('refreshToken', tokens.refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/auth',
  });

  res.json({
    accessToken: tokens.accessToken,
    expiresIn: tokens.expiresIn,
  });
}));

router.post('/logout', authenticate, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const accessToken = req.headers.authorization?.slice(7);
  const refreshToken = req.cookies?.refreshToken;

  if (accessToken && refreshToken) {
    await logoutUser(accessToken, refreshToken);
  }

  res.clearCookie('refreshToken', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/auth',
  });

  res.json({ message: 'Logged out successfully' });
}));

router.get('/me', authenticate, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const user = await getUserById(req.user!.userId);
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  res.json({ user });
}));

router.patch('/me', authenticate, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const data = updateProfileSchema.parse(req.body);
  const user = await updateUser(req.user!.userId, data);
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  res.json({ user });
}));

router.post('/change-password', authenticate, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const data = changePasswordSchema.parse(req.body);
  const success = await changePassword(req.user!.userId, data.currentPassword, data.newPassword);
  if (!success) {
    throw new ValidationError('Current password is incorrect');
  }
  res.json({ message: 'Password changed successfully' });
}));

export default router;