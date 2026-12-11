import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Clapperboard, Sparkles } from 'lucide-react';
import { api, type User } from '../api';
import { useAuth } from '../auth';

type Mode = 'login' | 'register' | 'forgot';

export default function AuthPage() {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(''); setInfo(''); setBusy(true);
    try {
      if (mode === 'forgot') {
        const r = await api<{ message: string }>('/api/auth/forgot', {
          method: 'POST', body: JSON.stringify({ email }),
        });
        setInfo(r.message);
      } else {
        const data = await api<{ user: User }>(`/api/auth/${mode}`, {
          method: 'POST', body: JSON.stringify({ email, password, ...(mode === 'register' ? { name } : {}) }),
        });
        setUser(data.user);
        navigate('/');
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-side">
        <div className="brand large"><span className="brand-mark">AI</span> Video Studio</div>
        <h1>Fikrini saniyeler içinde <span className="grad">videoya</span> dönüştür.</h1>
        <p>Metinden video, fotoğraftan animasyon, konuşan portre ve sosyal medya videoları. Gerçek yapay zekâ servisleriyle.</p>
        <ul>
          <li><Sparkles size={16} /> Sinematik, anime, 3D ve reklam stilleri</li>
          <li><Clapperboard size={16} /> 16:9, 9:16 ve 1:1 çıktılar</li>
          <li><Sparkles size={16} /> Ücretsiz başlangıç kredisi</li>
        </ul>
      </div>

      <div className="auth-card">
        <div className="tabs">
          <button className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError(''); }}>Giriş</button>
          <button className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setError(''); }}>Kayıt ol</button>
        </div>

        <form onSubmit={submit} className="form">
          {mode === 'register' && (
            <label>Ad
              <input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={40} placeholder="Adınız" />
            </label>
          )}
          <label>E-posta
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="ornek@mail.com" />
          </label>
          {mode !== 'forgot' && (
            <label>Şifre
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} placeholder="En az 8 karakter" />
            </label>
          )}
          {error && <div className="notice error">{error}</div>}
          {info && <div className="notice ok">{info}</div>}
          <button className="btn primary full" disabled={busy}>
            {busy ? 'İşleniyor…' : mode === 'login' ? 'Giriş yap' : mode === 'register' ? 'Hesap oluştur' : 'Sıfırlama bağlantısı gönder'}
          </button>
        </form>

        <button className="link-btn" onClick={() => { setMode(mode === 'forgot' ? 'login' : 'forgot'); setError(''); setInfo(''); }}>
          {mode === 'forgot' ? '← Girişe dön' : 'Şifremi unuttum'}
        </button>
        {mode === 'login' && (
          <p className="tiny">
            Hesabın yok mu? <Link to="#" onClick={(e) => { e.preventDefault(); setMode('register'); }}>Kayıt ol</Link>
          </p>
        )}
      </div>
    </div>
  );
}
