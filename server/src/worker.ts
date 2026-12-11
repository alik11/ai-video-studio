import { randomUUID } from 'node:crypto';
import { COSTS } from './config.js';
import { getDb, logError } from './db.js';
import { check, firstUrl, startLipsync } from './provider.js';

const MAX_ATTEMPTS = 120; // ~20 dk (10 sn aralık)

async function refund(userId: string, videoId: string, type: string, params: Record<string, any>) {
  const db = await getDb();
  if (params.refunded) return;
  const cost = COSTS[type as keyof typeof COSTS] ?? 0;
  if (!cost) return;
  await db.query(`UPDATE users SET credits = credits + $1 WHERE id = $2`, [cost, userId]);
  await db.query(
    `INSERT INTO credit_ledger (id, user_id, delta, reason, video_id) VALUES ($1,$2,$3,$4,$5)`,
    [randomUUID(), userId, cost, 'Başarısız üretim iadesi', videoId],
  );
}

async function fail(video: { id: string; user_id: string; type: string; params: any }, message: string) {
  const db = await getDb();
  const params = { ...(video.params || {}), refunded: true, failReason: message.slice(0, 500) };
  await db.query(
    `UPDATE videos SET status = 'failed', error = $1, params = $2, updated_at = now() WHERE id = $3`,
    [message.slice(0, 500), JSON.stringify(params), video.id],
  );
  await refund(video.user_id, video.id, video.type, video.params || {});
  await logError(video.user_id, 'Üretim başarısız', { videoId: video.id, message });
}

export async function pollJobs(): Promise<void> {
  const db = await getDb();
  const { rows } = await db.query(
    `SELECT id, user_id, type, params, provider_job_id FROM videos
     WHERE status IN ('pending','processing') AND provider_job_id IS NOT NULL LIMIT 20`,
  );
  for (const row of rows) {
    const params = row.params || {};
    try {
      const job = await check(row.provider_job_id);
      if (job.status === 'succeeded') {
        const url = firstUrl(job.output);
        if (!url) throw new Error('Sağlayıcı çıktı üretmedi.');
        if (row.type === 'talking' && params.stage === 'tts') {
          if (!params.imageData) throw new Error('Portre görseli eksik.');
          const lip = await startLipsync(params.imageData, url);
          await db.query(
            `UPDATE videos SET provider_job_id = $1, status = 'processing', params = $2, updated_at = now() WHERE id = $3`,
            [lip.id, JSON.stringify({ ...params, stage: 'lipsync' }), row.id],
          );
        } else {
          await db.query(
            `UPDATE videos SET status = 'completed', video_url = $1, error = NULL, updated_at = now() WHERE id = $2`,
            [url, row.id],
          );
        }
      } else if (job.status === 'failed' || job.status === 'canceled') {
        await fail(row, job.error || 'Sağlayıcı görevi başarısız oldu.');
      } else {
        await db.query(`UPDATE videos SET status = 'processing', updated_at = now() WHERE id = $1`, [row.id]);
      }
    } catch (err) {
      const attempts = Number(params.attempts || 0) + 1;
      const message = (err as Error).message;
      if (attempts >= MAX_ATTEMPTS) {
        await fail(row, `Zaman aşımı / tekrarlanan hata: ${message}`);
      } else {
        await db.query(
          `UPDATE videos SET params = $1, updated_at = now() WHERE id = $2`,
          [JSON.stringify({ ...params, attempts }), row.id],
        );
      }
    }
  }
}

let timer: NodeJS.Timeout | null = null;

export function startWorker() {
  if (timer) return;
  timer = setInterval(() => {
    pollJobs().catch((err) => console.error('worker:', err));
  }, 10_000);
  setTimeout(() => pollJobs().catch(() => {}), 3_000);
}
