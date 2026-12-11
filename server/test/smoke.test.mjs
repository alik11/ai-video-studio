import { test } from 'node:test';
import assert from 'node:assert';

process.env.NODE_ENV = 'test';
process.env.PGLITE_DIR = 'memory';
process.env.JWT_SECRET = 'test-secret';
process.env.REPLICATE_API_TOKEN = '';
process.env.FREE_CREDITS = '60';
process.env.ADMIN_EMAIL = '';

const { createApp } = await import('../dist/app.js');

const app = await createApp();
const server = app.listen(0);
const port = server.address().port;
const base = `http://127.0.0.1:${port}`;

let cookie = '';

async function call(path, options = {}) {
  const res = await fetch(base + path, {
    ...options,
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
  });
  const setCookie = res.headers.get('set-cookie');
  if (setCookie) cookie = setCookie.split(';')[0];
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

test('kayıt, oturum ve kredi akışı', async () => {
  const reg = await call('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email: 'test@example.com', password: 'parola123', name: 'Test' }),
  });
  assert.equal(reg.status, 201);
  assert.equal(reg.body.user.credits, 60);

  const me = await call('/api/auth/me');
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, 'test@example.com');
});

test('sağlayıcı yokken üretim 503 döner ve kredi düşmez', async () => {
  const create = await call('/api/videos', {
    method: 'POST',
    body: JSON.stringify({ type: 'text', prompt: 'Gün batımında deniz', aspectRatio: '16:9', duration: 5 }),
  });
  assert.equal(create.status, 503);
  assert.equal(create.body.code, 'VIDEO_PROVIDER_NOT_CONFIGURED');

  const me = await call('/api/auth/me');
  assert.equal(me.body.user.credits, 60);

  const videos = await call('/api/videos');
  assert.equal(videos.body.videos.length, 0);
});

test('yetkisiz erişim reddedilir', async () => {
  const saved = cookie;
  cookie = '';
  const res = await call('/api/videos');
  assert.equal(res.status, 401);
  cookie = saved;
  server.close();
});
