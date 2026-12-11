import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Clapperboard, Coins, Film, Home, Image as ImageIcon, LogOut, Menu, Mic,
  Settings, Share2, Shield, Star, User as UserIcon, X,
} from 'lucide-react';
import { useAuth } from '../auth';

const items = [
  { to: '/', label: 'Ana Sayfa', icon: Home, end: true },
  { to: '/metinden-video', label: 'Metinden Video', icon: Clapperboard },
  { to: '/fotograftan-video', label: 'Fotoğraftan Video', icon: ImageIcon },
  { to: '/konusan-portre', label: 'Konuşan Portre', icon: Mic },
  { to: '/sosyal-medya', label: 'Sosyal Medya Videosu', icon: Share2 },
  { to: '/videolarim', label: 'Videolarım', icon: Film },
  { to: '/favorilerim', label: 'Favorilerim', icon: Star },
  { to: '/kredi', label: 'Kredi Bakiyem', icon: Coins },
  { to: '/profilim', label: 'Profilim', icon: UserIcon },
  { to: '/ayarlar', label: 'Ayarlar', icon: Settings },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/auth');
  };

  return (
    <div className="shell">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand">
          <span className="brand-mark">AI</span>
          <span>Video Studio</span>
          <button className="icon-btn mobile-only" onClick={() => setOpen(false)} aria-label="Menüyü kapat">
            <X size={20} />
          </button>
        </div>
        <nav>
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)}
              className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}>
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
          {user?.role === 'admin' && (
            <NavLink to="/admin" onClick={() => setOpen(false)}
              className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}>
              <Shield size={18} />
              <span>Yönetici Paneli</span>
            </NavLink>
          )}
        </nav>
        <div className="sidebar-foot">
          <div className="credit-pill">
            <Coins size={16} />
            <strong>{user?.credits ?? 0}</strong> kredi
          </div>
          <div className="user-mini">
            <div className="avatar">{user?.name?.charAt(0).toUpperCase()}</div>
            <div>
              <div className="user-name">{user?.name}</div>
              <div className="user-plan">{user?.plan === 'premium' ? 'Premium' : 'Ücretsiz'}</div>
            </div>
          </div>
          <button className="btn ghost full" onClick={handleLogout}>
            <LogOut size={16} /> Çıkış yap
          </button>
        </div>
      </aside>

      {open && <div className="overlay" onClick={() => setOpen(false)} />}

      <main className="main">
        <header className="topbar-mobile">
          <button className="icon-btn" onClick={() => setOpen(true)} aria-label="Menüyü aç">
            <Menu size={22} />
          </button>
          <span className="brand-small">AI Video Studio</span>
          <span className="credit-mini"><Coins size={14} /> {user?.credits ?? 0}</span>
        </header>
        <Outlet />
      </main>
    </div>
  );
}
