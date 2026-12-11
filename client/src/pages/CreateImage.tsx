import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ImagePlus, Sparkles } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { ASPECTS, CAMERAS, CAMERA_PROMPTS, RESOLUTIONS, readImage } from '../options';
import { PageHeader, ProviderNotice } from '../components/video';

export default function CreateImage() {
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [image, setImage] = useState('');
  const [fileName, setFileName] = useState('');
  const [form, setForm] = useState({
    prompt: '', camera: 'Yok', zoom: 'Yok', animate: true,
    duration: 5, aspectRatio: '16:9', resolution: '720p',
  });

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    try {
      setImage(await readImage(file));
      setFileName(file.name);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!image) { setError('Önce bir fotoğraf yükleyin.'); return; }
    setBusy(true);
    try {
      const motion = [
        form.prompt.trim(),
        form.camera !== 'Yok' ? CAMERA_PROMPTS[form.camera] : '',
        form.zoom === 'Yakınlaştır' ? 'sahne yavaşça yakınlaşır' : form.zoom === 'Uzaklaştır' ? 'sahne yavaşça uzaklaşır' : '',
        form.animate ? 'yüz ve nesneler doğal biçimde hareket eder' : '',
      ].filter(Boolean).join(', ');
      await api('/api/videos', {
        method: 'POST',
        body: JSON.stringify({
          type: 'image', imageData: image,
          prompt: motion || 'Fotoğraftaki sahneyi doğal biçimde canlandır',
          duration: form.duration, aspectRatio: form.aspectRatio, resolution: form.resolution,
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
      <PageHeader title="Fotoğraftan Video" subtitle="JPG, PNG veya WEBP yükle; hareket ve kamera ile canlandır. Üretim 15 kredi." />
      <ProviderNotice />
      <form className="card form wide" onSubmit={submit}>
        <div className="upload-row">
          <label className="upload">
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => pick(e.target.files?.[0])} />
            {image ? <img src={image} alt="Yüklenen fotoğraf" /> : (
              <span className="upload-empty"><ImagePlus size={28} /> Fotoğraf seç<br /><small>JPG / PNG / WEBP · en fazla 8 MB</small></span>
            )}
          </label>
          <div className="upload-side">
            <div className="file-name">{fileName || 'Henüz dosya seçilmedi'}</div>
            <p className="muted">Yüklenen görsel yalnızca video üretimi için kullanılır ve üretim kaydından silinebilir.</p>
          </div>
        </div>

        <label>Hareket açıklaması
          <textarea rows={3} maxLength={1000} value={form.prompt} onChange={(e) => set('prompt', e.target.value)}
            placeholder="Örn. Saçlar rüzgârda hafifçe dalgalansın, arka planda deniz hareket etsin…" />
        </label>

        <div className="grid-2">
          <label>Kamera hareketi
            <select value={form.camera} onChange={(e) => set('camera', e.target.value)}>
              {CAMERAS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label>Yakınlaştırma
            <select value={form.zoom} onChange={(e) => set('zoom', e.target.value)}>
              {['Yok', 'Yakınlaştır', 'Uzaklaştır'].map((z) => <option key={z}>{z}</option>)}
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

        <label className="check">
          <input type="checkbox" checked={form.animate} onChange={(e) => set('animate', e.target.checked)} />
          Yüz ve nesne hareketlendirme
        </label>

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
        <button className="btn primary" disabled={busy || !image}>
          <Sparkles size={16} /> {busy ? 'Gönderiliyor…' : 'Videoyu oluştur (15 kredi)'}
        </button>
      </form>
    </div>
  );
}
