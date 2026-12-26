import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../utils/api';

const AuthCallback = ({ onLogin }) => {
  const navigate = useNavigate();
  const [error, setError] = useState('');

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, '');
    const params = new URLSearchParams(hash);
    const token = params.get('token');
    const errMsg = params.get('error');

    if (errMsg) {
      setError(decodeURIComponent(errMsg));
      return;
    }

    if (!token) {
      setError('Missing authentication token.');
      return;
    }

    localStorage.setItem('token', token);
    api
      .get('/auth/me')
      .then((res) => {
        onLogin(res.data, token);
        navigate('/', { replace: true });
      })
      .catch(() => {
        localStorage.removeItem('token');
        setError('Failed to verify session.');
      });
  }, [navigate, onLogin]);

  if (error) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <div className="theme-card rounded-2xl border p-6 text-sm text-[var(--accent-danger)]">{error}</div>
        <Link to="/login" className="inline-block px-4 py-2 rounded-lg text-sm font-semibold theme-btn-primary">
          Back to Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-20 text-center text-sm theme-accent">
      Signing in...
    </div>
  );
};

export default AuthCallback;
