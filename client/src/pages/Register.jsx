import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { useLanguage } from '../contexts/LanguageContext';
import { BrandRule } from '../components/BoardIcon';

const Register = ({ onLogin }) => {
  const { t, lang } = useLanguage();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError(lang === 'en' ? 'Passwords do not match' : '两次输入的密码不一致');
      return;
    }
    if (password.length < 8) {
      setError(lang === 'en' ? 'Password must be at least 8 characters' : '密码至少需要 8 位');
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('/auth/register', { username, password });
      onLogin(res.data.creator, res.data.token);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.error || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="theme-card rounded-2xl border p-7 sm:p-8 space-y-6">
        <div className="text-center">
          <h1
            className={`brand-wordmark-text leading-tight ${
              lang === 'en'
                ? 'brand-font-en text-xl sm:text-2xl tracking-[0.08em]'
                : 'brand-font-zh text-[28px] sm:text-[32px] tracking-[0.08em]'
            }`}
          >
            {t('registerTitle')}
          </h1>
          <div className="w-36 mx-auto mt-1.5 brand-wordmark-text">
            <BrandRule />
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-lg text-sm border border-[var(--accent-danger)] bg-[var(--bg-danger-soft)] text-[var(--accent-danger)]">
            {error}
          </div>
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
              minLength={2}
              maxLength={32}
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
              minLength={8}
              autoComplete="new-password"
            />
          </div>
          <div>
            <label className="block text-xs font-medium theme-text-secondary mb-1.5">{t('confirmPassword')}</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg text-sm theme-input"
              required
              minLength={8}
              autoComplete="new-password"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg text-sm font-semibold theme-btn-primary disabled:opacity-50"
          >
            {loading ? '...' : t('signUp')}
          </button>
        </form>

        <p className="text-center text-sm theme-text-secondary">
          {t('hasAccount')}{' '}
          <Link to="/login" className="theme-accent font-medium hover:underline">
            {t('signIn')}
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Register;
