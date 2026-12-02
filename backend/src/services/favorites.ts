import { getDatabase } from '../db/database';
import { atmApi, TheoreticalSchedule } from './atmApi';
import pino from 'pino';

const logger = pino({ name: 'favorites' });

export interface Favorite {
  id: number;
  userId: number;
  stopId: string;
  lineCode: string;
  direction: string;
  customName?: string;
  sortOrder: number;
  createdAt: string;
  // Enriched data
  stopName?: string;
  lineName?: string;
  directionName?: string;
  nextPassage?: {
    time: string;
    waitTime?: number;
    isRealTime: boolean;
  };
}

export interface CreateFavoriteInput {
  stopId: string;
  lineCode: string;
  direction: string;
  customName?: string;
}

export async function getFavorites(userId: number): Promise<Favorite[]> {
  const db = getDatabase();
  const favorites = db.prepare(`
    SELECT f.*, s.stop_name, l.route_short_name as line_name
    FROM favorites f
    JOIN stops s ON f.stop_id = s.stop_id
    JOIN lines l ON f.line_code = l.line_code
    WHERE f.user_id = ?
    ORDER BY f.sort_order, f.created_at
  `).all(userId) as Favorite[];

  // Enrich with real-time data
  for (const fav of favorites) {
    try {
      const schedule = await atmApi.getTheoreticalSchedule(fav.stopId, fav.lineCode, fav.direction);
      if (schedule.passages.length > 0) {
        const next = schedule.passages[0];
        fav.nextPassage = {
          time: next.time,
          waitTime: next.waitTime,
          isRealTime: next.isRealTime,
        };
      }
      fav.stopName = schedule.stopName;
    } catch (error) {
      logger.warn({ favoriteId: fav.id, err: error }, 'Failed to enrich favorite with real-time data');
    }
  }

  return favorites;
}

export async function getFavoriteById(userId: number, favoriteId: number): Promise<Favorite | null> {
  const db = getDatabase();
  const favorite = db.prepare(`
    SELECT f.*, s.stop_name, l.route_short_name as line_name
    FROM favorites f
    JOIN stops s ON f.stop_id = s.stop_id
    JOIN lines l ON f.line_code = l.line_code
    WHERE f.id = ? AND f.user_id = ?
  `).get(favoriteId, userId) as Favorite | undefined;

  return favorite || null;
}

export async function createFavorite(userId: number, input: CreateFavoriteInput): Promise<Favorite> {
  const db = getDatabase();

  // Verify stop and line exist
  const stop = db.prepare('SELECT stop_name FROM stops WHERE stop_id = ?').get(input.stopId) as { stop_name: string } | undefined;
  const line = db.prepare('SELECT route_short_name FROM lines WHERE line_code = ?').get(input.lineCode) as { route_short_name: string } | undefined;

  if (!stop) throw new Error('Stop not found');
  if (!line) throw new Error('Line not found');

  // Get max sort_order
  const maxOrder = db.prepare('SELECT MAX(sort_order) as max FROM favorites WHERE user_id = ?').get(userId) as { max: number } | undefined;
  const sortOrder = (maxOrder?.max ?? -1) + 1;

  const result = db.prepare(`
    INSERT INTO favorites (user_id, stop_id, line_code, direction, custom_name, sort_order)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(userId, input.stopId, input.lineCode, input.direction, input.customName?.trim() || null, sortOrder);

  const favorite = await getFavoriteById(userId, Number(result.lastInsertRowid));
  if (!favorite) throw new Error('Failed to create favorite');

  logger.info({ userId, favoriteId: favorite.id }, 'Favorite created');
  return favorite;
}

export async function updateFavorite(userId: number, favoriteId: number, data: { customName?: string; sortOrder?: number }): Promise<Favorite | null> {
  const db = getDatabase();
  const updates: string[] = [];
  const params: unknown[] = [];

  if (data.customName !== undefined) {
    updates.push('custom_name = ?');
    params.push(data.customName.trim() || null);
  }
  if (data.sortOrder !== undefined) {
    updates.push('sort_order = ?');
    params.push(data.sortOrder);
  }

  if (updates.length === 0) return getFavoriteById(userId, favoriteId);

  updates.push('updated_at = CURRENT_TIMESTAMP');
  params.push(favoriteId, userId);

  const result = db.prepare(`UPDATE favorites SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`).run(...params);

  if (result.changes === 0) return null;
  return getFavoriteById(userId, favoriteId);
}

export async function deleteFavorite(userId: number, favoriteId: number): Promise<boolean> {
  const db = getDatabase();
  const result = db.prepare('DELETE FROM favorites WHERE id = ? AND user_id = ?').run(favoriteId, userId);
  return result.changes > 0;
}

export async function reorderFavorites(userId: number, favoriteIds: number[]): Promise<void> {
  const db = getDatabase();
  const transaction = db.transaction((ids: number[]) => {
    const stmt = db.prepare('UPDATE favorites SET sort_order = ? WHERE id = ? AND user_id = ?');
    for (let i = 0; i < ids.length; i++) {
      stmt.run(i, ids[i], userId);
    }
  });
  transaction(favoriteIds);
  logger.info({ userId, count: favoriteIds.length }, 'Favorites reordered');
}

export async function getFavoriteCount(userId: number): Promise<number> {
  const db = getDatabase();
  const result = db.prepare('SELECT COUNT(*) as count FROM favorites WHERE user_id = ?').get(userId) as { count: number };
  return result.count;
}

export async function isFavorite(userId: number, stopId: string, lineCode: string, direction: string): Promise<boolean> {
  const db = getDatabase();
  const result = db.prepare('SELECT 1 FROM favorites WHERE user_id = ? AND stop_id = ? AND line_code = ? AND direction = ?').get(userId, stopId, lineCode, direction);
  return !!result;
}