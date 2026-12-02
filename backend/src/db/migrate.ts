import { runMigrations, getDatabase, closeDatabase } from './database';
import pino from 'pino';

const logger = pino({ name: 'migrate' });

try {
  logger.info('Running database migrations...');
  runMigrations();
  logger.info('Migrations completed successfully');
} catch (error) {
  logger.error({ err: error }, 'Migration failed');
  process.exit(1)
} finally {
  closeDatabase();
}