import pg from 'pg';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { config } from './config.js';

export type Db = {
  query: (sql: string, params?: unknown[]) => Promise<{ rows: any[] }>;
  close: () => Promise<void>;
};

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  credits INTEGER NOT NULL DEFAULT 0,
  plan TEXT NOT NULL DEFAULT 'free',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS password_resets (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS videos (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  prompt TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  provider_job_id TEXT,
  video_url TEXT,
  error TEXT,
  params JSONB NOT NULL DEFAULT '{}'::jsonb,
  favorite BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS videos_user_idx ON videos(user_id, created_at DESC);
CREATE TABLE IF NOT EXISTS credit_ledger (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  video_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS error_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  message TEXT NOT NULL,
  context JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;

let db: Db | null = null;

export async function getDb(): Promise<Db> {
  if (db) return db;

  if (config.databaseUrl) {
    const pool = new pg.Pool({
      connectionString: config.databaseUrl,
      ssl: config.databaseUrl.includes('localhost') ? false : { rejectUnauthorized: false },
      max: 10,
    });
    db = {
      query: async (sql, params = []) => pool.query(sql, params as any[]),
      close: () => pool.end(),
    };
  } else {
    if (config.pgliteDir !== 'memory') fs.mkdirSync(config.pgliteDir, { recursive: true });
    const lite = config.pgliteDir === 'memory' ? new PGlite() : new PGlite(config.pgliteDir);
    db = {
      query: async (sql, params = []) => (await lite.query(sql, params)) as { rows: any[] },
      close: () => lite.close(),
    };
  }

  for (const stmt of SCHEMA.split(';').map((s) => s.trim()).filter(Boolean)) {
    await db.query(stmt);
  }
  if (config.adminEmail) {
    await db.query(`UPDATE users SET role = 'admin' WHERE lower(email) = $1`, [config.adminEmail]);
  }
  return db;
}

export async function logError(userId: string | null, message: string, context: unknown = {}) {
  try {
    const d = await getDb();
    const { randomUUID } = await import('node:crypto');
    await d.query(`INSERT INTO error_logs (id, user_id, message, context) VALUES ($1,$2,$3,$4)`, [
      randomUUID(), userId, message.slice(0, 1000), JSON.stringify(context),
    ]);
  } catch (err) {
    console.error('error_logs yazılamadı:', err);
  }
}
