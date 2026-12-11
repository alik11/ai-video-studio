import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { PageHeader } from '../components/video';

type Health = { ok: boolean; provider: boolean };

export default function Settings() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [health, setHealth] = useState<Health | null>(null);

  useEffect(() => {
    api<Health>('/api/health').then(setHealth).catch(() => setHealth(null));
  }, []);

  const signOut = async () => {
    await logout();
    navigate('/auth');
  };

  return (
    <div className="page">
      <PageHeader title="Ayarlar" subtitle="Hesap ve sistem durumu." />
      <div className="card">
        <h3>Hesap</h3>
        <div className="kv"><span>E-posta</span><strong>{user?.email}</strong></div>
        <div className="kv"><span>Üyelik</span><strong>{user?.plan === 'premium' ? 'Premium' : 'Ücretsiz'}</strong></div>
        <div className="kv"><span>Rol</span><strong>{user?.role === 'admin' ? 'Yönetici' : 'Kullanıcı'}</strong></div>
        <button className="btn ghost" onClick={signOut}>Çıkış yap</button>
      </div>

      <div className="card">
        <h3>Sistem durumu</h3>
        <div className="kv">
          <span>API</span>
          <strong className={health?.ok ? 'ok-text' : 'err-text'}>{health?.ok ? 'Çalışıyor' : 'Ulaşılamıyor'}</strong>
        </div>
        <div className="kv">
          <span>Video sağlayıcı (Replicate)</span>
          <strong className={health?.provider ? 'ok-text' : 'err-text'}>
            {health?.provider ? 'Bağlı' : 'Yapılandırılmadı'}
          </strong>
        </div>
        {!health?.provider && (
          <p className="muted">
            Sunucu ortamına <code>REPLICATE_API_TOKEN</code> eklendiğinde üretim etkinleşir.
            Anahtarlar yalnızca sunucuda tutulur, tarayıcıya gönderilmez.
          </p>
        )}
      </div>

      <div className="card">
        <h3>Veri ve gizlilik</h3>
        <p className="muted">
          Yüklediğiniz fotoğraflar yalnızca video üretimi için sağlayıcıya iletilir ve üretim kaydıyla birlikte tutulur.
          Videoyu sildiğinizde kayıt ve görsel verisi veritabanından kaldırılır.
        </p>
      </div>
    </div>
  );
}
