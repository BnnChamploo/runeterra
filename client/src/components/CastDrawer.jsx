import { useState, useMemo, useRef } from 'react';
import { X, Search, Plus, Pencil, Trash2, Upload, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { getAvatarUrl, createAvatarErrorHandler } from '../utils/avatar';
import { REGIONS, formatSpeakerName } from '../utils/constants';
import api from '../utils/api';
import {
  upsertSandboxCharacter,
  deleteSandboxCharacter,
  compressImageFileToDataUrl,
} from '../utils/studioStore';

const CastDrawer = ({ open, onClose, creator, characters, onCharactersChange }) => {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const [tab, setTab] = useState('custom'); // 'custom' | 'builtin'
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null); // null or character object
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  const [form, setForm] = useState({
    name: '',
    en_name: '',
    rank: '',
    title: '',
    identity: '',
    region: '',
    avatarPreview: '',
    avatarFile: null,
  });

  const customList = useMemo(
    () => characters.filter((c) => !c.is_builtin),
    [characters]
  );

  const builtinList = useMemo(
    () => characters.filter((c) => c.is_builtin),
    [characters]
  );

  const filtered = useMemo(() => {
    const base = tab === 'custom' ? customList : builtinList;
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter((c) =>
      [c.name, c.en_name, c.rank, c.title, c.identity].some((v) =>
        String(v || '').toLowerCase().includes(q)
      )
    );
  }, [tab, customList, builtinList, query]);

  if (!open) return null;

  const startCreate = () => {
    setError('');
    setEditing('new');
    setForm({
      name: '',
      en_name: '',
      rank: '',
      title: '',
      identity: '',
      region: '',
      avatarPreview: '',
      avatarFile: null,
    });
  };

  const startEdit = (char) => {
    setError('');
    setEditing(char);
    setForm({
      name: char.name || '',
      en_name: char.en_name || '',
      rank: char.rank || '',
      title: char.title || '',
      identity: char.identity || '',
      region: char.region || '',
      avatarPreview: char.avatar ? getAvatarUrl(char.avatar, char.name) : '',
      avatarFile: null,
    });
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 360, 0.85);
      setForm((prev) => ({ ...prev, avatarPreview: dataUrl, avatarFile: file }));
    } catch {
      setError(isEn ? 'Could not read image' : '无法读取图片');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError(isEn ? 'Name is required' : '请填写角色名称');
      return;
    }
    setSaving(true);
    setError('');

    try {
      if (creator) {
        const fd = new FormData();
        fd.append('name', form.name.trim());
        fd.append('en_name', form.en_name.trim());
        fd.append('rank', form.rank.trim() || '坚韧黑铁');
        fd.append('title', form.title.trim());
        fd.append('identity', form.identity.trim());
        fd.append('region', form.region.trim());
        if (form.avatarFile) fd.append('avatar', form.avatarFile);

        let saved;
        if (editing === 'new') {
          const res = await api.post('/characters', fd, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });
          saved = res.data;
          onCharactersChange([saved, ...characters]);
        } else {
          const res = await api.put(`/characters/${editing.id}`, fd, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });
          saved = res.data;
          onCharactersChange(characters.map((c) => (c.id === saved.id ? saved : c)));
        }
      } else {
        const saved = upsertSandboxCharacter({
          id: editing === 'new' ? undefined : editing.id,
          name: form.name.trim(),
          en_name: form.en_name.trim(),
          rank: form.rank.trim() || 'Iron',
          title: form.title.trim(),
          identity: form.identity.trim(),
          region: form.region.trim(),
          avatar: form.avatarPreview || (editing !== 'new' ? editing.avatar : ''),
        });
        if (editing === 'new') onCharactersChange([saved, ...characters]);
        else onCharactersChange(characters.map((c) => (String(c.id) === String(saved.id) ? saved : c)));
      }
      setEditing(null);
    } catch (err) {
      setError(err.response?.data?.error || (isEn ? 'Save failed' : '保存失败'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (char) => {
    if (!window.confirm(isEn ? `Delete "${char.name}"?` : `确定删除角色「${char.name}」吗？`)) return;
    try {
      if (creator && !char.is_local) {
        await api.delete(`/characters/${char.id}`);
      } else {
        deleteSandboxCharacter(char.id);
      }
      onCharactersChange(characters.filter((c) => String(c.id) !== String(char.id)));
    } catch (err) {
      alert(err.response?.data?.error || (isEn ? 'Delete failed' : '删除失败'));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/55 backdrop-blur-xs" onClick={onClose} />
      <aside className="relative w-full max-w-md h-full border-l theme-card flex flex-col z-10">
        {/* Header */}
        <div className="px-5 py-4 border-b theme-divider flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold font-display theme-accent">
              {isEn ? 'Character Cast' : '剧组角色库'}
            </h2>
            <p className="text-xs theme-text-muted mt-0.5">
              {creator
                ? isEn ? 'Private to your creator workspace' : '私有角色仅在你的空间可见'
                : isEn ? 'Stored in local browser sandbox' : '本地沙盒角色，登录后可云端同步'}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-md theme-btn-ghost">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 pb-2 flex items-center gap-2 border-b theme-divider">
          <button
            type="button"
            onClick={() => { setTab('custom'); setEditing(null); }}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              tab === 'custom' ? 'theme-btn-primary' : 'theme-btn-ghost'
            }`}
          >
            {isEn ? `Custom (${customList.length})` : `自建角色 (${customList.length})`}
          </button>
          <button
            type="button"
            onClick={() => { setTab('builtin'); setEditing(null); }}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              tab === 'builtin' ? 'theme-btn-primary' : 'theme-btn-ghost'
            }`}
          >
            {isEn ? `Champions (${builtinList.length})` : `内置英雄 (${builtinList.length})`}
          </button>
          {tab === 'custom' && !editing && (
            <button
              type="button"
              onClick={startCreate}
              className="ml-auto flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold theme-btn-ghost"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isEn ? 'New' : '新建'}</span>
            </button>
          )}
        </div>

        {/* Body */}
        {editing ? (
          <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-4">
            {error && (
              <div className="p-2.5 rounded-lg text-xs border border-[var(--accent-danger)] bg-[var(--bg-danger-soft)] text-[var(--accent-danger)]">
                {error}
              </div>
            )}

            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full border-2 border-[var(--accent-gold)] theme-elevated overflow-hidden flex items-center justify-center shrink-0">
                {form.avatarPreview ? (
                  <img src={form.avatarPreview} alt="preview" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-xl font-bold theme-accent">
                    {(form.name || '?')[0].toUpperCase()}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium theme-btn-ghost"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{isEn ? 'Upload Avatar' : '上传头像'}</span>
              </button>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs theme-text-secondary mb-1">
                  {isEn ? 'Display Name *' : '角色名 *'}
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-md text-sm theme-input"
                  required
                />
              </div>
              <div>
                <label className="block text-xs theme-text-secondary mb-1">
                  {isEn ? 'English Alias' : '英文名'}
                </label>
                <input
                  type="text"
                  value={form.en_name}
                  onChange={(e) => setForm({ ...form, en_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-md text-sm theme-input"
                />
              </div>
              <div>
                <label className="block text-xs theme-text-secondary mb-1">
                  {isEn ? 'Default Rank' : '默认段位/外号'}
                </label>
                <input
                  type="text"
                  value={form.rank}
                  onChange={(e) => setForm({ ...form, rank: e.target.value })}
                  className="w-full px-3 py-2 rounded-md text-sm theme-input"
                />
              </div>
              <div>
                <label className="block text-xs theme-text-secondary mb-1">
                  {isEn ? 'Default Region' : '常驻地区'}
                </label>
                <select
                  value={form.region}
                  onChange={(e) => setForm({ ...form, region: e.target.value })}
                  className="w-full px-3 py-2 rounded-md text-sm theme-input"
                >
                  <option value="">{isEn ? 'None' : '无'}</option>
                  {REGIONS.map((r) => (
                    <option key={r.cn} value={isEn ? r.en : r.cn}>
                      {isEn ? r.en : r.cn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs theme-text-secondary mb-1">
                  {isEn ? 'Title' : '头衔'}
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-md text-sm theme-input"
                />
              </div>
              <div>
                <label className="block text-xs theme-text-secondary mb-1">
                  {isEn ? 'Role' : '身份'}
                </label>
                <input
                  type="text"
                  value={form.identity}
                  onChange={(e) => setForm({ ...form, identity: e.target.value })}
                  className="w-full px-3 py-2 rounded-md text-sm theme-input"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="flex-1 px-3 py-2 rounded-md text-sm theme-btn-ghost"
              >
                {isEn ? 'Cancel' : '取消'}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 px-3 py-2 rounded-md text-sm font-semibold theme-btn-primary disabled:opacity-50"
              >
                {saving ? (isEn ? 'Saving...' : '保存中...') : (isEn ? 'Save' : '保存')}
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="px-5 py-3">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 theme-text-muted" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={isEn ? 'Search characters...' : '搜索角色...'}
                  className="w-full pl-9 pr-3 py-2 rounded-md text-sm theme-input"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 pb-6 space-y-2">
              {filtered.length === 0 ? (
                <div className="py-12 text-center text-sm theme-text-muted">
                  {tab === 'custom'
                    ? isEn ? 'No custom characters yet.' : '暂无自建角色。'
                    : isEn ? 'No matches found.' : '未找到匹配英雄。'}
                </div>
              ) : (
                filtered.map((c) => {
                  const avatarUrl = getAvatarUrl(c.avatar, c.name);
                  return (
                    <div
                      key={c.id}
                      className="flex items-center gap-3 p-2.5 rounded-lg border theme-elevated"
                    >
                      {avatarUrl ? (
                        <div className="relative w-10 h-10 shrink-0">
                          <img
                            src={avatarUrl}
                            alt={c.name}
                            className="w-10 h-10 rounded-full object-cover border border-[#C9AA71]"
                            onError={createAvatarErrorHandler(c.name, avatarUrl)}
                          />
                          <div
                            className="hidden absolute inset-0 rounded-full border border-[#C9AA71] theme-card items-center justify-center text-xs font-bold theme-accent leading-none"
                          >
                            {(c.name || '?')[0].toUpperCase()}
                          </div>
                        </div>
                      ) : (
                        <div className="w-10 h-10 shrink-0 rounded-full border border-[#C9AA71] theme-elevated flex items-center justify-center text-xs font-bold theme-accent leading-none">
                          {(c.name || '?')[0].toUpperCase()}
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-semibold theme-text-primary truncate">
                            {formatSpeakerName(c.name, c.en_name, lang)}
                          </span>
                          {c.is_builtin && (
                            <ShieldCheck className="w-3.5 h-3.5 theme-teal shrink-0" title="Built-in" />
                          )}
                        </div>
                        <div className="text-xs theme-text-muted truncate">
                          {[c.rank, c.title, c.identity].filter(Boolean).join(' · ') || c.en_name || '-'}
                        </div>
                      </div>
                      {!c.is_builtin && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEdit(c)}
                            className="p-1.5 rounded-md theme-text-secondary hover:text-[var(--accent-gold)] hover:bg-[var(--bg-accent-soft)]"
                            title={isEn ? 'Edit' : '编辑'}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(c)}
                            className="p-1.5 rounded-md theme-text-secondary hover:text-[var(--accent-danger)] hover:bg-[var(--bg-danger-soft)]"
                            title={isEn ? 'Delete' : '删除'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}
      </aside>
    </div>
  );
};

export default CastDrawer;
