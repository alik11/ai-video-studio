import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { ASPECTS, CAMERAS, CAMERA_PROMPTS, RESOLUTIONS, STYLES } from '../options';
import { PageHeader, ProviderNotice } from '../components/video';

export default function CreateText() {
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    prompt: '', negative: '', style: 'Sinematik', camera: 'Yok',
    duration: 5, aspectRatio: '16:9', resolution: '720p',
  });

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      await api('/api/videos', {
        method: 'POST',
        body: JSON.stringify({
          type: 'text',
          prompt: form.prompt,
          negative: form.negative,
          style: form.style,
          camera: form.camera === 'Yok' ? '' : CAMERA_PROMPTS[form.camera],
          duration: form.duration,
          aspectRatio: form.aspectRatio,
          resolution: form.resolution,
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
      <PageHeader title="Metinden Video" subtitle="Açıklamanı yaz, yapay zekâ sahneyi canlandırsın. Üretim 10 kredi." />
      <ProviderNotice />
      <form className="card form wide" onSubmit={submit}>
        <label>Video açıklaması
          <textarea required minLength={3} maxLength={2000} rows={5} value={form.prompt}
            onChange={(e) => set('prompt', e.target.value)}
            placeholder="Örn. Gün batımında İstanbul Boğazı üzerinde süzülen bir martı, sinematik ışık…" />
        </label>
        <label>Negatif prompt
          <input value={form.negative} maxLength={300} onChange={(e) => set('negative', e.target.value)}
            placeholder="Örn. bulanık, düşük kalite, fazla parmak" />
        </label>

        <div className="grid-2">
          <label>Stil
            <select value={form.style} onChange={(e) => set('style', e.target.value)}>
              {STYLES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          <label>Kamera hareketi
            <select value={form.camera} onChange={(e) => set('camera', e.target.value)}>
              {CAMERAS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label>Video süresi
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

        <div className="field">
          <span className="field-label">En-boy oranı</span>
          <div className="segmented">
            {ASPECTS.map((a) => (
              <button type="button" key={a} className={form.aspectRatio === a ? 'active' : ''}
                onClick={() => set('aspectRatio', a)}>{a}</button>
            ))}
          </div>
        </div>

        {error && <div className="notice error">{error}</div>}
        <button className="btn primary" disabled={busy}>
          <Sparkles size={16} /> {busy ? 'Gönderiliyor…' : 'Video oluştur (10 kredi)'}
        </button>
      </form>
    </div>
  );
}
