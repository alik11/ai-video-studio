import { config, providerReady } from './config.js';

const API = 'https://api.replicate.com/v1';

export type ProviderJob = {
  id: string;
  status: 'starting' | 'processing' | 'succeeded' | 'failed' | 'canceled';
  output?: unknown;
  error?: string | null;
};

async function call(path: string, init: RequestInit = {}): Promise<any> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${config.replicateToken}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  let body: any = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = { detail: text }; }
  if (!res.ok) {
    const detail = body?.detail || body?.error || `Replicate HTTP ${res.status}`;
    throw new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
  }
  return body;
}

/** Model slug (owner/model) ile tahmin oluşturur. Model desteklemediği alanı reddederse hata gerçek olarak döner. */
async function create(model: string, input: Record<string, unknown>): Promise<ProviderJob> {
  if (!providerReady()) throw new Error('VIDEO_PROVIDER_NOT_CONFIGURED');
  const body = await call(`/models/${model}/predictions`, {
    method: 'POST',
    body: JSON.stringify({ input }),
  });
  return { id: body.id, status: body.status, output: body.output, error: body.error };
}

export async function check(id: string): Promise<ProviderJob> {
  if (!providerReady()) throw new Error('VIDEO_PROVIDER_NOT_CONFIGURED');
  const body = await call(`/predictions/${id}`);
  return { id: body.id, status: body.status, output: body.output, error: body.error };
}

export function firstUrl(output: unknown): string | null {
  if (typeof output === 'string') return output;
  if (Array.isArray(output)) {
    for (const item of output) {
      const url = firstUrl(item);
      if (url) return url;
    }
    return null;
  }
  if (output && typeof output === 'object') {
    const o = output as Record<string, unknown>;
    for (const key of ['video', 'audio', 'url', 'output']) {
      const url = firstUrl(o[key]);
      if (url) return url;
    }
  }
  return null;
}

export type CreateVideoInput = {
  type: 'text' | 'image' | 'talking' | 'social';
  prompt: string;
  aspectRatio: string;
  duration: number;
  resolution: string;
  style: string;
  negative: string;
  camera: string;
  imageData?: string;
  voice?: string;
  tone?: string;
  speed?: number;
};

function finalPrompt(i: CreateVideoInput): string {
  const parts = [i.prompt.trim()];
  if (i.style) parts.push(`Görsel stil: ${i.style}.`);
  if (i.camera) parts.push(`Kamera: ${i.camera}.`);
  if (i.negative) parts.push(`Kaçınılacak öğeler: ${i.negative}.`);
  return parts.join(' ');
}

export async function startVideo(i: CreateVideoInput): Promise<ProviderJob> {
  if (i.type === 'talking') return startTalking(i);
  const base = {
    prompt: finalPrompt(i),
    aspect_ratio: i.aspectRatio,
    duration: i.duration,
    resolution: i.resolution,
    camera_fixed: !i.camera,
  };
  if (i.type === 'image') {
    return create(config.models.image, { ...base, image: i.imageData });
  }
  return create(config.models.text, base);
}

/** Konuşan portre: önce TTS ile ses üret, sonra dudak senkronu. İkinci adım worker'da sürer. */
async function startTalking(i: CreateVideoInput): Promise<ProviderJob> {
  const voice = i.voice === 'man' ? config.voices.man : config.voices.woman;
  return create(config.models.tts, {
    text: i.prompt,
    voice_id: voice,
    speed: i.speed ?? 1,
    ...(i.tone ? { emotion: i.tone } : {}),
  });
}

export async function startLipsync(imageData: string, audioUrl: string): Promise<ProviderJob> {
  return create(config.models.lipsync, { image: imageData, audio: audioUrl });
}
