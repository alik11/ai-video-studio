import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ImagePlus, Mic, ShieldCheck } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { readImage } from '../options';
import { PageHeader, ProviderNotice } from '../components/video';

const TONES = ['Doğal', 'Sıcak', 'Enerjik', 'Sakin', 'Profesyonel'];

export default function CreateTalking() {
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [image, setImage] = useState('');
  const [fileName, setFileName] = useState('');
  const [form, setForm] = useState({
    prompt: '', voice: 'woman', tone: 'Doğal', speed: 1, consent: false,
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
    if (!image) { setError('Önce bir portre fotoğrafı yükleyin.'); return; }
    if (!form.consent) { setError('Devam etmek için rıza onayını işaretleyin.'); return; }
    setBusy(true);
    try {
      await api('/api/videos', {
        method: 'POST',
        body: JSON.stringify({
          type: 'talking', imageData: image, prompt: form.prompt, consent: true,
          voice: form.voice, tone: form.tone, speed: form.speed,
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
      <PageHeader title="Konuşan Portre" subtitle="Fotoğrafı Türkçe metinle konuşturun: seslendirme + dudak senkronu. Üretim 20 kredi." />
      <ProviderNotice />
      <form className="card form wide" onSubmit={submit}>
        <div className="upload-row">
          <label className="upload portrait">
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => pick(e.target.files?.[0])} />
            {image ? <img src={image} alt="Portre" /> : (
              <span className="upload-empty"><ImagePlus size={28} /> Portre fotoğrafı seç<br /><small>Tek kişi, net yüz · JPG / PNG / WEBP</small></span>
            )}
          </label>
          <div className="upload-side">
            <div className="file-name">{fileName || 'Henüz dosya seçilmedi'}</div>
            <p className="muted">En iyi sonuç için yüz net, ağız kapalı ve ön cepheden olsun.</p>
          </div>
        </div>

        <label>Konuşma metni (Türkçe)
          <textarea required rows={5} minLength={3} maxLength={3000} value={form.prompt}
            onChange={(e) => set('prompt', e.target.value)}
            placeholder="Örn. Merhaba, benim adım Elif. Bugün size yeni ürünümüzü tanıtmak istiyorum…" />
        </label>

        <div className="grid-2">
          <label>Ses
            <select value={form.voice} onChange={(e) => set('voice', e.target.value)}>
              <option value="woman">Kadın ses</option>
              <option value="man">Erkek ses</option>
            </select>
          </label>
          <label>Ses tonu
            <select value={form.tone} onChange={(e) => set('tone', e.target.value)}>
              {TONES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
        </div>

        <label>Konuşma hızı: {form.speed.toFixed(2)}x
          <input type="range" min={0.5} max={1.5} step={0.05} value={form.speed}
            onChange={(e) => set('speed', Number(e.target.value))} />
        </label>

        <div className="notice">
          <ShieldCheck size={18} />
          <div>
            Yalnızca kendinize ait veya açık kullanım hakkına sahip olduğunuz fotoğrafları yükleyin.
            Başka bir kişinin görüntüsünü rızası olmadan kullanmak yasaktır; bu onay sunucuda da zorunludur.
          </div>
        </div>
        <label className="check">
          <input type="checkbox" checked={form.consent} onChange={(e) => set('consent', e.target.checked)} />
          Fotoğraftaki kişinin rızasına ve gerekli kullanım haklarına sahibim.
        </label>

        {error && <div className="notice error">{error}</div>}
        <button className="btn primary" disabled={busy || !image || !form.consent}>
          <Mic size={16} /> {busy ? 'Gönderiliyor…' : 'Konuşan video oluştur (20 kredi)'}
        </button>
      </form>
    </div>
  );
}
