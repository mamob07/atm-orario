import { Router, Response } from 'express';
import { z } from 'zod';
import { asyncHandler, NotFoundError, ValidationError } from '../middleware/errorHandler';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import {
  getFavorites,
  getFavoriteById,
  createFavorite,
  updateFavorite,
  deleteFavorite,
  reorderFavorites,
  isFavorite,
} from '../services/favorites';
import pino from 'pino';

const logger = pino({ name: 'favorites-routes' });

const router = Router();

const createFavoriteSchema = z.object({
  stopId: z.string().min(1),
  lineCode: z.string().min(1),
  direction: z.string().min(1),
  customName: z.string().max(100).optional(),
});

const updateFavoriteSchema = z.object({
  customName: z.string().max(100).optional(),
  sortOrder: z.number().int().min(0).optional(),
});

const reorderSchema = z.object({
  favoriteIds: z.array(z.number().int().positive()).min(1),
});

router.get('/', authenticate, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const favorites = await getFavorites(req.user!.userId);
  res.json({ favorites });
}));

router.get('/check', authenticate, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { stopId, lineCode, direction } = req.query;
  if (!stopId || !lineCode || !direction) {
    throw new ValidationError('stopId, lineCode, and direction are required');
  }
  const exists = await isFavorite(req.user!.userId, stopId as string, lineCode as string, direction as string);
  res.json({ isFavorite: exists });
}));

router.post('/', authenticate, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const data = createFavoriteSchema.parse(req.body) as {
    stopId: string;
    lineCode: string;
    direction: string;
    customName?: string;
  };

  // Check if already exists
  const exists = await isFavorite(req.user!.userId, data.stopId, data.lineCode, data.direction);
  if (exists) {
    throw new ValidationError('This stop/line/direction is already in your favorites');
  }

  const favorite = await createFavorite(req.user!.userId, data);
  res.status(201).json({ favorite });
}));

router.get('/:id', authenticate, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    throw new ValidationError('Invalid favorite ID');
  }

  const favorite = await getFavoriteById(req.user!.userId, id);
  if (!favorite) {
    throw new NotFoundError('Favorite');
  }

  res.json({ favorite });
}));

router.patch('/:id', authenticate, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    throw new ValidationError('Invalid favorite ID');
  }

  const data = updateFavoriteSchema.parse(req.body);
  const favorite = await updateFavorite(req.user!.userId, id, data);
  if (!favorite) {
    throw new NotFoundError('Favorite');
  }

  res.json({ favorite });
}));

router.delete('/:id', authenticate, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    throw new ValidationError('Invalid favorite ID');
  }

  const deleted = await deleteFavorite(req.user!.userId, id);
  if (!deleted) {
    throw new NotFoundError('Favorite');
  }

  res.json({ message: 'Favorite deleted successfully' });
}));

router.post('/reorder', authenticate, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const data = reorderSchema.parse(req.body);
  await reorderFavorites(req.user!.userId, data.favoriteIds);
  res.json({ message: 'Favorites reordered successfully' });
}));

export default router;