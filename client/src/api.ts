export type User = {
  id: string;
  email: string;
  name: string;
  role: 'user' | 'admin';
  credits: number;
  plan: string;
  createdAt?: string;
};

export type Video = {
  id: string;
  type: 'text' | 'image' | 'talking' | 'social';
  title: string;
  prompt: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  video_url: string | null;
  error: string | null;
  favorite: boolean;
  created_at: string;
  updated_at: string;
};

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const BASE = import.meta.env.VITE_API_URL || '';

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(BASE + path, {
    credentials: 'include',
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || `İstek başarısız (${res.status})`, res.status, data.code);
  return data as T;
}

export const COST_LABELS: Record<string, number> = { text: 10, image: 15, talking: 20, social: 10 };
export const TYPE_LABELS: Record<string, string> = {
  text: 'Metinden Video',
  image: 'Fotoğraftan Video',
  talking: 'Konuşan Portre',
  social: 'Sosyal Medya',
};

export function videoDownloadUrl(id: string) {
  return `${BASE}/api/videos/${id}/download`;
}
