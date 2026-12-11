import 'dotenv/config';
import 'node:process';

function num(name: string, fallback: number): number {
  const n = Number(process.env[name]);
  return Number.isFinite(n) ? n : fallback;
}

export const config = {
  port: num('PORT', 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  appUrl: process.env.APP_URL || 'http://localhost:5173',
  databaseUrl: process.env.DATABASE_URL || '',
  pgliteDir: process.env.PGLITE_DIR ?? './data/pglite',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret-change-me',
  adminEmail: (process.env.ADMIN_EMAIL || '').toLowerCase(),
  replicateToken: process.env.REPLICATE_API_TOKEN || '',
  models: {
    text: process.env.REPLICATE_TEXT_MODEL || 'bytedance/seedance-1-pro',
    image: process.env.REPLICATE_IMAGE_MODEL || 'bytedance/seedance-1-pro',
    tts: process.env.REPLICATE_TTS_MODEL || 'minimax/speech-02-hd',
    lipsync: process.env.REPLICATE_LIPSYNC_MODEL || 'sync/lipsync-2',
  },
  voices: {
    woman: process.env.TTS_VOICE_WOMAN || 'Wise_Woman',
    man: process.env.TTS_VOICE_MAN || 'Deep_Voice_Man',
  },
  resendKey: process.env.RESEND_API_KEY || '',
  mailFrom: process.env.MAIL_FROM || 'AI Video Studio <no-reply@example.com>',
  freeCredits: num('FREE_CREDITS', 60),
  dailyVideoLimit: num('DAILY_VIDEO_LIMIT', 20),
};

export const COSTS = { text: 10, image: 15, talking: 20, social: 10 } as const;

export const providerReady = () => Boolean(config.replicateToken);

if (config.nodeEnv === 'production' && config.jwtSecret === 'dev-only-secret-change-me') {
  console.warn('[uyarı] JWT_SECRET ayarlanmamış. Üretimde mutlaka ayarlayın.');
}
