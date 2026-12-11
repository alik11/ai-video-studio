import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';

export default function ResetPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await api('/api/auth/reset', { method: 'POST', body: JSON.stringify({ token, password }) });
      setDone(true);
      setTimeout(() => navigate('/auth'), 1500);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="auth-wrap center">
      <div className="auth-card">
        <h2>Yeni şifre belirle</h2>
        {!token && <div className="notice error">Bağlantıda token yok.</div>}
        {done ? (
          <div className="notice ok">Şifreniz güncellendi. Giriş sayfasına yönlendiriliyorsunuz…</div>
        ) : (
          <form className="form" onSubmit={submit}>
            <label>Yeni şifre
              <input type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            {error && <div className="notice error">{error}</div>}
            <button className="btn primary full" disabled={!token}>Şifreyi güncelle</button>
          </form>
        )}
      </div>
    </div>
  );
}
