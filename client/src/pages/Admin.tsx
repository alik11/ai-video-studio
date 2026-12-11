import { useEffect, useState } from 'react';
import { Shield } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { PageHeader, StatusBadge } from '../components/video';

type Stats = { users: number; videos: number; completed: number; failed: number; creditsSpent: number; errors: number; byType: { type: string; n: number }[] };
type AdminUser = { id: string; email: string; name: string; role: string; credits: number; plan: string; created_at: string; video_count: number };
type AdminVideo = { id: string; type: string; title: string; status: any; error: string | null; created_at: string; email: string };
type AdminError = { id: string; message: string; context: any; created_at: string; email: string | null };
type AdminSettings = { providerConfigured: boolean; mailConfigured: boolean; database: string; models: Record<string, string>; costs: Record<string, number>; dailyVideoLimit: number; freeCredits: number };

const TABS = ['Genel Bakış', 'Kullanıcılar', 'Videolar', 'Hatalar', 'Ayarlar'] as const;

export default function Admin() {
  const { user } = useAuth();
  const [tab, setTab] = useState<(typeof TABS)[number]>('Genel Bakış');
  const [stats, setStats] = useState<Stats | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [videos, setVideos] = useState<AdminVideo[]>([]);
  const [errors, setErrors] = useState<AdminError[]>([]);
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => {
    try {
      if (tab === 'Genel Bakış') setStats(await api('/api/admin/stats'));
      if (tab === 'Kullanıcılar') setUsers((await api<{ users: AdminUser[] }>(`/api/admin/users?q=${encodeURIComponent(q)}`)).users);
      if (tab === 'Videolar') setVideos((await api<{ videos: AdminVideo[] }>('/api/admin/videos')).videos);
      if (tab === 'Hatalar') setErrors((await api<{ errors: AdminError[] }>('/api/admin/errors')).errors);
      if (tab === 'Ayarlar') setSettings(await api('/api/admin/settings'));
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  useEffect(() => { load(); }, [tab]);

  if (user?.role !== 'admin') {
    return <div className="page"><div className="notice error"><Shield size={18} /> Bu sayfa yönetici yetkisi gerektirir.</div></div>;
  }

  const addCredits = async (u: AdminUser) => {
    const raw = prompt(`${u.email} için kredi farkı (örn. 50 veya -20):`);
    if (!raw) return;
    try {
      await api(`/api/admin/users/${u.id}`, { method: 'PATCH', body: JSON.stringify({ creditsDelta: Number(raw) }) });
      setMsg('Kredi güncellendi.'); load();
    } catch (e) { setMsg((e as Error).message); }
  };

  const setPlan = async (u: AdminUser, plan: string) => {
    await api(`/api/admin/users/${u.id}`, { method: 'PATCH', body: JSON.stringify({ plan }) });
    load();
  };

  return (
    <div className="page">
      <PageHeader title="Yönetici Paneli" subtitle="Kullanıcı, kredi, üyelik, üretim ve hata yönetimi." />
      <div className="filters">
        {TABS.map((t) => <button key={t} className={`chip ${tab === t ? 'active' : ''}`} onClick={() => { setMsg(''); setTab(t); }}>{t}</button>)}
      </div>
      {msg && <div className="notice">{msg}</div>}

      {tab === 'Genel Bakış' && stats && (
        <>
          <div className="stat-row">
            {[['Kullanıcı', stats.users], ['Video', stats.videos], ['Tamamlanan', stats.completed], ['Hata', stats.failed], ['Harcanan kredi', stats.creditsSpent], ['Hata kaydı', stats.errors]].map(([label, value]) => (
              <div className="stat-card" key={String(label)}><span>{label}</span><strong>{value as number}</strong></div>
            ))}
          </div>
          <div className="card">
            <h3>Türe göre üretim</h3>
            {stats.byType.map((r) => <div className="kv" key={r.type}><span>{r.type}</span><strong>{r.n}</strong></div>)}
          </div>
        </>
      )}

      {tab === 'Kullanıcılar' && (
        <div className="card">
          <div className="row">
            <input className="grow" placeholder="E-posta veya ad ara" value={q} onChange={(e) => setQ(e.target.value)} />
            <button className="btn ghost" onClick={load}>Ara</button>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Kullanıcı</th><th>Kredi</th><th>Üyelik</th><th>Rol</th><th>Video</th><th></th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td><strong>{u.name}</strong><div className="muted">{u.email}</div></td>
                    <td>{u.credits}</td>
                    <td><span className="badge">{u.plan}</span></td>
                    <td>{u.role}</td>
                    <td>{u.video_count}</td>
                    <td className="actions">
                      <button className="chip" onClick={() => addCredits(u)}>Kredi ±</button>
                      <button className="chip" onClick={() => setPlan(u, u.plan === 'premium' ? 'free' : 'premium')}>
                        {u.plan === 'premium' ? 'Ücretsize al' : 'Premium yap'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'Videolar' && (
        <div className="card table-wrap">
          <table>
            <thead><tr><th>Başlık</th><th>Kullanıcı</th><th>Tür</th><th>Durum</th><th>Tarih</th></tr></thead>
            <tbody>
              {videos.map((v) => (
                <tr key={v.id}>
                  <td>{v.title}{v.error && <div className="muted err-text">{v.error}</div>}</td>
                  <td>{v.email}</td><td>{v.type}</td>
                  <td><StatusBadge status={v.status} /></td>
                  <td>{new Date(v.created_at).toLocaleString('tr-TR')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'Hatalar' && (
        <div className="card">
          {!errors.length && <p className="muted">Kayıtlı hata yok.</p>}
          {errors.map((e) => (
            <div className="ledger-row" key={e.id}>
              <div><strong>{e.message}</strong><div className="muted">{e.email || 'misafir'} · {new Date(e.created_at).toLocaleString('tr-TR')}</div></div>
              <code>{JSON.stringify(e.context).slice(0, 120)}</code>
            </div>
          ))}
        </div>
      )}

      {tab === 'Ayarlar' && settings && (
        <div className="card">
          <div className="kv"><span>Veritabanı</span><strong>{settings.database}</strong></div>
          <div className="kv"><span>Replicate</span><strong className={settings.providerConfigured ? 'ok-text' : 'err-text'}>{settings.providerConfigured ? 'Bağlı' : 'Anahtar yok'}</strong></div>
          <div className="kv"><span>E-posta</span><strong className={settings.mailConfigured ? 'ok-text' : 'err-text'}>{settings.mailConfigured ? 'Bağlı' : 'Yapılandırılmadı'}</strong></div>
          <div className="kv"><span>Günlük limit</span><strong>{settings.dailyVideoLimit}</strong></div>
          <div className="kv"><span>Başlangıç kredisi</span><strong>{settings.freeCredits}</strong></div>
          <h4>Modeller</h4>
          {Object.entries(settings.models).map(([k, v]) => <div className="kv" key={k}><span>{k}</span><code>{v}</code></div>)}
          <p className="muted">API anahtarları güvenlik gereği bu ekranda gösterilmez; yalnızca sunucu ortam değişkenlerinde tutulur.</p>
        </div>
      )}
    </div>
  );
}
