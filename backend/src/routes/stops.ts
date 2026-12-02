import { Router, Response } from 'express';
import { z } from 'zod';
import { asyncHandler, NotFoundError, ValidationError } from '../middleware/errorHandler';
import { optionalAuth, AuthenticatedRequest } from '../middleware/auth';
import { getDatabase } from '../db/database';
import { atmApi, StopLinesResponse } from '../services/atmApi';
import pino from 'pino';

const logger = pino({ name: 'stops-routes' });

const router = Router();

const searchSchema = z.object({
  q: z.string().min(1).max(100),
  limit: z.coerce.number().min(1).max(50).default(20),
});

router.get('/search', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { q, limit } = searchSchema.parse(req.query);
  const db = getDatabase();

  const stops = db.prepare(`
    SELECT stop_id, stop_name, stop_lat, stop_lon
    FROM stops
    WHERE stop_name LIKE ?
    ORDER BY
      CASE
        WHEN stop_name = ? THEN 0
        WHEN stop_name LIKE ? THEN 1
        WHEN stop_name LIKE ? THEN 2
        ELSE 3
      END,
      stop_name
    LIMIT ?
  `).all(
    `%${q}%`,
    q,
    `${q}%`,
    `%${q}%`,
    limit
  ) as Array<{ stop_id: string; stop_name: string; stop_lat: number | null; stop_lon: number | null }>;

  res.json({
    query: q,
    results: stops.map(s => ({
      stopId: s.stop_id,
      stopName: s.stop_name,
      lat: s.stop_lat,
      lon: s.stop_lon,
    })),
  });
}));

interface StopRow {
  stop_id: string;
  stop_name: string;
  stop_lat: number | null;
  stop_lon: number | null;
  location_type: number;
  parent_station: string | null;
}

router.get('/:stopId', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { stopId } = req.params;
  const db = getDatabase();

  const stop = db.prepare('SELECT * FROM stops WHERE stop_id = ?').get(stopId) as StopRow | undefined;
  if (!stop) {
    throw new NotFoundError('Stop');
  }

  res.json({
    stopId: stop.stop_id,
    stopName: stop.stop_name,
    lat: stop.stop_lat,
    lon: stop.stop_lon,
    locationType: stop.location_type,
    parentStation: stop.parent_station,
  });
}));

router.get('/:stopId/lines', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { stopId } = req.params;
  const db = getDatabase();

  // Check if stop exists
  const stop = db.prepare('SELECT stop_name FROM stops WHERE stop_id = ?').get(stopId) as { stop_name: string } | undefined;
  if (!stop) {
    throw new NotFoundError('Stop');
  }

  // Get lines from local DB first
  const localLines = db.prepare(`
    SELECT sl.line_code, sl.direction, l.route_short_name, l.route_long_name, l.route_type, l.route_color, l.route_text_color
    FROM stop_lines sl
    JOIN lines l ON sl.line_code = l.line_code
    WHERE sl.stop_id = ?
    ORDER BY l.route_short_name, sl.direction
  `).all(stopId) as Array<{
    line_code: string;
    direction: string;
    route_short_name: string | null;
    route_long_name: string | null;
    route_type: number;
    route_color: string | null;
    route_text_color: string | null;
  }>;

  let lines: StopLinesResponse['lines'] = localLines.map(l => ({
    lineCode: l.line_code,
    lineName: l.route_short_name || l.route_long_name || l.line_code,
    direction: l.direction,
    directionName: '', // Will be filled from ATM API if needed
    type: mapRouteType(l.route_type),
  }));

  // Try to enrich with ATM API for direction names
  try {
    const apiResponse = await atmApi.getStopLines(stopId);
    if (apiResponse.lines.length > 0) {
      lines = apiResponse.lines;
    }
  } catch (error) {
    logger.warn({ stopId, err: error }, 'Failed to enrich lines from ATM API, using local data');
  }

  res.json({
    stopId,
    stopName: stop.stop_name,
    lines,
  });
}));

router.get('/:stopId/lines/:lineCode/directions', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { stopId, lineCode } = req.params;
  const db = getDatabase();

  const directions = db.prepare(`
    SELECT DISTINCT direction FROM stop_lines
    WHERE stop_id = ? AND line_code = ?
  `).all(stopId, lineCode) as Array<{ direction: string }>;

  // Get direction names from line_routes
  const routeInfo = db.prepare(`
    SELECT direction, direction_name, origin_stop_id, destination_stop_id
    FROM line_routes
    WHERE line_code = ?
  `).all(lineCode) as Array<{ direction: string; direction_name: string | null; origin_stop_id: string | null; destination_stop_id: string | null }>;

  const directionMap = new Map(routeInfo.map(r => [r.direction, r]));

  const result = directions.map(d => {
    const info = directionMap.get(d.direction);
    return {
      direction: d.direction,
      directionName: info?.direction_name || `Direzione ${d.direction}`,
      originStopId: info?.origin_stop_id,
      destinationStopId: info?.destination_stop_id,
    };
  });

  res.json({
    stopId,
    lineCode,
    directions: result,
  });
}));

function mapRouteType(type: number): 'metro' | 'tram' | 'bus' | 'trolleybus' {
  switch (type) {
    case 0: return 'tram';
    case 1: return 'metro';
    case 2: return 'bus';
    default: return 'bus';
  }
}

export default router;