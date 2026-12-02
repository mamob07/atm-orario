import { getDatabase } from '../db/database';
import { atmApi, Bulletin } from './atmApi';
import pino from 'pino';

const logger = pino({ name: 'bulletins' });

export interface EnrichedBulletin extends Bulletin {
  isActive: boolean;
  relevanceScore: number; // Higher = more relevant to user's context
}

export async function syncBulletins(): Promise<{ added: number; updated: number; removed: number }> {
  try {
    logger.info('Syncing bulletins from ATM API...');
    const apiBulletins = await atmApi.getBulletins();
    const db = getDatabase();

    let added = 0;
    let updated = 0;

    const upsertBulletin = db.prepare(`
      INSERT INTO bulletins (bulletin_id, title, description, severity, publication_date, expiration_date, affected_lines, affected_stops, url, updated_at)
      VALUES (@bulletin_id, @title, @description, @severity, @publication_date, @expiration_date, @affected_lines, @affected_stops, @url, CURRENT_TIMESTAMP)
      ON CONFLICT(bulletin_id) DO UPDATE SET
        title = excluded.title,
        description = excluded.description,
        severity = excluded.severity,
        publication_date = excluded.publication_date,
        expiration_date = excluded.expiration_date,
        affected_lines = excluded.affected_lines,
        affected_stops = excluded.affected_stops,
        url = excluded.url,
        updated_at = CURRENT_TIMESTAMP
    `);

    for (const bulletin of apiBulletins) {
      const existing = db.prepare('SELECT 1 FROM bulletins WHERE bulletin_id = ?').get(bulletin.id);
      if (existing) {
        updated++;
      } else {
        added++;
      }

      upsertBulletin.run({
        bulletin_id: bulletin.id,
        title: bulletin.title,
        description: bulletin.description,
        severity: bulletin.severity,
        publication_date: bulletin.publicationDate,
        expiration_date: bulletin.expirationDate,
        affected_lines: JSON.stringify(bulletin.affectedLines),
        affected_stops: JSON.stringify(bulletin.affectedStops),
        url: bulletin.url || null,
      });
    }

    // Remove expired bulletins (older than 30 days past expiration)
    const removedResult = db.prepare(`
      DELETE FROM bulletins WHERE expiration_date < datetime('now', '-30 days')
    `).run();
    const removed = removedResult.changes;

    logger.info({ added, updated, removed }, 'Bulletins sync completed');
    return { added, updated, removed };
  } catch (error) {
    logger.error({ err: error }, 'Failed to sync bulletins');
    throw error;
  }
}

export async function getActiveBulletins(): Promise<EnrichedBulletin[]> {
  const db = getDatabase();
  const now = new Date().toISOString();

  const bulletins = db.prepare(`
    SELECT * FROM bulletins
    WHERE publication_date <= ? AND expiration_date >= ?
    ORDER BY
      CASE severity WHEN 'critical' THEN 0 WHEN 'warning' THEN 1 ELSE 2 END,
      publication_date DESC
  `).all(now, now) as Array<Bulletin & { affected_lines: string; affected_stops: string }>;

  return bulletins.map(b => ({
    ...b,
    affectedLines: JSON.parse(b.affected_lines || '[]'),
    affectedStops: JSON.parse(b.affected_stops || '[]'),
    isActive: true,
    relevanceScore: 0,
  }));
}

export async function getBulletinsForStopLine(stopId: string, lineCode: string): Promise<EnrichedBulletin[]> {
  const allBulletins = await getActiveBulletins();

  return allBulletins
    .filter(b => {
      const lineMatch = b.affectedLines.length === 0 || b.affectedLines.includes(lineCode);
      const stopMatch = b.affectedStops.length === 0 || b.affectedStops.includes(stopId);
      return lineMatch && stopMatch;
    })
    .map(b => ({
      ...b,
      relevanceScore: calculateRelevance(b, stopId, lineCode),
    }))
    .sort((a, b) => b.relevanceScore - a.relevanceScore);
}

export async function getBulletinsForUserFavorites(userId: number): Promise<EnrichedBulletin[]> {
  const db = getDatabase();
  const favorites = db.prepare(`
    SELECT DISTINCT stop_id, line_code FROM favorites WHERE user_id = ?
  `).all(userId) as Array<{ stop_id: string; line_code: string }>;

  if (favorites.length === 0) return [];

  const allBulletins = await getActiveBulletins();

  const relevantBulletins = allBulletins.filter(b => {
    return favorites.some(fav =>
      (b.affectedLines.length === 0 || b.affectedLines.includes(fav.line_code)) &&
      (b.affectedStops.length === 0 || b.affectedStops.includes(fav.stop_id))
    );
  });

  return relevantBulletins.map(b => ({
    ...b,
    relevanceScore: Math.max(
      ...favorites.map(fav => calculateRelevance(b, fav.stop_id, fav.line_code))
    ),
  })).sort((a, b) => b.relevanceScore - a.relevanceScore);
}

function calculateRelevance(bulletin: Bulletin, stopId: string, lineCode: string): number {
  let score = 0;

  // Direct stop match
  if (bulletin.affectedStops.includes(stopId)) score += 100;

  // Direct line match
  if (bulletin.affectedLines.includes(lineCode)) score += 50;

  // Severity bonus
  if (bulletin.severity === 'critical') score += 30;
  else if (bulletin.severity === 'warning') score += 15;

  // Sooner expiration = more urgent
  const daysUntilExpiry = (new Date(bulletin.expirationDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
  if (daysUntilExpiry <= 1) score += 20;
  else if (daysUntilExpiry <= 3) score += 10;

  return score;
}

export async function getBulletinById(bulletinId: string): Promise<EnrichedBulletin | null> {
  const db = getDatabase();
  const bulletin = db.prepare('SELECT * FROM bulletins WHERE bulletin_id = ?').get(bulletinId) as (Bulletin & { affected_lines: string; affected_stops: string }) | undefined;

  if (!bulletin) return null;

  return {
    ...bulletin,
    affectedLines: JSON.parse(bulletin.affected_lines || '[]'),
    affectedStops: JSON.parse(bulletin.affected_stops || '[]'),
    isActive: new Date(bulletin.publicationDate) <= new Date() && new Date(bulletin.expirationDate) >= new Date(),
    relevanceScore: 0,
  };
}