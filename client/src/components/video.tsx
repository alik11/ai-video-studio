import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Loader2, Play, Star, Trash2, XCircle } from 'lucide-react';
import { api, videoDownloadUrl, TYPE_LABELS, type Video } from '../api';

const statusMap: Record<Video['status'], { label: string; icon: typeof Clock; cls: string }> = {
  pending: { label: 'Bekliyor', icon: Clock, cls: 'st-pending' },
  processing: { label: 'Oluşturuluyor', icon: Loader2, cls: 'st-processing' },
  completed: { label: 'Tamamlandı', icon: CheckCircle2, cls: 'st-completed' },
  failed: { label: 'Hata', icon: XCircle, cls: 'st-failed' },
};

export function StatusBadge({ status }: { status: Video['status'] }) {
  const s = statusMap[status] ?? statusMap.pending;
  const Icon = s.icon;
  return (
    <span className={`status ${s.cls}`}>
      <Icon size={13} className={status === 'processing' ? 'spin' : ''} /> {s.label}
    </span>
  );
}

export function useProviderStatus() {
  const [ready, setReady] = useState<boolean | null>(null);
  useEffect(() => {
    api<{ provider: boolean }>('/api/health')
      .then((d) => setReady(d.provider))
      .catch(() => setReady(null));
  }, []);
  return ready;
}

export function ProviderNotice() {
  const ready = useProviderStatus();
  if (ready !== false) return null;
  return (
    <div className="notice warn">
      <AlertTriangle size={18} />
      <div>
        <strong>Video sağlayıcısı yapılandırılmadı.</strong>{' '}
        Sunucuda <code>REPLICATE_API_TOKEN</code> ayarlanana kadar üretim başlatılamaz; kredi harcanmaz.
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="page-head">
      <h1>{title}</h1>
      {subtitle && <p>{subtitle}</p>}
    </div>
  );
}

export function VideoGrid({
  favorite = false,
  limit,
  showFilters = true,
}: {
  favorite?: boolean;
  limit?: number;
  showFilters?: boolean;
}) {
  const [videos, setVideos] = useState<Video[]>([]);
  const [filter, setFilter] = useState('all');
  const [playing, setPlaying] = useState<Video | null>(null);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const data = await api<{ videos: Video[] }>(`/api/videos${favorite ? '?favorite=true' : ''}`);
      setVideos(data.videos);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  useEffect(() => {
    load();
  }, [favorite]);

  useEffect(() => {
    const active = videos.some((v) => v.status === 'pending' || v.status === 'processing');
    if (!active) return;
    const t = setInterval(load, 6000);
    return () => clearInterval(t);
  }, [videos]);

  const toggleFavorite = async (id: string) => {
    const r = await api<{ favorite: boolean }>(`/api/videos/${id}/favorite`, { method: 'POST' });
    setVideos((vs) => (favorite && !r.favorite ? vs.filter((v) => v.id !== id) : vs.map((v) => (v.id === id ? { ...v, favorite: r.favorite } : v))));
  };

  const remove = async (id: string) => {
    if (!confirm('Bu video silinsin mi? Bu işlem geri alınamaz.')) return;
    await api(`/api/videos/${id}`, { method: 'DELETE' });
    setVideos((vs) => vs.filter((v) => v.id !== id));
  };

  const list = (filter === 'all' ? videos : videos.filter((v) => v.status === filter)).slice(0, limit);

  if (error) return <div className="notice warn">{error}</div>;
  if (!videos.length) {
    return <div className="empty">{favorite ? 'Henüz favori video yok.' : 'Henüz video üretilmedi.'}</div>;
  }

  return (
    <>
      {showFilters && (
        <div className="filters">
          {[
            ['all', 'Tümü'], ['pending', 'Bekliyor'], ['processing', 'Oluşturuluyor'],
            ['completed', 'Tamamlandı'], ['failed', 'Hata'],
          ].map(([value, label]) => (
            <button key={value} className={`chip ${filter === value ? 'active' : ''}`} onClick={() => setFilter(value)}>
              {label}
            </button>
          ))}
        </div>
      )}
      <div className="video-grid">
        {list.map((v) => (
          <article className="video-card" key={v.id}>
            <div className="thumb">
              {v.status === 'completed' && v.video_url ? (
                <video src={v.video_url} preload="metadata" muted playsInline />
              ) : (
                <div className={`thumb-placeholder ${v.status}`}>
                  {v.status === 'failed' ? <XCircle size={28} /> : <Loader2 size={28} className={v.status === 'processing' ? 'spin' : ''} />}
                </div>
              )}
              <span className="type-tag">{TYPE_LABELS[v.type]}</span>
            </div>
            <div className="video-body">
              <div className="video-title">{v.title}</div>
              <div className="video-meta">
                <StatusBadge status={v.status} />
                <span className="date">{new Date(v.created_at).toLocaleDateString('tr-TR')}</span>
              </div>
              {v.status === 'failed' && v.error && <div className="video-error">{v.error}</div>}
              <div className="video-actions">
                <button className="icon-btn" title={v.favorite ? 'Favoriden çıkar' : 'Favorilere ekle'}
                  onClick={() => toggleFavorite(v.id)}>
                  <Star size={17} className={v.favorite ? 'starred' : ''} />
                </button>
                {v.status === 'completed' && (
                  <>
                    <button className="icon-btn" title="Oynat" onClick={() => setPlaying(v)}><Play size={17} /></button>
                    <a className="icon-btn" title="MP4 indir" href={videoDownloadUrl(v.id)}><DownloadIcon /></a>
                  </>
                )}
                <button className="icon-btn danger" title="Sil" onClick={() => remove(v.id)}><Trash2 size={17} /></button>
              </div>
            </div>
          </article>
        ))}
      </div>

      {playing && (
        <div className="modal" onClick={() => setPlaying(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <strong>{playing.title}</strong>
              <button className="icon-btn" onClick={() => setPlaying(null)}>✕</button>
            </div>
            <video src={playing.video_url!} controls autoPlay className="player" />
            <a className="btn primary full" href={videoDownloadUrl(playing.id)}>MP4 indir</a>
          </div>
        </div>
      )}
    </>
  );
}

function DownloadIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}
