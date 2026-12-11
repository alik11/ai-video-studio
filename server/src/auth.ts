import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { config } from './config.js';
import { getDb } from './db.js';

export type User = {
  id: string;
  email: string;
  name: string;
  role: 'user' | 'admin';
  credits: number;
  plan: string;
  created_at: string;
};

declare global {
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

const COOKIE = 'avs_token';

export function setAuthCookie(res: Response, userId: string) {
  const token = jwt.sign({ sub: userId }, config.jwtSecret, { expiresIn: '7d' });
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.nodeEnv === 'production',
    maxAge: 7 * 24 * 3600 * 1000,
    path: '/',
  });
}

export function clearAuthCookie(res: Response) {
  res.clearCookie(COOKIE, { path: '/' });
}

export async function findUserById(id: string): Promise<User | null> {
  const db = await getDb();
  const { rows } = await db.query(
    `SELECT id, email, name, role, credits, plan, created_at FROM users WHERE id = $1`,
    [id],
  );
  return (rows[0] as User) ?? null;
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.cookies?.[COOKIE];
    if (!token) return res.status(401).json({ error: 'Giriş yapmalısınız.' });
    const payload = jwt.verify(token, config.jwtSecret) as { sub?: string };
    if (!payload.sub) return res.status(401).json({ error: 'Geçersiz oturum.' });
    const user = await findUserById(payload.sub);
    if (!user) {
      clearAuthCookie(res);
      return res.status(401).json({ error: 'Oturum geçersiz.' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Oturum süresi doldu, tekrar giriş yapın.' });
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.user?.role !== 'admin') return res.status(403).json({ error: 'Yönetici yetkisi gerekli.' });
  next();
}

export async function createUser(email: string, password: string, name: string) {
  const db = await getDb();
  const hash = await bcrypt.hash(password, 10);
  const id = randomUUID();
  const role = config.adminEmail && email.toLowerCase() === config.adminEmail ? 'admin' : 'user';
  await db.query(
    `INSERT INTO users (id, email, password_hash, name, role, credits) VALUES ($1,$2,$3,$4,$5,$6)`,
    [id, email.toLowerCase(), hash, name, role, config.freeCredits],
  );
  if (config.freeCredits > 0) {
    await db.query(
      `INSERT INTO credit_ledger (id, user_id, delta, reason) VALUES ($1,$2,$3,$4)`,
      [randomUUID(), id, config.freeCredits, 'Ücretsiz başlangıç kredisi'],
    );
  }
  return (await findUserById(id))!;
}

export async function verifyPassword(email: string, password: string) {
  const db = await getDb();
  const { rows } = await db.query(`SELECT * FROM users WHERE lower(email) = $1`, [
    email.toLowerCase().trim(),
  ]);
  const row = rows[0];
  if (!row) return null;
  const ok = await bcrypt.compare(password, row.password_hash);
  if (!ok) return null;
  return (await findUserById(row.id))!;
}

export function publicUser(u: User) {
  return { id: u.id, email: u.email, name: u.name, role: u.role, credits: u.credits, plan: u.plan, createdAt: u.created_at };
}
