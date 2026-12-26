import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Trash2, UploadCloud, Link2, Unlink } from 'lucide-react';
import api from '../utils/api';
import { getApiUrl } from '../utils/config';
import { useLanguage } from '../contexts/LanguageContext';
import { getSandboxPostsList, syncLocalDraftsToCloud } from '../utils/studioStore';

const AccountSettings = ({ creator, onUpdate }) => {
  const { lang, t } = useLanguage();
  const isEn = lang === 'en';
  const [displayName, setDisplayName] = useState(creator.display_name || creator.username);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [providers, setProviders] = useState({ google: false, github: false });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const localDraftCount = getSandboxPostsList().filter((d) => String(d.id).startsWith('local_') || d.source_modified).length;

  useEffect(() => {
    api.get('/auth/providers').then((res) => setProviders(res.data)).catch(() => {});
  }, []);

  const flashSuccess = (msg) => {
    setError('');
    setMessage(msg);
    setTimeout(() => setMessage(''), 3000);
  };

  const handleSaveName = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.put('/auth/me', { display_name: displayName });
      onUpdate(res.data);
      flashSuccess(isEn ? 'Profile updated' : '昵称已更新');
    } catch (err) {
      setError(err.response?.data?.error || 'Update failed');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.put('/auth/password', { currentPassword, newPassword });
      onUpdate(res.data.creator);
      setCurrentPassword('');
      setNewPassword('');
      flashSuccess(isEn ? 'Password updated' : '密码已更新');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update password');
    } finally {
      setBusy(false);
    }
  };

  const handleLinkOAuth = (provider) => {
    if (!providers[provider]) {
      setError(t('oauthUnavailable'));
      return;
    }
    const token = localStorage.getItem('token');
    const callbackUrl = `${window.location.origin}${import.meta.env.BASE_URL}auth/callback`.replace(/([^:]\/)\/+/g, '$1');
    window.location.href = `${getApiUrl(`/auth/${provider}/start`)}?redirect=${encodeURIComponent(callbackUrl)}&link_token=${encodeURIComponent(token || '')}`;
  };

  const handleUnlink = async (provider) => {
    try {
      const res = await api.delete(`/auth/oauth/${provider}`);
      onUpdate(res.data.creator);
      flashSuccess(isEn ? 'Account unlinked' : '已解除绑定');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to unlink');
    }
  };

  const handleSyncDrafts = async () => {
    setBusy(true);
    try {
      const count = await syncLocalDraftsToCloud();
      flashSuccess(isEn ? `Synced ${count} drafts to cloud` : `已同步 ${count} 篇草稿到云端`);
    } catch (err) {
      setError(err.response?.data?.error || 'Sync failed');
    } finally {
      setBusy(false);
    }
  };

  const handleClearWorkspace = async () => {
    if (!window.confirm(isEn ? 'Delete all non-showcase stories in your workspace?' : '确定清空你的所有非示例作品吗？')) return;
    setBusy(true);
    try {
      const res = await api.delete('/workspace/posts');
      flashSuccess(isEn ? `Cleared ${res.data.deleted} stories` : `已清空 ${res.data.deleted} 篇作品`);
    } catch (err) {
      setError(err.response?.data?.error || 'Clear failed');
    } finally {
      setBusy(false);
    }
  };

  const linkedProviders = new Set((creator.oauth_providers || []).map((p) => p.provider));

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold font-display theme-accent">{t('account')}</h1>
        <Link to="/" className="text-sm theme-text-secondary hover:text-[var(--accent-gold)]">
          {t('backHome')}
        </Link>
      </div>

      {error && (
        <div className="p-3 rounded-lg text-sm border border-[var(--accent-danger)] bg-[var(--bg-danger-soft)] text-[var(--accent-danger)]">
          {error}
        </div>
      )}
      {message && (
        <div className="p-3 rounded-lg text-sm border border-[var(--accent-teal)] bg-[var(--bg-teal-soft)] theme-teal">
          {message}
        </div>
      )}

      {/* Profile */}
      <form onSubmit={handleSaveName} className="theme-card rounded-xl border p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold theme-text-primary">{isEn ? 'Creator Profile' : '创作者资料'}</h2>
          <span className="text-xs px-2 py-0.5 rounded theme-elevated theme-text-secondary">
            @{creator.username}
          </span>
        </div>
        <div className="flex gap-3">
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="flex-1 px-3.5 py-2 rounded-lg text-sm theme-input"
            required
          />
          <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg text-sm font-semibold theme-btn-primary">
            {t('save')}
          </button>
        </div>
      </form>

      {/* OAuth Connections */}
      {(() => {
        const visibleProviders = ['google', 'github'].filter((p) => providers[p] || linkedProviders.has(p));
        if (visibleProviders.length === 0) return null;
        return (
          <div className="theme-card rounded-xl border p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold theme-text-primary">{isEn ? 'Connected Accounts' : '第三方登录绑定'}</h2>
              <span className="flex items-center gap-1 text-xs theme-teal">
                <ShieldCheck className="w-3.5 h-3.5" />
                {isEn ? 'No email stored' : '不存储邮箱'}
              </span>
            </div>
            {visibleProviders.map((provider) => {
              const isLinked = linkedProviders.has(provider);
              return (
                <div key={provider} className="flex items-center justify-between p-3 rounded-lg border theme-elevated">
                  <span className="text-sm font-medium capitalize theme-text-primary">{provider}</span>
                  {isLinked ? (
                    <button
                      type="button"
                      onClick={() => handleUnlink(provider)}
                      className="flex items-center gap-1.5 px-3 py-1 rounded-md text-xs theme-btn-ghost hover:text-[var(--accent-danger)]"
                    >
                      <Unlink className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Unlink' : '解绑'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleLinkOAuth(provider)}
                      className="flex items-center gap-1.5 px-3 py-1 rounded-md text-xs theme-btn-ghost"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Connect' : '绑定'}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        );
      })()}

      {/* Password */}
      <form onSubmit={handleSavePassword} className="theme-card rounded-xl border p-6 space-y-3">
        <h2 className="text-base font-semibold theme-text-primary">
          {creator.has_password
            ? isEn ? 'Change Password' : '修改密码'
            : isEn ? 'Set Password' : '设置密码'}
        </h2>
        <div className="grid sm:grid-cols-2 gap-3">
          {creator.has_password && (
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder={isEn ? 'Current password' : '当前密码'}
              className="px-3.5 py-2 rounded-lg text-sm theme-input"
              required
            />
          )}
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder={isEn ? 'New password (8+ chars)' : '新密码（至少 8 位）'}
            className="px-3.5 py-2 rounded-lg text-sm theme-input"
            required
            minLength={8}
          />
        </div>
        <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg text-sm font-semibold theme-btn-ghost">
          {isEn ? 'Update Password' : '更新密码'}
        </button>
      </form>

      {/* Workspace Data */}
      <div className="theme-card rounded-xl border p-6 space-y-3">
        <h2 className="text-base font-semibold theme-text-primary">{isEn ? 'Workspace Data' : '空间数据管理'}</h2>
        <div className="flex flex-wrap gap-3">
          {localDraftCount > 0 && (
            <button
              type="button"
              onClick={handleSyncDrafts}
              disabled={busy}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold theme-btn-primary"
            >
              <UploadCloud className="w-4 h-4" />
              <span>{t('syncDrafts')} ({localDraftCount})</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleClearWorkspace}
            disabled={busy}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium border border-[var(--accent-danger)] text-[var(--accent-danger)] hover:bg-[var(--bg-danger-soft)]"
          >
            <Trash2 className="w-4 h-4" />
            <span>{isEn ? 'Clear Personal Drafts' : '清空个人非示例作品'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default AccountSettings;
