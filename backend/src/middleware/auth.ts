import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, verifyRefreshToken, isTokenBlacklisted, TokenPayload } from '../services/auth';
import pino from 'pino';

const logger = pino({ name: 'auth-middleware' });

export interface AuthenticatedRequest extends Request {
  user?: TokenPayload;
}

export const authenticate = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing or invalid authorization header' });
      return;
    }

    const token = authHeader.slice(7);

    // Check blacklist
    if (await isTokenBlacklisted(token)) {
      res.status(401).json({ error: 'Token has been revoked' });
      return;
    }

    const payload = verifyAccessToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Invalid or expired token' });
      return;
    }

    req.user = payload;
    next();
  } catch (error) {
    logger.error({ err: error }, 'Authentication error');
    res.status(500).json({ error: 'Authentication failed' });
  }
};

export const optionalAuth = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      next();
      return;
    }

    const token = authHeader.slice(7);

    if (await isTokenBlacklisted(token)) {
      next();
      return;
    }

    const payload = verifyAccessToken(token);
    if (payload) {
      req.user = payload;
    }
    next();
  } catch {
    next();
  }
};

export const requireRefreshToken = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const refreshToken = req.cookies?.refreshToken || req.body?.refreshToken;
    if (!refreshToken) {
      res.status(401).json({ error: 'Refresh token required' });
      return;
    }

    if (await isTokenBlacklisted(refreshToken)) {
      res.status(401).json({ error: 'Refresh token has been revoked' });
      return;
    }

    const payload = verifyRefreshToken(refreshToken);
    if (!payload) {
      res.status(401).json({ error: 'Invalid or expired refresh token' });
      return;
    }

    req.user = payload;
    next();
  } catch (error) {
    logger.error({ err: error }, 'Refresh token validation error');
    res.status(500).json({ error: 'Token validation failed' });
  }
};

export const rateLimitKeyGenerator = (req: Request): string => {
  return req.ip || req.socket.remoteAddress || 'unknown';
};