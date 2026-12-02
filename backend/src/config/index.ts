import * as dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(4000),
  HOST: z.string().default('0.0.0.0'),

  // Database
  DB_PATH: z.string().default('./data/atm.db'),

  // JWT
  JWT_SECRET: z.string().min(32),
  JWT_ACCESS_EXPIRY: z.string().default('15m'),
  JWT_REFRESH_EXPIRY: z.string().default('7d'),
  JWT_REFRESH_SECRET: z.string().min(32),

  // ATM API
  ATM_API_BASE_URL: z.string().url().default('https://atm-proxy.matteomobilio.eu.org'),
  ATM_API_TIMEOUT: z.coerce.number().default(10000),

  // GTFS
  GTFS_DATASET_URL: z.string().url().default('https://dati.comune.milano.it/dataset/ds929-orari-del-trasporto-pubblico-locale-nel-comune-di-milano-in-formato-gtfs'),
  GTFS_SYNC_CRON: z.string().default('0 2 * * *'), // Daily at 02:00
  GTFS_DOWNLOAD_TIMEOUT: z.coerce.number().default(60000),

  // Frontend URL (for CORS)
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),

  // Rate limiting
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(900000), // 15 minutes
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().default(100),

  // Logging
  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal']).default('info'),
});

const env = envSchema.parse(process.env);

export const config = {
  env: env.NODE_ENV,
  port: env.PORT,
  host: env.HOST,
  db: {
    path: env.DB_PATH,
  },
  jwt: {
    secret: env.JWT_SECRET,
    accessExpiry: env.JWT_ACCESS_EXPIRY,
    refreshExpiry: env.JWT_REFRESH_EXPIRY,
    refreshSecret: env.JWT_REFRESH_SECRET,
  },
  atmApi: {
    baseUrl: env.ATM_API_BASE_URL,
    timeout: env.ATM_API_TIMEOUT,
  },
  gtfs: {
    datasetUrl: env.GTFS_DATASET_URL,
    syncCron: env.GTFS_SYNC_CRON,
    downloadTimeout: env.GTFS_DOWNLOAD_TIMEOUT,
  },
  frontend: {
    url: env.FRONTEND_URL,
  },
  rateLimit: {
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    maxRequests: env.RATE_LIMIT_MAX_REQUESTS,
  },
  logLevel: env.LOG_LEVEL,
} as const;

export type Config = typeof config;