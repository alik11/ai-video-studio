import { randomUUID, createHash } from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { config } from '../config.js';
import { getDb } from '../db.js';
import {
  clearAuthCookie, createUser, findUserById, publicUser, requireAuth, setAuthCookie, verifyPassword,
} from '../auth.js';

export const authRouter = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

authRouter.post('/register', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const name = String(req.body?.name || '').trim();
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Geçerli bir e-posta girin.' });
  if (password.length < 8) return res.status(400).json({ error: 'Şifre en az 8 karakter olmalı.' });
  if (name.length < 2 || name.length > 40) return res.status(400).json({ error: 'Ad 2-40 karakter olmalı.' });
  const db = await getDb();
  const exists = await db.query(`SELECT 1 FROM users WHERE lower(email) = $1`, [email]);
  if (exists.rows.length) return res.status(409).json({ error: 'Bu e-posta zaten kayıtlı.' });
  const user = await createUser(email, password, name);
  setAuthCookie(res, user.id);
  res.status(201).json({ user: publicUser(user) });
});

authRouter.post('/login', async (req, res) => {
  const email = String(req.body?.email || '');
  const password = String(req.body?.password || '');
  const user = await verifyPassword(email, password);
  if (!user) return res.status(401).json({ error: 'E-posta veya şifre hatalı.' });
  setAuthCookie(res, user.id);
  res.json({ user: publicUser(user) });
});

authRouter.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user!) });
});

authRouter.patch('/me', requireAuth, async (req, res) => {
  const db = await getDb();
  const name = req.body?.name === undefined ? null : String(req.body.name).trim();
  const current = req.body?.currentPassword ? String(req.body.currentPassword) : '';
  const next = req.body?.newPassword ? String(req.body.newPassword) : '';

  if (name !== null) {
    if (name.length < 2 || name.length > 40) return res.status(400).json({ error: 'Ad 2-40 karakter olmalı.' });
    await db.query(`UPDATE users SET name = $1 WHERE id = $2`, [name, req.user!.id]);
  }
  if (next) {
    if (next.length < 8) return res.status(400).json({ error: 'Yeni şifre en az 8 karakter olmalı.' });
    const { rows } = await db.query(`SELECT password_hash FROM users WHERE id = $1`, [req.user!.id]);
    if (!(await bcrypt.compare(current, rows[0].password_hash))) {
      return res.status(400).json({ error: 'Mevcut şifre hatalı.' });
    }
    await db.query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [await bcrypt.hash(next, 10), req.user!.id]);
  }
  const updated = await findUserById(req.user!.id);
  res.json({ user: publicUser(updated!) });
});

const sha = (v: string) => createHash('sha256').update(v).digest('hex');

authRouter.post('/forgot', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!config.resendKey) {
    return res.status(503).json({ error: 'E-posta servisi yapılandırılmadı (RESEND_API_KEY). Sıfırlama bağlantısı gönderilemez.' });
  }
  const db = await getDb();
  const { rows } = await db.query(`SELECT id FROM users WHERE lower(email) = $1`, [email]);
  if (rows.length) {
    const token = randomUUID() + randomUUID();
    await db.query(
      `INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES ($1,$2, now() + interval '1 hour')`,
      [sha(token), rows[0].id],
    );
    const link = `${config.appUrl}/reset?token=${token}`;
    const mail = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: config.mailFrom,
        to: email,
        subject: 'AI Video Studio - Şifre sıfırlama',
        html: `<p>Şifrenizi sıfırlamak için <a href="${link}">bu bağlantıya</a> tıklayın. Bağlantı 1 saat geçerlidir.</p>`,
      }),
    });
    if (!mail.ok) return res.status(502).json({ error: 'E-posta gönderilemedi. Daha sonra tekrar deneyin.' });
  }
  res.json({ ok: true, message: 'Kayıtlıysa sıfırlama bağlantısı gönderildi.' });
});

authRouter.post('/reset', async (req, res) => {
  const token = String(req.body?.token || '');
  const password = String(req.body?.password || '');
  if (password.length < 8) return res.status(400).json({ error: 'Şifre en az 8 karakter olmalı.' });
  const db = await getDb();
  const { rows } = await db.query(
    `SELECT user_id FROM password_resets WHERE token_hash = $1 AND expires_at > now()`,
    [sha(token)],
  );
  if (!rows.length) return res.status(400).json({ error: 'Bağlantı geçersiz veya süresi dolmuş.' });
  await db.query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [await bcrypt.hash(password, 10), rows[0].user_id]);
  await db.query(`DELETE FROM password_resets WHERE user_id = $1`, [rows[0].user_id]);
  res.json({ ok: true });
});
