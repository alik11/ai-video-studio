import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Instagram, Music2, PlaySquare, Sparkles, Youtube } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { RESOLUTIONS } from '../options';
import { PageHeader, ProviderNotice } from '../components/video';

const PLATFORMS = [
  { id: 'reels', name: 'Instagram Reels', icon: Instagram, aspect: '9:16' },
  { id: 'tiktok', name: 'TikTok', icon: Music2, aspect: '9:16' },
  { id: 'shorts', name: 'YouTube Shorts', icon: PlaySquare, aspect: '9:16' },
  { id: 'youtube', name: 'YouTube', icon: Youtube, aspect: '16:9' },
  { id: 'ad', name: 'Reklam videosu', icon: Sparkles, aspect: '1:1' },
  { id: 'product', name: 'Ürün tanıtımı', icon: Sparkles, aspect: '1:1' },
  { id: 'education', name: 'Eğitim videosu', icon: Sparkles, aspect: '16:9' },
];

const TEMPLATES: Record<string, string> = {
  reels: 'Dikey, dikkat çekici bir Reels: hızlı kesmeler, canlı renkler, dinamik kamera.',
  tiktok: 'TikTok tarzı enerjik video: akılda kalıcı açılış, hızlı ritim, genç ve eğlenceli ton.',
  shorts: 'YouTube Shorts: ilk saniyede merak uyandıran kanca, net mesaj, dikey kompozisyon.',
  youtube: 'Sinematik YouTube açılışı: geniş plan, yumuşak kamera hareketi, profesyonel ışık.',
  ad: 'Premium reklam filmi: ürün odaklı, temiz arka plan, yumuşak ışık, lüks hissiyat.',
  product: 'Ürün tanıtımı: ürünü 360 derece gösteren yakın planlar, stüdyo ışığı.',
  education: 'Eğitim videosu: sade, anlaşılır görseller, temiz tipografi alanı, sabit kamera.',
};

export default function CreateSocial() {
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [platform, setPlatform] = useState(PLATFORMS[0]);
  const [form, setForm] = useState({ prompt: '', template: true, duration: 5, resolution: '720p' });

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const prompt = form.template ? `${TEMPLATES[platform.id]} Konu: ${form.prompt}` : form.prompt;
      await api('/api/videos', {
        method: 'POST',
        body: JSON.stringify({
          type: 'social', prompt, aspectRatio: platform.aspect,
          duration: form.duration, resolution: form.resolution,
        }),
      });
      await refresh();
      navigate('/videolarim');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <PageHeader title="Sosyal Medya Videosu" subtitle="Platforma uygun oran ve hazır şablonla video üret. Üretim 10 kredi." />
      <ProviderNotice />
      <form className="card form wide" onSubmit={submit}>
        <div className="platform-grid">
          {PLATFORMS.map(({ id, name, icon: Icon, aspect }) => (
            <button type="button" key={id}
              className={`platform ${platform.id === id ? 'active' : ''}`}
              onClick={() => setPlatform(PLATFORMS.find((p) => p.id === id)!)}>
              <Icon size={20} />
              <span>{name}</span>
              <small>{aspect}</small>
            </button>
          ))}
        </div>

        <label>Video konusu / açıklaması
          <textarea required rows={4} minLength={3} maxLength={1800} value={form.prompt}
            onChange={(e) => set('prompt', e.target.value)}
            placeholder={`${platform.name} için ne anlatmak istiyorsun?`} />
        </label>

        <label className="check">
          <input type="checkbox" checked={form.template} onChange={(e) => set('template', e.target.checked)} />
          {platform.name} hazır şablonunu uygula
        </label>

        <div className="grid-2">
          <label>Süre
            <select value={form.duration} onChange={(e) => set('duration', Number(e.target.value))}>
              <option value={5}>5 saniye</option>
              <option value={10}>10 saniye</option>
            </select>
          </label>
          <label>Çözünürlük
            <select value={form.resolution} onChange={(e) => set('resolution', e.target.value)}>
              {RESOLUTIONS.map((r) => <option key={r}>{r}</option>)}
            </select>
          </label>
        </div>

        <div className="notice">
          <div>
            <strong>Otomatik altyazı ve müzik:</strong> seçili video modeli altyazı/müzik üretimini desteklemediği için
            bu iki özellik kapalıdır. Yanlış vaat vermemek adına arayüzde devre dışı bırakıldı.
          </div>
        </div>

        {error && <div className="notice error">{error}</div>}
        <button className="btn primary" disabled={busy}>
          <Sparkles size={16} /> {busy ? 'Gönderiliyor…' : `${platform.name} videosu oluştur (10 kredi)`}
        </button>
      </form>
    </div>
  );
}
