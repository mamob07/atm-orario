import { getDatabase, closeDatabase } from './database';
import pino from 'pino';

const logger = pino({ name: 'seed' });

try {
  const db = getDatabase();

  // Insert some common ATM lines if not present
  const lines = [
    { line_code: 'M1', route_id: 'M1', route_short_name: 'M1', route_long_name: 'Metropolitana Linea 1 (Rosso)', route_type: 1, route_color: 'FF0000', route_text_color: 'FFFFFF' },
    { line_code: 'M2', route_id: 'M2', route_short_name: 'M2', route_long_name: 'Metropolitana Linea 2 (Verde)', route_type: 1, route_color: '00A651', route_text_color: 'FFFFFF' },
    { line_code: 'M3', route_id: 'M3', route_short_name: 'M3', route_long_name: 'Metropolitana Linea 3 (Giallo)', route_type: 1, route_color: 'FFD200', route_text_color: '000000' },
    { line_code: 'M4', route_id: 'M4', route_short_name: 'M4', route_long_name: 'Metropolitana Linea 4 (Blu)', route_type: 1, route_color: '0078D4', route_text_color: 'FFFFFF' },
    { line_code: 'M5', route_id: 'M5', route_short_name: 'M5', route_long_name: 'Metropolitana Linea 5 (Lilla)', route_type: 1, route_color: 'A200FF', route_text_color: 'FFFFFF' },
  ];

  const insertLine = db.prepare(`
    INSERT OR IGNORE INTO lines (line_code, route_id, route_short_name, route_long_name, route_type, route_color, route_text_color)
    VALUES (@line_code, @route_id, @route_short_name, @route_long_name, @route_type, @route_color, @route_text_color)
  `);

  for (const line of lines) {
    insertLine.run(line);
  }

  logger.info({ count: lines.length }, 'Seed data inserted');
} catch (error) {
  logger.error({ err: error }, 'Seed failed');
  process.exit(1);
} finally {
  closeDatabase();
}