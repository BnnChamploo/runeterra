import { useState, useEffect, useCallback } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { ThemeProvider } from './contexts/ThemeContext';
import { LanguageProvider, useLanguage } from './contexts/LanguageContext';
import Navbar from './components/Navbar';
import OnboardingModal from './components/OnboardingModal';
import CastDrawer from './components/CastDrawer';
import Home from './pages/Home';
import ThreadStudio from './pages/ThreadStudio';
import Login from './pages/Login';
import Register from './pages/Register';
import AuthCallback from './pages/AuthCallback';
import AccountSettings from './pages/AccountSettings';
import api from './utils/api';
import { getOfflineAllCharacters, FALLBACK_SHOWCASE_POSTS } from './utils/studioStore';

const ONBOARDING_KEY = 'bandle_onboarded_v2';

function SpaRedirectHandler() {
  const navigate = useNavigate();
  useEffect(() => {
    const saved = sessionStorage.getItem('spa_redirect');
    if (saved) {
      sessionStorage.removeItem('spa_redirect');
      const stripped = saved.replace(/^\/runeterra/, '') || '/';
      navigate(stripped, { replace: true });
    }
  }, [navigate]);
  return null;
}

function AppShell() {
  const { lang } = useLanguage();
  const navigate = useNavigate();

  const [creator, setCreator] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [characters, setCharacters] = useState(() => getOfflineAllCharacters());
  const [showCast, setShowCast] = useState(false);
  const [showGuide, setShowGuide] = useState(() => !localStorage.getItem(ONBOARDING_KEY));

  const loadCharacters = useCallback(async (isLoggedIn) => {
    try {
      const res = await api.get('/characters');
      if (Array.isArray(res.data) && res.data.length > 0) {
        setCharacters(res.data);
        return;
      }
    } catch {
      // Offline / backend waking up fallback
    }
    if (!isLoggedIn) {
      setCharacters(getOfflineAllCharacters());
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      setAuthLoading(false);
      loadCharacters(false);
      return;
    }

    api
      .get('/auth/me')
      .then((res) => {
        setCreator(res.data);
        localStorage.setItem('creator', JSON.stringify(res.data));
        loadCharacters(true);
      })
      .catch(() => {
        localStorage.removeItem('token');
        localStorage.removeItem('creator');
        setCreator(null);
        loadCharacters(false);
      })
      .finally(() => setAuthLoading(false));
  }, [loadCharacters]);

  useEffect(() => {
    const handleExpired = () => {
      setCreator(null);
      loadCharacters(false);
    };
    window.addEventListener('authExpired', handleExpired);
    return () => window.removeEventListener('authExpired', handleExpired);
  }, [loadCharacters]);

  const handleLogin = (creatorData, token) => {
    localStorage.setItem('token', token);
    localStorage.setItem('creator', JSON.stringify(creatorData));
    setCreator(creatorData);
    loadCharacters(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('creator');
    setCreator(null);
    loadCharacters(false);
    navigate('/');
  };

  const handleCloseGuide = () => {
    localStorage.setItem(ONBOARDING_KEY, '1');
    setShowGuide(false);
  };

  const handleTrySample = async () => {
    handleCloseGuide();
    try {
      const res = await api.get('/posts', { params: { scope: 'showcase' } });
      const list = Array.isArray(res.data) ? res.data : [];
      const preferred =
        list.find((p) => (lang === 'en' ? p.lang === 'en' : true)) || list[0];
      if (preferred) {
        navigate(`/post/${preferred.id}`);
        return;
      }
    } catch {
      // fallback
    }
    navigate(`/post/${FALLBACK_SHOWCASE_POSTS[0].id}`);
  };

  const handleStartBlank = () => {
    handleCloseGuide();
    navigate('/studio/new');
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center theme-bg">
        <div className="text-sm font-medium theme-accent">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen theme-bg flex flex-col">
      <SpaRedirectHandler />
      <Navbar
        creator={creator}
        onLogout={handleLogout}
        onOpenCast={() => setShowCast(true)}
        onOpenGuide={() => setShowGuide(true)}
      />

      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home creator={creator} />} />
          <Route
            path="/post/:id"
            element={
              <ThreadStudio
                creator={creator}
                characters={characters}
                onCharactersChange={setCharacters}
              />
            }
          />
          <Route
            path="/studio/new"
            element={
              <ThreadStudio
                creator={creator}
                characters={characters}
                onCharactersChange={setCharacters}
                isNew
              />
            }
          />
          <Route path="/create-post" element={<Navigate to="/studio/new" replace />} />
          <Route
            path="/login"
            element={creator ? <Navigate to="/" replace /> : <Login onLogin={handleLogin} />}
          />
          <Route
            path="/register"
            element={creator ? <Navigate to="/" replace /> : <Register onLogin={handleLogin} />}
          />
          <Route path="/auth/callback" element={<AuthCallback onLogin={handleLogin} />} />
          <Route
            path="/profile"
            element={
              creator ? (
                <AccountSettings
                  creator={creator}
                  onUpdate={(c) => {
                    setCreator(c);
                    localStorage.setItem('creator', JSON.stringify(c));
                  }}
                />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <OnboardingModal
        open={showGuide}
        onClose={handleCloseGuide}
        onTrySample={handleTrySample}
        onStartBlank={handleStartBlank}
      />

      <CastDrawer
        open={showCast}
        onClose={() => setShowCast(false)}
        creator={creator}
        characters={characters}
        onCharactersChange={setCharacters}
      />
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <Router basename="/runeterra">
          <AppShell />
        </Router>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;
