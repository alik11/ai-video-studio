import type { ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import Layout from './components/Layout';
import AuthPage from './pages/AuthPage';
import ResetPage from './pages/ResetPage';
import Dashboard from './pages/Dashboard';
import CreateText from './pages/CreateText';
import CreateImage from './pages/CreateImage';
import CreateTalking from './pages/CreateTalking';
import CreateSocial from './pages/CreateSocial';
import VideosPage from './pages/VideosPage';
import Credits from './pages/Credits';
import Profile from './pages/Profile';
import Settings from './pages/Settings';
import Admin from './pages/Admin';

function Protected({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="splash">Yükleniyor…</div>;
  if (!user) return <Navigate to="/auth" replace />;
  return <>{children}</>;
}

export default function App() {
  const { user, loading } = useAuth();
  return (
    <Routes>
      <Route path="/auth" element={user && !loading ? <Navigate to="/" replace /> : <AuthPage />} />
      <Route path="/reset" element={<ResetPage />} />
      <Route element={<Protected><Layout /></Protected>}>
        <Route index element={<Dashboard />} />
        <Route path="/metinden-video" element={<CreateText />} />
        <Route path="/fotograftan-video" element={<CreateImage />} />
        <Route path="/konusan-portre" element={<CreateTalking />} />
        <Route path="/sosyal-medya" element={<CreateSocial />} />
        <Route path="/videolarim" element={<VideosPage />} />
        <Route path="/favorilerim" element={<VideosPage favorite />} />
        <Route path="/kredi" element={<Credits />} />
        <Route path="/profilim" element={<Profile />} />
        <Route path="/ayarlar" element={<Settings />} />
        <Route path="/admin" element={<Admin />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
