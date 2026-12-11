import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import { Router } from 'express';
import { COSTS, config, providerReady } from '../config.js';
import { getDb, logError } from '../db.js';
import { requireAuth } from '../auth.js';
import { startVideo } from '../provider.js';

export const videosRouter = Router();
videosRouter.use(requireAuth);

const TYPES = ['text', 'image', 'talking', 'social'] as const;
type VideoType = (typeof TYPES)[number];
const ASPECTS = ['16:9', '9:16', '1:1'];
const RESOLUTIONS = ['480p', '720p', '1080p'];
const DATA_URL_RE = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;

export function validImage(dataUrl: unknown): string | null {
  if (typeof dataUrl !== 'string') return null;
  const m = DATA_URL_RE.exec(dataUrl);
  if (!m) return null;
  const bytes = Math.floor((m[2].length * 3) / 4);
  if (bytes > 8 * 1024 * 1024) return null;
  return dataUrl;
}

function cleanText(v: unknown, max: number): string {
  return String(v ?? '').trim().slice(0, max);
}

videosRouter.post('/', async (req, res) => {
  const body = req.body ?? {};
  const type = String(body.type || '') as VideoType;
  if (!TYPES.includes(type)) return res.status(400).json({ error: 'Geçersiz video türü.' });
  if (!providerReady()) {
    return res.status(503).json({
      error: 'Video sağlayıcısı yapılandırılmadı. Sunucuda REPLICATE_API_TOKEN ayarlanmalı. Bu sırada kredi harcanmaz.',
      code: 'VIDEO_PROVIDER_NOT_CONFIGURED',
    });
  }

  const text = cleanText(body.prompt, type === 'talking' ? 3000 : 2000);
  if (text.length < 3) return res.status(400).json({ error: 'Açıklama en az 3 karakter olmalı.' });

  const aspectRatio = ASPECTS.includes(String(body.aspectRatio)) ? String(body.aspectRatio) : '16:9';
  const resolution = RESOLUTIONS.includes(String(body.resolution)) ? String(body.resolution) : '720p';
  const duration = Number(body.duration) === 10 ? 10 : 5;
  const style = cleanText(body.style, 60);
  const negative = cleanText(body.negative, 300);
  const camera = cleanText(body.camera, 80);

  let imageData: string | undefined;
  if (type === 'image' || type === 'talking') {
    const data = validImage(body.imageData);
    if (!data) return res.status(400).json({ error: 'JPG, PNG veya WEBP görsel gerekli (en fazla 8 MB).' });
    imageData = data;
  }
  if (type === 'talking' && body.consent !== true) {
    return res.status(400).json({ error: 'Fotoğraftaki kişinin rızasını onaylamadan konuşan portre üretilemez.' });
  }

  const cost = COSTS[type];
  const db = await getDb();

  const usage = await db.query(
    `SELECT count(*)::int AS n FROM videos WHERE user_id = $1 AND created_at > now() - interval '24 hours'`,
    [req.user!.id],
  );
  if (usage.rows[0].n >= config.dailyVideoLimit) {
    return res.status(429).json({ error: `Günlük üretim sınırı (${config.dailyVideoLimit}) doldu. Yarın tekrar deneyin.` });
  }

  const charged = await db.query(
    `UPDATE users SET credits = credits - $1 WHERE id = $2 AND credits >= $1 RETURNING credits`,
    [cost, req.user!.id],
  );
  if (!charged.rows.length) {
    return res.status(402).json({ error: `Yetersiz kredi. Bu üretim ${cost} kredi, bakiyeniz yetersiz.` });
  }

  const id = randomUUID();
  const params: Record<string, unknown> = {
    aspectRatio, duration, resolution, style, negative, camera,
    ...(imageData ? { imageData } : {}),
    ...(type === 'talking'
      ? {
          consent: true,
          consentAt: new Date().toISOString(),
          voice: body.voice === 'man' ? 'man' : 'woman',
          tone: cleanText(body.tone, 30),
          speed: Math.min(1.5, Math.max(0.5, Number(body.speed) || 1)),
          stage: 'tts',
        }
      : {}),
  };
  const title = text.replace(/\s+/g, ' ').slice(0, 60);

  await db.query(
    `INSERT INTO videos (id, user_id, type, title, prompt, status, params) VALUES ($1,$2,$3,$4,$5,'pending',$6)`,
    [id, req.user!.id, type, title, text, JSON.stringify(params)],
  );
  await db.query(
    `INSERT INTO credit_ledger (id, user_id, delta, reason, video_id) VALUES ($1,$2,$3,$4,$5)`,
    [randomUUID(), req.user!.id, -cost, `${type} video üretimi`, id],
  );

  try {
    const job = await startVideo({
      type, prompt: text, aspectRatio, duration, resolution, style, negative, camera,
      imageData, voice: params.voice as string, tone: params.tone as string, speed: params.speed as number,
    });
    await db.query(
      `UPDATE videos SET provider_job_id = $1, status = $2, updated_at = now() WHERE id = $3`,
      [job.id, job.status === 'failed' ? 'failed' : 'processing', id],
    );
    if (job.status === 'failed') throw new Error(job.error || 'Sağlayıcı isteği reddetti.');
    res.status(201).json({ video: { id, status: 'processing', credits: charged.rows[0].credits } });
  } catch (err) {
    const message = (err as Error).message;
    await db.query(`UPDATE users SET credits = credits + $1 WHERE id = $2`, [cost, req.user!.id]);
    await db.query(
      `INSERT INTO credit_ledger (id, user_id, delta, reason, video_id) VALUES ($1,$2,$3,$4,$5)`,
      [randomUUID(), req.user!.id, cost, 'Başarısız üretim iadesi', id],
    );
    const paramsWithRefund = { ...params, refunded: true, failReason: message.slice(0, 500) };
    await db.query(
      `UPDATE videos SET status = 'failed', error = $1, params = $2, updated_at = now() WHERE id = $3`,
      [message.slice(0, 500), JSON.stringify(paramsWithRefund), id],
    );
    await logError(req.user!.id, 'Video oluşturma isteği başarısız', { videoId: id, message });
    res.status(502).json({ error: `Sağlayıcı hatası: ${message}. Krediniz iade edildi.` });
  }
});

videosRouter.get('/', async (req, res) => {
  const db = await getDb();
  const favorite = req.query.favorite === 'true';
  const { rows } = await db.query(
    `SELECT id, type, title, prompt, status, video_url, error, favorite, created_at, updated_at
     FROM videos WHERE user_id = $1 ${favorite ? 'AND favorite = true' : ''}
     ORDER BY created_at DESC LIMIT 200`,
    [req.user!.id],
  );
  res.json({ videos: rows });
});

videosRouter.get('/:id', async (req, res) => {
  const db = await getDb();
  const { rows } = await db.query(`SELECT * FROM videos WHERE id = $1 AND user_id = $2`, [req.params.id, req.user!.id]);
  if (!rows.length) return res.status(404).json({ error: 'Video bulunamadı.' });
  const video = rows[0];
  const params = { ...(video.params || {}) };
  delete params.imageData;
  delete video.params;
  res.json({ video: { ...video, params } });
});

videosRouter.post('/:id/favorite', async (req, res) => {
  const db = await getDb();
  const { rows } = await db.query(
    `UPDATE videos SET favorite = NOT favorite, updated_at = now()
     WHERE id = $1 AND user_id = $2 RETURNING favorite`,
    [req.params.id, req.user!.id],
  );
  if (!rows.length) return res.status(404).json({ error: 'Video bulunamadı.' });
  res.json({ favorite: rows[0].favorite });
});

videosRouter.delete('/:id', async (req, res) => {
  const db = await getDb();
  const { rows } = await db.query(`DELETE FROM videos WHERE id = $1 AND user_id = $2 RETURNING id`, [
    req.params.id, req.user!.id,
  ]);
  if (!rows.length) return res.status(404).json({ error: 'Video bulunamadı.' });
  res.json({ ok: true });
});

videosRouter.get('/:id/download', async (req, res) => {
  const db = await getDb();
  const { rows } = await db.query(
    `SELECT video_url FROM videos WHERE id = $1 AND user_id = $2 AND status = 'completed'`,
    [req.params.id, req.user!.id],
  );
  const url = rows[0]?.video_url;
  if (!url) return res.status(404).json({ error: 'İndirilebilir video yok.' });
  const upstream = await fetch(url);
  if (!upstream.ok || !upstream.body) return res.status(502).json({ error: 'Dosya alınamadı.' });
  res.setHeader('Content-Type', 'video/mp4');
  res.setHeader('Content-Disposition', `attachment; filename="ai-video-${req.params.id}.mp4"`);
  Readable.fromWeb(upstream.body as any).pipe(res);
});
