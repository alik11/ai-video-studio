import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { COSTS, config, providerReady } from '../config.js';
import { getDb } from '../db.js';
import { requireAdmin, requireAuth } from '../auth.js';

export const creditsRouter = Router();
creditsRouter.use(requireAuth);

creditsRouter.get('/', async (req, res) => {
  const db = await getDb();
  const { rows } = await db.query(
    `SELECT delta, reason, video_id, created_at FROM credit_ledger WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
    [req.user!.id],
  );
  res.json({ credits: req.user!.credits, plan: req.user!.plan, ledger: rows });
});

export const adminRouter = Router();
adminRouter.use(requireAuth, requireAdmin);

adminRouter.get('/stats', async (_req, res) => {
  const db = await getDb();
  const q = async (sql: string) => (await db.query(sql)).rows[0];
  const [users, videos, completed, failed, spent, errors] = await Promise.all([
    q(`SELECT count(*)::int AS n FROM users`),
    q(`SELECT count(*)::int AS n FROM videos`),
    q(`SELECT count(*)::int AS n FROM videos WHERE status = 'completed'`),
    q(`SELECT count(*)::int AS n FROM videos WHERE status = 'failed'`),
    q(`SELECT coalesce(sum(-delta),0)::int AS n FROM credit_ledger WHERE delta < 0`),
    q(`SELECT count(*)::int AS n FROM error_logs`),
  ]);
  res.json({
    users: users.n, videos: videos.n, completed: completed.n, failed: failed.n,
    creditsSpent: spent.n, errors: errors.n,
    byType: (await db.query(`SELECT type, count(*)::int AS n FROM videos GROUP BY type`)).rows,
  });
});

adminRouter.get('/users', async (req, res) => {
  const db = await getDb();
  const q = String(req.query.q || '').trim();
  const { rows } = await db.query(
    `SELECT u.id, u.email, u.name, u.role, u.credits, u.plan, u.created_at,
       (SELECT count(*)::int FROM videos v WHERE v.user_id = u.id) AS video_count
     FROM users u
     WHERE ($1 = '' OR lower(u.email) LIKE '%' || lower($1) || '%' OR lower(u.name) LIKE '%' || lower($1) || '%')
     ORDER BY u.created_at DESC LIMIT 100`,
    [q],
  );
  res.json({ users: rows });
});

adminRouter.patch('/users/:id', async (req, res) => {
  const db = await getDb();
  const { rows } = await db.query(`SELECT id FROM users WHERE id = $1`, [req.params.id]);
  if (!rows.length) return res.status(404).json({ error: 'Kullanıcı bulunamadı.' });

  if (req.body?.creditsDelta !== undefined) {
    const delta = Math.trunc(Number(req.body.creditsDelta));
    if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 100000) {
      return res.status(400).json({ error: 'Geçerli bir kredi farkı girin.' });
    }
    await db.query(`UPDATE users SET credits = GREATEST(0, credits + $1) WHERE id = $2`, [delta, req.params.id]);
    await db.query(
      `INSERT INTO credit_ledger (id, user_id, delta, reason) VALUES ($1,$2,$3,$4)`,
      [randomUUID(), req.params.id, delta, 'Yönetici kredi düzenlemesi'],
    );
  }
  if (req.body?.plan !== undefined) {
    if (!['free', 'premium'].includes(req.body.plan)) return res.status(400).json({ error: 'Geçersiz üyelik.' });
    await db.query(`UPDATE users SET plan = $1 WHERE id = $2`, [req.body.plan, req.params.id]);
  }
  if (req.body?.role !== undefined) {
    if (!['user', 'admin'].includes(req.body.role)) return res.status(400).json({ error: 'Geçersiz rol.' });
    await db.query(`UPDATE users SET role = $1 WHERE id = $2`, [req.body.role, req.params.id]);
  }
  const updated = await db.query(
    `SELECT id, email, name, role, credits, plan, created_at FROM users WHERE id = $1`,
    [req.params.id],
  );
  res.json({ user: updated.rows[0] });
});

adminRouter.get('/videos', async (req, res) => {
  const db = await getDb();
  const status = String(req.query.status || '');
  const { rows } = await db.query(
    `SELECT v.id, v.type, v.title, v.status, v.error, v.video_url, v.created_at, u.email
     FROM videos v JOIN users u ON u.id = v.user_id
     WHERE ($1 = '' OR v.status = $1) ORDER BY v.created_at DESC LIMIT 100`,
    [status],
  );
  res.json({ videos: rows });
});

adminRouter.get('/errors', async (_req, res) => {
  const db = await getDb();
  const { rows } = await db.query(
    `SELECT e.id, e.user_id, e.message, e.context, e.created_at, u.email
     FROM error_logs e LEFT JOIN users u ON u.id = e.user_id ORDER BY e.created_at DESC LIMIT 100`,
  );
  res.json({ errors: rows });
});

adminRouter.get('/settings', (_req, res) => {
  res.json({
    providerConfigured: providerReady(),
    mailConfigured: Boolean(config.resendKey),
    database: config.databaseUrl ? 'PostgreSQL' : 'PGlite (yerel)',
    models: config.models,
    costs: COSTS,
    dailyVideoLimit: config.dailyVideoLimit,
    freeCredits: config.freeCredits,
    adminEmail: config.adminEmail || null,
    apiKeysExposed: false,
  });
});
