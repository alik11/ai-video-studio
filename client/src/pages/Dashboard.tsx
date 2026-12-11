import { Link } from 'react-router-dom';
import { ArrowRight, Clapperboard, Coins, Image as ImageIcon, Mic, Share2 } from 'lucide-react';
import { useAuth } from '../auth';
import { ProviderNotice, VideoGrid } from '../components/video';

const cards = [
  { to: '/metinden-video', title: 'Metinden Video', desc: 'Açıklamadan sinematik video üret.', icon: Clapperboard },
  { to: '/fotograftan-video', title: 'Fotoğraftan Video', desc: 'Fotoğrafını hareketlendir.', icon: ImageIcon },
  { to: '/konusan-portre', title: 'Konuşan Portre', desc: 'Fotoğrafı Türkçe konuştur.', icon: Mic },
  { to: '/sosyal-medya', title: 'Sosyal Medya', desc: 'Reels, TikTok, Shorts videoları.', icon: Share2 },
];

export default function Dashboard() {
  const { user } = useAuth();
  return (
    <div className="page">
      <div className="hero">
        <div>
          <span className="eyebrow">Hoş geldin, {user?.name}</span>
          <h1>Bir fikir yaz, <span className="grad">video</span> olarak geri al.</h1>
          <p>Gerçek yapay zekâ modelleriyle metinden video, animasyon ve konuşan portre üret.</p>
          <div className="hero-actions">
            <Link className="btn primary" to="/metinden-video">Video üret <ArrowRight size={16} /></Link>
            <Link className="btn ghost" to="/videolarim">Videolarım</Link>
          </div>
        </div>
        <div className="hero-card">
          <Coins size={30} />
          <span>Kredi bakiyen</span>
          <strong>{user?.credits ?? 0}</strong>
          <Link to="/kredi" className="tiny-link">Kredi geçmişi →</Link>
        </div>
      </div>

      <ProviderNotice />

      <div className="quick-grid">
        {cards.map(({ to, title, desc, icon: Icon }) => (
          <Link to={to} key={to} className="quick-card">
            <span className="quick-icon"><Icon size={22} /></span>
            <div>
              <strong>{title}</strong>
              <p>{desc}</p>
            </div>
          </Link>
        ))}
      </div>

      <div className="section-head">
        <h2>Son üretimler</h2>
        <Link to="/videolarim" className="tiny-link">Tümünü gör →</Link>
      </div>
      <VideoGrid limit={4} showFilters={false} />
    </div>
  );
}
