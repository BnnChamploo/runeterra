import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import api from '../utils/api';
import { getApiUrl } from '../utils/config';
import { useLanguage } from '../contexts/LanguageContext';
import { BrandCrest } from '../components/BoardIcon';

const GoogleMark = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
    <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.7-5.4 3.7-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z" />
  </svg>
);

const GithubMark = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 fill-current" aria-hidden="true">
    <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.09 3.29 9.4 7.86 10.92.58.11.79-.25.79-.55 0-.27-.01-1.17-.02-2.12-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.25 5.67.41.35.78 1.05.78 2.12 0 1.53-.01 2.76-.01 3.14 0 .31.21.67.8.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
  </svg>
);

const Login = ({ onLogin }) => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [providers, setProviders] = useState({ google: false, github: false });

  useEffect(() => {
    api.get('/auth/providers').then((res) => setProviders(res.data)).catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/login', { username, password });
      onLogin(res.data.creator, res.data.token);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.error || 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleOAuth = (provider) => {
    if (!providers[provider]) {
      setError(t('oauthUnavailable'));
      return;
    }
    const callbackUrl = `${window.location.origin}${import.meta.env.BASE_URL}auth/callback`.replace(/([^:]\/)\/+/g, '$1');
    window.location.href = `${getApiUrl(`/auth/${provider}/start`)}?redirect=${encodeURIComponent(callbackUrl)}`;
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="theme-card rounded-2xl border p-7 sm:p-8 space-y-6">
        <div className="flex flex-col items-center text-center gap-2">
          <BrandCrest className="w-10 h-10" />
          <h1 className="text-2xl font-bold font-display theme-accent">{t('loginTitle')}</h1>
        </div>

        {error && (
          <div className="p-3 rounded-lg text-sm border border-[var(--accent-danger)] bg-[var(--bg-danger-soft)] text-[var(--accent-danger)]">
            {error}
          </div>
        )}

        {(providers.google || providers.github) && (
          <>
            <div className="space-y-2.5">
              {providers.google && (
                <button
                  type="button"
                  onClick={() => handleOAuth('google')}
                  className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-lg text-sm font-medium theme-btn-ghost"
                >
                  <GoogleMark />
                  <span>{t('continueGoogle')}</span>
                </button>
              )}
              {providers.github && (
                <button
                  type="button"
                  onClick={() => handleOAuth('github')}
                  className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-lg text-sm font-medium theme-btn-ghost"
                >
                  <GithubMark />
                  <span>{t('continueGithub')}</span>
                </button>
              )}
              <div className="flex items-center justify-center gap-1.5 text-[11px] theme-text-muted pt-1">
                <ShieldCheck className="w-3.5 h-3.5 theme-teal shrink-0" />
                <span>{t('oauthPrivacyNote')}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs theme-text-muted">
              <div className="flex-1 border-t theme-divider" />
              <span>{t('orDivider')}</span>
              <div className="flex-1 border-t theme-divider" />
            </div>
          </>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium theme-text-secondary mb-1.5">{t('username')}</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg text-sm theme-input"
              required
              autoComplete="username"
            />
          </div>
          <div>
            <label className="block text-xs font-medium theme-text-secondary mb-1.5">{t('password')}</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg text-sm theme-input"
              required
              autoComplete="current-password"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg text-sm font-semibold theme-btn-primary disabled:opacity-50"
          >
            {loading ? '...' : t('signIn')}
          </button>
        </form>

        <p className="text-center text-sm theme-text-secondary">
          {t('noAccount')}{' '}
          <Link to="/register" className="theme-accent font-medium hover:underline">
            {t('signUp')}
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Login;
