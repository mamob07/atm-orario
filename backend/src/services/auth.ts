import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import { getDatabase } from '../db/database';
import { config } from '../config';
import pino from 'pino';

const logger = pino({ name: 'auth' });

export interface TokenPayload {
  userId: number;
  email: string;
  type: 'access' | 'refresh';
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface User {
  id: number;
  email: string;
  name: string | null;
  createdAt: string;
}

const SALT_ROUNDS = 12;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

function generateAccessToken(payload: Omit<TokenPayload, 'type'>): string {
  return jwt.sign(
    { ...payload, type: 'access' },
    config.jwt.secret,
    { expiresIn: config.jwt.accessExpiry as jwt.SignOptions['expiresIn'] }
  );
}

function generateRefreshToken(payload: Omit<TokenPayload, 'type'>): string {
  return jwt.sign(
    { ...payload, type: 'refresh' },
    config.jwt.refreshSecret,
    { expiresIn: config.jwt.refreshExpiry as jwt.SignOptions['expiresIn'] }
  );
}

export function generateTokens(userId: number, email: string): AuthTokens {
  const accessToken = generateAccessToken({ userId, email });
  const refreshToken = generateRefreshToken({ userId, email });

  // Calculate expiry in seconds
  const decoded = jwt.decode(accessToken) as { exp: number };
  const expiresIn = decoded.exp - Math.floor(Date.now() / 1000);

  return { accessToken, refreshToken, expiresIn };
}

export function verifyAccessToken(token: string): TokenPayload | null {
  try {
    const decoded = jwt.verify(token, config.jwt.secret) as TokenPayload;
    if (decoded.type !== 'access') return null;
    return decoded;
  } catch {
    return null;
  }
}

export function verifyRefreshToken(token: string): TokenPayload | null {
  try {
    const decoded = jwt.verify(token, config.jwt.refreshSecret) as TokenPayload;
    if (decoded.type !== 'refresh') return null;
    return decoded;
  } catch {
    return null;
  }
}

export async function blacklistToken(token: string): Promise<void> {
  const db = getDatabase();
  const crypto = await import('crypto');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const decoded = jwt.decode(token) as { exp?: number } | null;

  if (decoded?.exp) {
    const expiresAt = new Date(decoded.exp * 1000).toISOString();
    db.prepare(`
      INSERT OR IGNORE INTO token_blacklist (token_hash, expires_at)
      VALUES (?, ?)
    `).run(tokenHash, expiresAt);
  }
}

export async function isTokenBlacklisted(token: string): Promise<boolean> {
  const db = getDatabase();
  const crypto = await import('crypto');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const result = db.prepare('SELECT 1 FROM token_blacklist WHERE token_hash = ?').get(tokenHash);
  return !!result;
}

export async function registerUser(email: string, password: string, name?: string): Promise<User> {
  const db = getDatabase();
  const passwordHash = await hashPassword(password);

  try {
    const result = db.prepare(`
      INSERT INTO users (email, password_hash, name)
      VALUES (?, ?, ?)
    `).run(email.toLowerCase().trim(), passwordHash, name?.trim() || null);

    const user = db.prepare('SELECT id, email, name, created_at FROM users WHERE id = ?').get(result.lastInsertRowid) as User;
    logger.info({ userId: user.id, email: user.email }, 'User registered');
    return user;
  } catch (error: any) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      throw new Error('Email already registered');
    }
    throw error;
  }
}

export async function loginUser(email: string, password: string): Promise<{ user: User; tokens: AuthTokens } | null> {
  const db = getDatabase();
  const user = db.prepare('SELECT id, email, password_hash, name, created_at FROM users WHERE email = ?').get(email.toLowerCase().trim()) as (User & { password_hash: string }) | undefined;

  if (!user) {
    logger.warn({ email }, 'Login attempt for non-existent user');
    return null;
  }

  const valid = await verifyPassword(password, user.password_hash);
  if (!valid) {
    logger.warn({ userId: user.id }, 'Invalid password');
    return null;
  }

  const tokens = generateTokens(user.id, user.email);
  const { password_hash, ...userWithoutPassword } = user;
  logger.info({ userId: user.id }, 'User logged in');
  return { user: userWithoutPassword, tokens };
}

export async function refreshTokens(refreshToken: string): Promise<AuthTokens | null> {
  // Check if token is blacklisted
  if (await isTokenBlacklisted(refreshToken)) {
    return null;
  }

  const payload = verifyRefreshToken(refreshToken);
  if (!payload) return null;

  // Blacklist old refresh token
  await blacklistToken(refreshToken);

  // Generate new tokens
  return generateTokens(payload.userId, payload.email);
}

export async function logoutUser(accessToken: string, refreshToken: string): Promise<void> {
  await Promise.all([
    blacklistToken(accessToken),
    blacklistToken(refreshToken),
  ]);
}

export async function getUserById(userId: number): Promise<User | null> {
  const db = getDatabase();
  const user = db.prepare('SELECT id, email, name, created_at FROM users WHERE id = ?').get(userId) as User | undefined;
  return user || null;
}

export async function updateUser(userId: number, data: { name?: string; email?: string }): Promise<User | null> {
  const db = getDatabase();
  const updates: string[] = [];
  const params: unknown[] = [];

  if (data.name !== undefined) {
    updates.push('name = ?');
    params.push(data.name.trim() || null);
  }
  if (data.email !== undefined) {
    updates.push('email = ?');
    params.push(data.email.toLowerCase().trim());
  }

  if (updates.length === 0) return getUserById(userId);

  updates.push('updated_at = CURRENT_TIMESTAMP');
  params.push(userId);

  db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...params);
  return getUserById(userId);
}

export async function changePassword(userId: number, currentPassword: string, newPassword: string): Promise<boolean> {
  const db = getDatabase();
  const user = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(userId) as { password_hash: string } | undefined;

  if (!user) return false;

  const valid = await verifyPassword(currentPassword, user.password_hash);
  if (!valid) return false;

  const newHash = await hashPassword(newPassword);
  db.prepare('UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(newHash, userId);
  return true;
}

export async function cleanupBlacklistedTokens(): Promise<number> {
  const db = getDatabase();
  const result = db.prepare('DELETE FROM token_blacklist WHERE expires_at < datetime("now")').run();
  return result.changes;
}