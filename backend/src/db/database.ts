import Database from 'better-sqlite3';
import { mkdirSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { config } from '../config';
import pino from 'pino';

const logger = pino({ name: 'database' });

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

let db: Database.Database | null = null;

export function getDatabase(): Database.Database {
  if (db) return db;

  const dbPath = resolve(__dirname, '../../', config.db.path);
  mkdirSync(dirname(dbPath), { recursive: true });

  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');

  logger.info({ path: dbPath }, 'Database connected');
  return db;
}

export function closeDatabase(): void {
  if (db) {
    db.close();
    db = null;
    logger.info('Database closed');
  }
}

export function runMigrations(): void {
  const database = getDatabase();

  // Users table
  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Stops table (from GTFS)
  database.exec(`
    CREATE TABLE IF NOT EXISTS stops (
      stop_id TEXT PRIMARY KEY,
      stop_name TEXT NOT NULL,
      stop_lat REAL,
      stop_lon REAL,
      location_type INTEGER DEFAULT 0,
      parent_station TEXT,
      wheelchair_boarding INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Lines/Routes table (from GTFS)
  database.exec(`
    CREATE TABLE IF NOT EXISTS lines (
      line_code TEXT PRIMARY KEY,
      route_id TEXT UNIQUE,
      route_short_name TEXT,
      route_long_name TEXT,
      route_type INTEGER, -- 0=Tram, 1=Subway, 2=Rail, 3=Bus, etc.
      route_color TEXT,
      route_text_color TEXT,
      agency_id TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Line routes (capolinea-capolinea)
  database.exec(`
    CREATE TABLE IF NOT EXISTS line_routes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      line_code TEXT NOT NULL,
      direction TEXT NOT NULL, -- '0' or '1' or 'andata'/'ritorno'
      direction_name TEXT, -- e.g., 'Capolinea A → Capolinea B'
      origin_stop_id TEXT,
      destination_stop_id TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (line_code) REFERENCES lines(line_code),
      FOREIGN KEY (origin_stop_id) REFERENCES stops(stop_id),
      FOREIGN KEY (destination_stop_id) REFERENCES stops(stop_id),
      UNIQUE(line_code, direction)
    );
  `);

  // Stop lines (which lines pass through which stops)
  database.exec(`
    CREATE TABLE IF NOT EXISTS stop_lines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      stop_id TEXT NOT NULL,
      line_code TEXT NOT NULL,
      direction TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (stop_id) REFERENCES stops(stop_id),
      FOREIGN KEY (line_code) REFERENCES lines(line_code),
      UNIQUE(stop_id, line_code, direction)
    );
  `);

  // Favorites table
  database.exec(`
    CREATE TABLE IF NOT EXISTS favorites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      stop_id TEXT NOT NULL,
      line_code TEXT NOT NULL,
      direction TEXT NOT NULL,
      custom_name TEXT,
      sort_order INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (stop_id) REFERENCES stops(stop_id),
      FOREIGN KEY (line_code) REFERENCES lines(line_code),
      UNIQUE(user_id, stop_id, line_code, direction)
    );
  `);

  // Bulletins/Alerts table
  database.exec(`
    CREATE TABLE IF NOT EXISTS bulletins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bulletin_id TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      severity TEXT, -- 'info', 'warning', 'critical'
      publication_date DATETIME NOT NULL,
      expiration_date DATETIME NOT NULL,
      affected_lines TEXT, -- JSON array of line codes
      affected_stops TEXT, -- JSON array of stop_ids
      url TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Refresh tokens blacklist
  database.exec(`
    CREATE TABLE IF NOT EXISTS token_blacklist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token_hash TEXT UNIQUE NOT NULL,
      expires_at DATETIME NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // GTFS sync log
  database.exec(`
    CREATE TABLE IF NOT EXISTS gtfs_sync_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      status TEXT NOT NULL, -- 'success', 'partial', 'failed'
      stops_count INTEGER,
      lines_count INTEGER,
      routes_count INTEGER,
      error_message TEXT,
      started_at DATETIME NOT NULL,
      completed_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Create indexes
  database.exec(`
    CREATE INDEX IF NOT EXISTS idx_stops_name ON stops(stop_name);
    CREATE INDEX IF NOT EXISTS idx_lines_route_short_name ON lines(route_short_name);
    CREATE INDEX IF NOT EXISTS idx_stop_lines_stop_id ON stop_lines(stop_id);
    CREATE INDEX IF NOT EXISTS idx_stop_lines_line_code ON stop_lines(line_code);
    CREATE INDEX IF NOT EXISTS idx_favorites_user_id ON favorites(user_id);
    CREATE INDEX IF NOT EXISTS idx_bulletins_dates ON bulletins(publication_date, expiration_date);
    CREATE INDEX IF NOT EXISTS idx_token_blacklist_expires ON token_blacklist(expires_at);
  `);

  logger.info('Database migrations completed');
}