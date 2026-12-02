import { Router, Response } from 'express';
import { asyncHandler } from '../middleware/errorHandler';
import { optionalAuth, AuthenticatedRequest } from '../middleware/auth';
import { getActiveBulletins, getBulletinsForStopLine, getBulletinsForUserFavorites, syncBulletins } from '../services/bulletins';
import pino from 'pino';

const logger = pino({ name: 'bulletins-routes' });

const router = Router();

router.get('/', optionalAuth, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const bulletins = await getActiveBulletins();
  res.json({ bulletins });
}));

router.get('/stop/:stopId/line/:lineCode', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { stopId, lineCode } = req.params;
  const bulletins = await getBulletinsForStopLine(stopId, lineCode);
  res.json({ bulletins });
}));

router.get('/favorites', optionalAuth, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    res.json({ bulletins: [] });
    return;
  }
  const bulletins = await getBulletinsForUserFavorites(req.user.userId);
  res.json({ bulletins });
}));

router.post('/sync', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  // In production, add admin authentication here
  const result = await syncBulletins();
  res.json({ message: 'Bulletins synced', ...result });
}));

export default router;