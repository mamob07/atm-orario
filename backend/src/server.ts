import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { config } from './config';
import { runMigrations, getDatabase, closeDatabase } from './db/database';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { syncGTFS } from './services/gtfsSync';
import { syncBulletins } from './services/bulletins';
import authRoutes from './routes/auth';
import stopsRoutes from './routes/stops';
import scheduleRoutes from './routes/schedule';
import favoritesRoutes from './routes/favorites';
import bulletinsRoutes from './routes/bulletins';
import cron from 'node-cron';
import pino from 'pino';
import pinoHttp from 'pino-http';

const logger = pino({ name: 'server', level: config.logLevel });

const app = express();

// Trust proxy for rate limiting behind nginx
app.set('trust proxy', 1);

// Logging - let pinoHttp create its own logger
app.use(pinoHttp({
  level: config.logLevel,
  customLogLevel: (req, res, err) => {
    if (res.statusCode >= 500 || err) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  },
  customSuccessMessage: (req, res) => `${req.method} ${req.url} ${res.statusCode}`,
  customErrorMessage: (req, res, err) => `${req.method} ${req.url} ${res.statusCode} - ${err?.message}`,
}));

// Attach our logger to app for use in routes
app.use((req, res, next) => {
  req.log = logger as any;
  next();
});

// Security
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: false, // We'll set our own if needed
}));

// CORS
app.use(cors({
  origin: config.frontend.url,
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Compression
app.use(compression());

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Rate limiting
const limiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.maxRequests,
  keyGenerator: (req) => req.ip || 'unknown',
  message: { error: 'Too many requests, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

// Health check (no rate limit)
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    env: config.env,
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/stops', stopsRoutes);
app.use('/api/schedule', scheduleRoutes);
app.use('/api/favorites', favoritesRoutes);
app.use('/api/bulletins', bulletinsRoutes);

// 404 handler
app.use(notFoundHandler);

// Error handler
app.use(errorHandler);

// Initialize database
runMigrations();

// Start cron jobs
function startCronJobs(): void {
  // GTFS sync daily at 02:00
  cron.schedule(config.gtfs.syncCron, async () => {
    logger.info('Starting scheduled GTFS sync...');
    try {
      await syncGTFS();
      logger.info('Scheduled GTFS sync completed');
    } catch (error) {
      logger.error({ err: error }, 'Scheduled GTFS sync failed');
    }
  }, {
    scheduled: true,
    timezone: 'Europe/Rome',
  });

  // Bulletins sync every 30 minutes
  cron.schedule('*/30 * * * *', async () => {
    logger.info('Starting scheduled bulletins sync...');
    try {
      await syncBulletins();
      logger.info('Scheduled bulletins sync completed');
    } catch (error) {
      logger.error({ err: error }, 'Scheduled bulletins sync failed');
    }
  }, {
    scheduled: true,
    timezone: 'Europe/Rome',
  });

  // Clean up expired tokens daily at 03:00
  cron.schedule('0 3 * * *', async () => {
    const { cleanupBlacklistedTokens } = await import('./services/auth.js');
    try {
      const cleaned = await cleanupBlacklistedTokens();
      logger.info({ cleaned }, 'Cleaned up expired tokens');
    } catch (error) {
      logger.error({ err: error }, 'Token cleanup failed');
    }
  }, {
    scheduled: true,
    timezone: 'Europe/Rome',
  });

  logger.info('Cron jobs started');
}

startCronJobs();

// Graceful shutdown
let isShuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.info({ signal }, 'Shutting down...');

  // Stop accepting new connections
  server.close(() => {
    logger.info('HTTP server closed');
  });

  // Close database
  closeDatabase();

  // Force exit after 10 seconds
  setTimeout(() => {
    logger.error('Forced shutdown');
    process.exit(1);
  }, 10000);
}

const server = app.listen(config.port, config.host, () => {
  logger.info({ host: config.host, port: config.port, env: config.env }, 'Server started');
});

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export { app };