import { Router, Response } from 'express';
import { z } from 'zod';
import { asyncHandler, NotFoundError } from '../middleware/errorHandler';
import { optionalAuth, AuthenticatedRequest } from '../middleware/auth';
import { getDatabase } from '../db/database';
import { atmApi, TheoreticalSchedule, LineRoute, PDFBooklet } from '../services/atmApi';
import { getBulletinsForStopLine } from '../services/bulletins';
import pino from 'pino';

const logger = pino({ name: 'schedule-routes' });

const router = Router();

const scheduleSchema = z.object({
  stopId: z.string().min(1),
  lineCode: z.string().min(1),
  direction: z.string().min(1),
});

router.get('/:stopId/:lineCode/:direction', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const params = scheduleSchema.parse(req.params);
  const { stopId, lineCode, direction } = params;

  // Get stop and line info from local DB
  const db = getDatabase();
  const stop = db.prepare('SELECT stop_name FROM stops WHERE stop_id = ?').get(stopId) as { stop_name: string } | undefined;
  const line = db.prepare('SELECT route_short_name, route_long_name, route_type, route_color, route_text_color FROM lines WHERE line_code = ?').get(lineCode) as {
    route_short_name: string | null;
    route_long_name: string | null;
    route_type: number;
    route_color: string | null;
    route_text_color: string | null;
  } | undefined;

  if (!stop) {
    throw new NotFoundError('Stop');
  }
  if (!line) {
    throw new NotFoundError('Line');
  }

  // Get theoretical schedule from ATM API
  let schedule: TheoreticalSchedule;
  try {
    schedule = await atmApi.getTheoreticalSchedule(stopId, lineCode, direction);
  } catch (error) {
    logger.error({ stopId, lineCode, direction, err: error }, 'Failed to get schedule from ATM API');
    throw new NotFoundError('Schedule data');
  }

  // Get line route (capolinea-capolinea)
  let lineRoute: LineRoute | null = null;
  try {
    lineRoute = await atmApi.getLineRoute(lineCode, direction);
  } catch (error) {
    logger.warn({ lineCode, direction, err: error }, 'Failed to get line route');
  }

  // Get PDF booklet URLs
  let pdfBooklet: PDFBooklet | null = null;
  try {
    pdfBooklet = await atmApi.getPDFBooklet(lineCode);
  } catch (error) {
    logger.warn({ lineCode, err: error }, 'Failed to get PDF booklet');
  }

  // Get active bulletins for this stop/line
  let bulletins = await getBulletinsForStopLine(stopId, lineCode);

  res.json({
    stop: {
      stopId,
      stopName: stop.stop_name,
    },
    line: {
      lineCode,
      lineName: line.route_short_name || line.route_long_name || lineCode,
      type: mapRouteType(line.route_type),
      color: line.route_color,
      textColor: line.route_text_color,
    },
    direction,
    schedule: {
      passages: schedule.passages,
    },
    route: lineRoute ? {
      directionName: lineRoute.directionName,
      origin: lineRoute.origin,
      destination: lineRoute.destination,
      stops: lineRoute.stops,
    } : null,
    pdfBooklet: pdfBooklet?.urls || [],
    bulletins: bulletins.map(b => ({
      id: b.id,
      title: b.title,
      description: b.description,
      severity: b.severity,
      publicationDate: b.publicationDate,
      expirationDate: b.expirationDate,
      url: b.url,
    })),
  });
}));

router.get('/:stopId/:lineCode/:direction/realtime', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const params = scheduleSchema.parse(req.params);
  const { stopId, lineCode, direction } = params;

  const waitTime = await atmApi.getRealTimeWait(stopId, lineCode, direction);

  res.json({
    stopId,
    lineCode,
    direction,
    waitTime, // minutes, null if not available
    timestamp: new Date().toISOString(),
  });
}));

router.get('/lines/:lineCode/route/:direction', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { lineCode, direction } = req.params;
  const lineRoute = await atmApi.getLineRoute(lineCode, direction);
  res.json(lineRoute);
}));

router.get('/lines/:lineCode/pdf', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { lineCode } = req.params;
  const pdfBooklet = await atmApi.getPDFBooklet(lineCode);
  res.json(pdfBooklet);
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