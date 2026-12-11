import { useState, type FormEvent } from 'react';
import { api, type User } from '../api';
import { useAuth } from '../auth';
import { PageHeader } from '../components/video';

export default function Profile() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setError(''); setMessage('');
    try {
      const data = await api<{ user: User }>('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ name, ...(next ? { currentPassword: current, newPassword: next } : {}) }),
      });
      setUser(data.user);
      setCurrent(''); setNext('');
      setMessage('Profil güncellendi.');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="page">
      <PageHeader title="Profilim" subtitle="Hesap bilgilerin ve şifre değişikliği." />
      <div className="card profile-card">
        <div className="avatar big">{user?.name?.charAt(0).toUpperCase()}</div>
        <div>
          <h3>{user?.name}</h3>
          <p className="muted">{user?.email}</p>
          <span className="badge">{user?.plan === 'premium' ? 'Premium üye' : 'Ücretsiz üye'}</span>
          {user?.role === 'admin' && <span className="badge admin">Yönetici</span>}
        </div>
      </div>

      <form className="card form" onSubmit={save}>
        <h3>Bilgileri düzenle</h3>
        <label>Ad
          <input value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={40} />
        </label>
        <div className="grid-2">
          <label>Mevcut şifre
            <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} placeholder="Şifre değiştirmeyeceksen boş bırak" />
          </label>
          <label>Yeni şifre
            <input type="password" value={next} onChange={(e) => setNext(e.target.value)} minLength={8} placeholder="En az 8 karakter" />
          </label>
        </div>
        {message && <div className="notice ok">{message}</div>}
        {error && <div className="notice error">{error}</div>}
        <button className="btn primary">Kaydet</button>
      </form>
    </div>
  );
}
