import { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  DndContext,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowLeft,
  Save,
  ImageDown,
  Columns2,
  BookOpen,
  GripVertical,
  Trash2,
  CornerDownRight,
  SlidersHorizontal,
  Send,
  Smartphone,
  Monitor,
  Sun,
  Moon,
  RotateCcw,
  FileJson,
  Sparkles,
  ImagePlus,
  X,
  Check,
  ChevronDown,
} from 'lucide-react';
import api from '../utils/api';
import { useLanguage } from '../contexts/LanguageContext';
import { useTheme } from '../contexts/ThemeContext';
import {
  CATEGORIES,
  MAIN_BOARD_KEYS,
  REGIONS,
  getMainCategory,
  getCategoryLabel,
  formatSpeakerName,
} from '../utils/constants';
import { getAvatarUrl, createAvatarErrorHandler } from '../utils/avatar';
import { getUploadUrl } from '../utils/config';
import {
  FALLBACK_SHOWCASE_POSTS,
  getSandboxPost,
  saveSandboxPost,
  deleteSandboxPost,
  upsertSandboxCharacter,
  exportStoryAsJson,
  compressImageFileToDataUrl,
} from '../utils/studioStore';
import SpeakerSelect from '../components/SpeakerSelect';
import RichEditor, { isRichTextEmpty } from '../components/RichEditor';
import ForumThreadRenderer from '../components/ForumThreadRenderer';
import ExportModal from '../components/ExportModal';

const MetaField = ({ label, tooltip, children }) => (
  <div data-tooltip={tooltip || label} className="min-w-0">
    <label className="flex items-stretch rounded-md border theme-border bg-[var(--bg-input)] overflow-hidden focus-within:border-[#C9AA71] transition-colors min-w-0">
      <span className="px-2 py-1 text-[11px] font-medium theme-accent bg-[var(--bg-quote)] border-r theme-border flex items-center whitespace-nowrap select-none shrink-0">
        {label}
      </span>
      {children}
    </label>
  </div>
);

const AnonToggleButton = ({ checked, onClick, label, tooltip, compact = false }) => (
  <button
    type="button"
    onClick={onClick}
    data-tooltip={tooltip}
    className={`inline-flex items-center gap-1.5 rounded-lg border font-medium whitespace-nowrap transition-colors ${
      compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
    } ${
      checked
        ? 'bg-[var(--bg-accent-soft)] theme-accent-strong border-[var(--border-strong)] font-semibold'
        : 'theme-border theme-text-secondary hover:text-[var(--text-primary)]'
    }`}
  >
    <span
      className={`inline-flex items-center justify-center rounded-[3px] border shrink-0 transition-colors ${
        compact ? 'w-3 h-3' : 'w-3.5 h-3.5'
      } ${
        checked
          ? 'bg-[#C9AA71] border-[#C9AA71] text-white'
          : 'border-[var(--text-muted)] bg-transparent'
      }`}
    >
      {checked && <Check className={compact ? 'w-2 h-2' : 'w-2.5 h-2.5'} strokeWidth={3.2} />}
    </span>
    <span>{label}</span>
  </button>
);

const SortableScriptFloor = ({
  reply,
  index,
  isActive,
  onActivate,
  onChange,
  onDelete,
  onQuote,
  characters,
  onCreateInlineCharacter,
  canUploadCloud,
  lang,
  t,
}) => {
  const [showMeta, setShowMeta] = useState(false);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: reply.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.55 : 1,
  };

  const speakerName = formatSpeakerName(
    reply.display_username || reply.username,
    reply.display_en_name,
    lang,
    reply.is_anonymous
  );

  const metaSummary = [reply.custom_time, reply.region, reply.user_title, reply.user_identity, reply.user_rank]
    .filter(Boolean)
    .join(' · ');

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={() => !isActive && onActivate(reply.id)}
      className={`rounded-xl border transition-colors ${
        isActive ? 'theme-card border-[var(--border-strong)]' : 'theme-elevated border-[var(--border-subtle)] cursor-pointer hover:border-[var(--border-strong)]'
      }`}
    >
      {/* Floor header */}
      <div className="px-3 py-2 flex flex-wrap items-center gap-2 border-b theme-divider">
        <button
          type="button"
          {...attributes}
          {...listeners}
          onClick={(e) => e.stopPropagation()}
          className="cursor-grab active:cursor-grabbing p-0.5 theme-text-muted hover:text-[var(--accent-gold)]"
          aria-label="Reorder floor"
        >
          <GripVertical className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-1" data-tooltip={t('floorNumLabel')} onClick={(e) => e.stopPropagation()}>
          <span className="text-xs font-mono theme-text-muted">#</span>
          <input
            type="number"
            min="1"
            value={reply.floor_number ?? index + 1}
            onChange={(e) => onChange(reply.id, { floor_number: parseInt(e.target.value, 10) || index + 1 })}
            className="w-12 px-1.5 py-0.5 rounded text-xs font-mono theme-input text-center"
          />
        </div>

        <div className="w-40 sm:w-44" onClick={(e) => e.stopPropagation()}>
          <SpeakerSelect
            value={reply.is_anonymous ? '' : reply.user_id}
            customName={reply.is_anonymous ? '' : reply.display_username}
            disabled={reply.is_anonymous}
            options={characters}
            onChange={(char) =>
              onChange(reply.id, {
                is_anonymous: false,
                user_id: char.id,
                display_username: char.name || char.username,
                display_en_name: char.en_name || '',
                display_avatar: char.avatar || '',
                display_rank: char.rank || '',
                region: reply.region || char.region || '',
              })
            }
            onCreateInline={(name) => onCreateInlineCharacter(name, (c) =>
              onChange(reply.id, {
                is_anonymous: false,
                user_id: c.id,
                display_username: c.name,
                display_en_name: '',
                display_avatar: c.avatar || '',
                display_rank: c.rank || '',
              })
            )}
          />
        </div>

        <div onClick={(e) => e.stopPropagation()}>
          <AnonToggleButton
            checked={Boolean(reply.is_anonymous)}
            onClick={() => onChange(reply.id, { is_anonymous: !reply.is_anonymous })}
            label={t('anonymous')}
            tooltip={t('anonTooltip')}
            compact
          />
        </div>

        <div className="ml-auto flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setShowMeta((v) => !v)}
            className={`p-1 rounded transition-colors ${
              showMeta ? 'bg-[var(--bg-accent-soft)] theme-accent' : 'theme-text-muted hover:text-[var(--text-primary)]'
            }`}
            data-tooltip={t('detailsTooltip')}
            aria-label={t('postMeta')}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onQuote(reply)}
            className="p-1 rounded theme-text-muted hover:text-[var(--accent-gold)]"
            data-tooltip={t('quote')}
            aria-label={t('quote')}
          >
            <CornerDownRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(reply.id)}
            className="p-1 rounded theme-text-muted hover:text-[var(--accent-danger)]"
            data-tooltip={t('delete')}
            aria-label={t('delete')}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Collapsible metadata drawer */}
      {showMeta && (
        <div
          className="px-3 py-2.5 grid grid-cols-2 sm:grid-cols-3 gap-2 border-b theme-divider bg-[var(--bg-quote)]"
          onClick={(e) => e.stopPropagation()}
        >
          <MetaField label={lang === 'en' ? 'Time' : '时间'} tooltip={t('timeLabel')}>
            <input
              type="text"
              value={reply.custom_time || ''}
              onChange={(e) => onChange(reply.id, { custom_time: e.target.value })}
              placeholder="YY-MM-DD HH:mm"
              className="flex-1 min-w-0 px-2 py-1 text-xs bg-transparent theme-text-primary outline-none"
            />
          </MetaField>
          <MetaField label={lang === 'en' ? 'Region' : '地区'} tooltip={t('regionLabel')}>
            <select
              value={reply.region || ''}
              onChange={(e) => onChange(reply.id, { region: e.target.value })}
              className="flex-1 min-w-0 px-2 py-1 text-xs bg-[var(--bg-input)] theme-text-primary outline-none"
            >
              <option value="">{lang === 'en' ? 'None' : '无'}</option>
              {REGIONS.map((r) => (
                <option key={r.cn} value={lang === 'en' ? r.en : r.cn}>
                  {lang === 'en' ? r.en : r.cn}
                </option>
              ))}
            </select>
          </MetaField>
          <MetaField label={lang === 'en' ? 'Rank' : '段位'} tooltip={t('rankLabel')}>
            <input
              type="text"
              value={reply.user_rank || ''}
              onChange={(e) => onChange(reply.id, { user_rank: e.target.value })}
              placeholder={t('rankLabel')}
              className="flex-1 min-w-0 px-2 py-1 text-xs bg-transparent theme-text-primary outline-none"
            />
          </MetaField>
          <MetaField label={lang === 'en' ? 'Title' : '头衔'} tooltip={t('titleLabel')}>
            <input
              type="text"
              value={reply.user_title || ''}
              onChange={(e) => onChange(reply.id, { user_title: e.target.value })}
              placeholder={t('titleLabel')}
              className="flex-1 min-w-0 px-2 py-1 text-xs bg-transparent theme-text-primary outline-none"
            />
          </MetaField>
          <MetaField label={lang === 'en' ? 'Role' : '身份'} tooltip={t('identityLabel')}>
            <input
              type="text"
              value={reply.user_identity || ''}
              onChange={(e) => onChange(reply.id, { user_identity: e.target.value })}
              placeholder={t('identityLabel')}
              className="flex-1 min-w-0 px-2 py-1 text-xs bg-transparent theme-text-primary outline-none"
            />
          </MetaField>
          <MetaField label={lang === 'en' ? 'Likes' : '赞'} tooltip={t('likes')}>
            <input
              type="number"
              min="0"
              value={reply.likes || 0}
              onChange={(e) => onChange(reply.id, { likes: parseInt(e.target.value, 10) || 0 })}
              className="flex-1 min-w-0 px-2 py-1 text-xs bg-transparent theme-text-primary outline-none"
            />
          </MetaField>
        </div>
      )}

      {/* Content area (single active editor rule) */}
      <div className="p-3">
        {reply.parent_reply_id && reply.parent_content && (
          <div className="mb-2 px-2 py-1 rounded border-l-2 border-[var(--accent-gold)] bg-[var(--bg-quote)] text-[11px] theme-text-secondary flex items-center gap-1.5">
            <CornerDownRight className="w-3 h-3 theme-accent shrink-0" />
            <span className="truncate">
              #{reply.parent_floor_number || '?'} {reply.parent_username || speakerName}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange(reply.id, { parent_reply_id: null, parent_floor_number: null, parent_username: '', parent_content: '' });
              }}
              className="ml-auto theme-text-muted hover:text-[var(--accent-danger)]"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {isActive ? (
          <RichEditor
            value={reply.content || ''}
            onChange={(html) => onChange(reply.id, { content: html })}
            placeholder={t('replyPlaceholder')}
            minHeight={72}
            compact
            autoFocus
            canUploadCloud={canUploadCloud}
          />
        ) : (
          <div className="space-y-1">
            <div
              className="rich-content text-xs sm:text-sm theme-text-primary line-clamp-3"
              dangerouslySetInnerHTML={{ __html: reply.content || '' }}
            />
            {metaSummary && <div className="text-[11px] theme-text-muted truncate">{metaSummary}</div>}
          </div>
        )}
      </div>
    </div>
  );
};

const ThreadStudio = ({ creator, characters, onCharactersChange, isNew = false }) => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { lang, t } = useLanguage();
  const { theme } = useTheme();
  const isEn = lang === 'en';

  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [saveLabel, setSaveLabel] = useState('');
  const [isSandbox, setIsSandbox] = useState(!creator);
  const [sourceShowcaseId, setSourceShowcaseId] = useState(null);

  const [viewMode, setViewMode] = useState('split'); // 'split' | 'read'
  const [mobileTab, setMobileTab] = useState('script'); // 'script' | 'preview' | 'export'
  const [previewWidth, setPreviewWidth] = useState('mobile'); // 'mobile' | 'wide' | 'desktop'
  const [previewTheme, setPreviewTheme] = useState(theme);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showOpMeta, setShowOpMeta] = useState(false);
  const [activeReplyId, setActiveReplyId] = useState(null);
  const [showStudioTip, setShowStudioTip] = useState(() => !localStorage.getItem('bandle_studio_tip_v1'));

  const dismissStudioTip = () => {
    localStorage.setItem('bandle_studio_tip_v1', '1');
    setShowStudioTip(false);
  };

  const [post, setPost] = useState(() => ({
    id: null,
    title: '',
    content: '',
    category: 'plaza_chat_daily',
    lang: lang,
    is_anonymous: false,
    user_id: null,
    display_username: '',
    display_en_name: '',
    display_avatar: '',
    display_rank: '',
    custom_time: '',
    region: '',
    user_title: '',
    user_identity: '',
    user_rank: '',
    views: 120,
    likes: 18,
    custom_replies_count: null,
    is_pinned: false,
    is_showcase: false,
    images: [],
  }));

  const [replies, setReplies] = useState([]);

  // Bottom quick composer state
  const [composerText, setComposerText] = useState('');
  const [composerSpeakerId, setComposerSpeakerId] = useState('');
  const [composerSpeakerName, setComposerSpeakerName] = useState('');
  const [composerSpeakerEnName, setComposerSpeakerEnName] = useState('');
  const [composerSpeakerAvatar, setComposerSpeakerAvatar] = useState('');
  const [composerAnon, setComposerAnon] = useState(false);
  const [composerQuote, setComposerQuote] = useState(null);
  const [composerShowMeta, setComposerShowMeta] = useState(false);
  const [composerMeta, setComposerMeta] = useState({
    custom_time: '',
    region: '',
    user_title: '',
    user_identity: '',
    user_rank: '',
  });
  const opImageRef = useRef(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Sync preview theme with app theme only initially
  useEffect(() => {
    setPreviewTheme(theme);
  }, [theme]);

  // Load thread
  useEffect(() => {
    if (isNew) {
      setIsSandbox(!creator);
      setLoading(false);
      return;
    }

    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        // Check local sandbox draft first for local_ IDs
        if (String(id).startsWith('local_')) {
          const local = getSandboxPost(id);
          if (local && active) {
            setPost(local);
            setReplies(local.replies || []);
            setIsSandbox(true);
          }
          return;
        }

        // Check bundled fallback demo IDs
        const fallbackMatch = FALLBACK_SHOWCASE_POSTS.find((p) => String(p.id) === String(id));
        if (fallbackMatch) {
          const localOverride = getSandboxPost(id);
          if (localOverride && active) {
            setPost(localOverride);
            setReplies(localOverride.replies || []);
          } else if (active) {
            setPost(fallbackMatch);
            setReplies(fallbackMatch.replies || []);
          }
          setIsSandbox(true);
          setSourceShowcaseId(fallbackMatch.id);
          return;
        }

        const [postRes, repliesRes] = await Promise.all([
          api.get(`/posts/${id}`),
          api.get(`/posts/${id}/replies`),
        ]);
        if (!active) return;

        const fetchedPost = postRes.data;
        const fetchedReplies = Array.isArray(repliesRes.data) ? repliesRes.data : [];

        // If user cannot edit cloud post (guest or non-owner viewing showcase), open local sandbox copy if present
        if (!fetchedPost.can_edit) {
          const localOverride = getSandboxPost(id);
          setSourceShowcaseId(fetchedPost.id);
          setIsSandbox(true);
          if (localOverride) {
            setPost({ ...localOverride, can_edit: false });
            setReplies(localOverride.replies || []);
          } else {
            setPost(fetchedPost);
            setReplies(fetchedReplies);
          }
        } else {
          setIsSandbox(false);
          setPost(fetchedPost);
          setReplies(fetchedReplies);
        }
      } catch (err) {
        console.error('Load thread error:', err);
        const localFallback = getSandboxPost(id);
        if (localFallback && active) {
          setPost(localFallback);
          setReplies(localFallback.replies || []);
          setIsSandbox(true);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [id, isNew, creator]);

  // Memory: auto-fill speaker metadata when switching to a speaker who already replied in this thread
  useEffect(() => {
    if (!composerSpeakerId || composerAnon) return;
    const prev = [...replies].reverse().find((r) => !r.is_anonymous && String(r.user_id) === String(composerSpeakerId));
    if (prev) {
      setComposerMeta((m) => ({
        custom_time: prev.custom_time || m.custom_time,
        region: prev.region || m.region,
        user_title: prev.user_title || '',
        user_identity: prev.user_identity || '',
        user_rank: prev.user_rank || '',
      }));
    }
  }, [composerSpeakerId, composerAnon, replies]);

  // Active cast chips appearing in the current thread
  const activeCast = useMemo(() => {
    const map = new Map();
    const register = (item) => {
      if (!item || item.is_anonymous) return;
      const key = item.user_id ? String(item.user_id) : item.display_username;
      if (!key || map.has(key)) return;
      map.set(key, {
        id: item.user_id || key,
        name: item.display_username || item.username,
        en_name: item.display_en_name || '',
        avatar: item.display_avatar || item.avatar || '',
        rank: item.display_rank || item.user_rank || '',
      });
    };
    register(post);
    replies.forEach(register);
    return Array.from(map.values()).slice(0, 8);
  }, [post, replies]);

  const handleCreateInlineCharacter = async (name, onReady) => {
    try {
      if (creator && !isSandbox) {
        const res = await api.post('/characters', { name });
        const created = res.data;
        onCharactersChange([created, ...characters]);
        onReady(created);
      } else {
        const created = upsertSandboxCharacter({ name });
        onCharactersChange([created, ...characters]);
        onReady(created);
      }
    } catch (err) {
      alert(err.response?.data?.error || 'Could not create character');
    }
  };

  const handleSave = async () => {
    if (!post.title.trim()) {
      alert(isEn ? 'Please enter a thread title.' : '请先填写帖子标题。');
      return;
    }
    setSaving(true);
    setSaveLabel(t('saving'));
    try {
      if (!creator || isSandbox) {
        const saved = saveSandboxPost(
          { ...post, source_modified: Boolean(sourceShowcaseId) },
          replies
        );
        setPost(saved);
        if (isNew) {
          navigate(`/post/${saved.id}`, { replace: true });
        }
        setSaveLabel(t('saved'));
      } else if (isNew || !post.id) {
        const res = await api.post('/posts', {
          ...post,
          custom_username: post.is_anonymous ? '' : post.display_username,
          replies: replies.map((r) => ({
            ...r,
            custom_username: r.is_anonymous ? '' : r.display_username,
          })),
        });
        setPost(res.data);
        setReplies(res.data.replies || []);
        navigate(`/post/${res.data.id}`, { replace: true });
        setSaveLabel(t('saved'));
      } else {
        const res = await api.put(`/posts/${post.id}/studio-save`, {
          post: {
            ...post,
            custom_username: post.is_anonymous ? '' : post.display_username,
          },
          replies: replies.map((r, idx) => ({
            ...r,
            floor_number: r.floor_number ?? idx + 1,
            custom_username: r.is_anonymous ? '' : r.display_username,
          })),
        });
        setPost(res.data.post);
        setReplies(res.data.replies || []);
        if (Array.isArray(res.data.characters)) {
          onCharactersChange(res.data.characters);
        }
        setSaveLabel(t('saved'));
      }
      setTimeout(() => setSaveLabel(''), 2000);
    } catch (err) {
      alert(err.response?.data?.error || (isEn ? 'Save failed' : '保存失败'));
      setSaveLabel('');
    } finally {
      setSaving(false);
    }
  };

  // Ctrl/Cmd + S shortcut
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleResetSandbox = async () => {
    if (!sourceShowcaseId) return;
    deleteSandboxPost(sourceShowcaseId);
    const fallbackMatch = FALLBACK_SHOWCASE_POSTS.find((p) => String(p.id) === String(sourceShowcaseId));
    if (fallbackMatch) {
      setPost(fallbackMatch);
      setReplies(fallbackMatch.replies || []);
      return;
    }
    try {
      const [postRes, repliesRes] = await Promise.all([
        api.get(`/posts/${sourceShowcaseId}`),
        api.get(`/posts/${sourceShowcaseId}/replies`),
      ]);
      setPost(postRes.data);
      setReplies(repliesRes.data || []);
    } catch {
      // Ignore
    }
  };

  const handleDeleteThread = async () => {
    if (!window.confirm(t('confirmDeleteThread'))) return;
    try {
      if (isSandbox || String(post.id).startsWith('local_')) {
        deleteSandboxPost(post.id);
      } else {
        await api.delete(`/posts/${post.id}`);
      }
      navigate('/');
    } catch (err) {
      alert(err.response?.data?.error || 'Delete failed');
    }
  };

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setReplies((items) => {
      const oldIdx = items.findIndex((r) => r.id === active.id);
      const newIdx = items.findIndex((r) => r.id === over.id);
      if (oldIdx < 0 || newIdx < 0) return items;
      return arrayMove(items, oldIdx, newIdx).map((r, idx) => ({
        ...r,
        floor_number: idx + 1,
        sort_order: idx,
      }));
    });
  };

  const handleReplyChange = (replyId, patch) => {
    setReplies((prev) =>
      prev.map((r) => (r.id === replyId ? { ...r, ...patch } : r))
    );
  };

  const handleReplyDelete = (replyId) => {
    if (!window.confirm(t('confirmDeleteFloor'))) return;
    setReplies((prev) => prev.filter((r) => r.id !== replyId));
    if (activeReplyId === replyId) setActiveReplyId(null);
  };

  const handleAddFloor = () => {
    if (isRichTextEmpty(composerText)) return;
    const maxFloor = replies.reduce((max, r) => Math.max(max, Number(r.floor_number || 0)), 0);
    const nextReply = {
      id: `tmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      floor_number: maxFloor + 1,
      sort_order: replies.length,
      is_anonymous: composerAnon,
      user_id: composerAnon ? null : composerSpeakerId || null,
      display_username: composerAnon ? t('anonName') : composerSpeakerName || t('anonName'),
      display_en_name: composerAnon ? '' : composerSpeakerEnName,
      display_avatar: composerAnon ? '' : composerSpeakerAvatar,
      display_rank: composerAnon ? '' : composerMeta.user_rank || '',
      content: composerText,
      custom_time: composerMeta.custom_time || '',
      region: composerMeta.region || '',
      user_title: composerMeta.user_title || '',
      user_identity: composerMeta.user_identity || '',
      user_rank: composerMeta.user_rank || '',
      likes: 0,
      images: [],
      parent_reply_id: composerQuote?.id || null,
      parent_floor_number: composerQuote?.floor_number || null,
      parent_username: composerQuote
        ? formatSpeakerName(composerQuote.display_username, composerQuote.display_en_name, lang, composerQuote.is_anonymous)
        : '',
      parent_content: composerQuote?.content || '',
    };
    setReplies((prev) => [...prev, nextReply]);
    setComposerText('');
    setComposerQuote(null);
  };

  const handleOpImagesUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    try {
      if (creator && !isSandbox) {
        const fd = new FormData();
        files.forEach((f) => fd.append('images', f));
        const res = await api.post('/upload-image', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        setPost((p) => ({ ...p, images: [...(p.images || []), ...res.data.images] }));
      } else {
        const urls = await Promise.all(files.map((f) => compressImageFileToDataUrl(f, 960, 0.82)));
        setPost((p) => ({ ...p, images: [...(p.images || []), ...urls] }));
      }
    } catch {
      alert('Upload failed');
    }
  };

  const selectedMainBoard = getMainCategory(post.category);
  const subBoardKeys = CATEGORIES[selectedMainBoard]?.subcategories || [];

  const previewWidthClass =
    previewWidth === 'mobile'
      ? 'w-full max-w-[390px]'
      : previewWidth === 'wide'
      ? 'w-full max-w-[430px]'
      : 'w-full max-w-[760px]';

  if (loading) {
    return <div className="py-20 text-center text-sm theme-accent">Loading studio...</div>;
  }

  return (
    <div className="flex flex-col min-h-[calc(100vh-56px)]">
      {/* Studio Top Bar */}
      <header className="theme-nav border-b px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <Link to="/" className="flex items-center gap-1 text-sm theme-text-secondary hover:text-[var(--accent-gold)] shrink-0">
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{t('backHome')}</span>
          </Link>

          {/* Desktop view mode toggle */}
          <div className="hidden lg:inline-flex items-center h-8 rounded-lg p-0.5 theme-segmented">
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`h-full flex items-center gap-1.5 px-2.5 rounded-md text-xs font-medium whitespace-nowrap ${
                viewMode === 'split' ? 'theme-btn-primary' : 'theme-text-secondary'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5 shrink-0" />
              {t('modeSplit')}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('read')}
              className={`h-full flex items-center gap-1.5 px-2.5 rounded-md text-xs font-medium whitespace-nowrap ${
                viewMode === 'read' ? 'theme-btn-primary' : 'theme-text-secondary'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              {t('modeRead')}
            </button>
          </div>

          {/* Mobile 3-tab toggle */}
          <div className="lg:hidden inline-flex items-center h-8 rounded-lg p-0.5 theme-segmented">
            {[
              { id: 'script', label: t('tabScript') },
              { id: 'preview', label: t('tabPreview') },
              { id: 'export', label: t('tabExport') },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.id === 'export') setShowExportModal(true);
                  else setMobileTab(tab.id);
                }}
                className={`h-full px-2.5 rounded-md text-xs font-semibold inline-flex items-center whitespace-nowrap ${
                  mobileTab === tab.id ? 'theme-btn-primary' : 'theme-text-secondary'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {creator?.username === 'Banana Skywalker' && creator?.is_admin && !isSandbox && (
            <button
              type="button"
              onClick={() => setPost((p) => ({ ...p, is_showcase: !p.is_showcase }))}
              className={`hidden md:flex items-center gap-1 h-8 px-2.5 rounded-md text-xs font-medium whitespace-nowrap border transition-colors ${
                post.is_showcase
                  ? 'bg-[var(--bg-teal-soft)] theme-teal border-[var(--accent-teal)]'
                  : 'theme-border theme-text-secondary'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{t('showcaseToggle')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => exportStoryAsJson(post, replies)}
            className="hidden sm:flex items-center justify-center h-8 w-8 rounded-md text-xs font-medium theme-btn-ghost"
            data-tooltip={t('exportJson')}
            data-tooltip-pos="bottom"
            aria-label={t('exportJson')}
          >
            <FileJson className="w-3.5 h-3.5" />
          </button>

          {post.id && (
            <button
              type="button"
              onClick={handleDeleteThread}
              className="hidden sm:flex items-center justify-center h-8 w-8 rounded-md theme-btn-ghost hover:text-[var(--accent-danger)]"
              data-tooltip={t('deleteThread')}
              data-tooltip-pos="bottom"
              aria-label={t('deleteThread')}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-1.5 h-8 px-3 rounded-md text-xs font-semibold whitespace-nowrap theme-btn-ghost disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5 shrink-0" />
            <span>{saveLabel || t('save')}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowExportModal(true)}
            className="flex items-center gap-1.5 h-8 px-3 rounded-md text-xs font-semibold whitespace-nowrap theme-btn-primary"
          >
            <ImageDown className="w-3.5 h-3.5 shrink-0" />
            <span>{t('exportPng')}</span>
          </button>
        </div>
      </header>

      {/* Subtle Sandbox banner */}
      {isSandbox && (
        <div className="px-4 py-1.5 border-b theme-divider bg-[var(--bg-accent-soft)] flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="theme-accent-strong font-medium">{t('sandboxBanner')}</span>
          <div className="flex items-center gap-3">
            {sourceShowcaseId && (
              <button type="button" onClick={handleResetSandbox} className="inline-flex items-center gap-1 theme-text-secondary hover:text-[var(--text-primary)]">
                <RotateCcw className="w-3 h-3" />
                {t('sandboxReset')}
              </button>
            )}
            {!creator && (
              <Link to="/login" className="font-semibold theme-accent hover:underline">
                {t('signInToSync')}
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Main Split Body */}
      {viewMode === 'read' ? (
        <div className="flex-1 overflow-y-auto py-8 px-4 flex justify-center">
          <div className="w-full max-w-3xl">
            <ForumThreadRenderer
              post={post}
              replies={replies}
              lang={lang}
              themeOverride={theme}
              interactive
              onQuoteReply={(r) => {
                setViewMode('split');
                setComposerQuote(r);
              }}
            />
          </div>
        </div>
      ) : (
        <div className="flex-1 grid lg:grid-cols-2 min-h-0">
          {/* LEFT PANE: Script Editor */}
          <section
            className={`border-r theme-divider p-4 sm:p-5 space-y-5 overflow-y-auto lg:max-h-[calc(100vh-112px)] ${
              mobileTab === 'script' ? 'block' : 'hidden lg:block'
            }`}
          >
            {/* Opening Post Card */}
            <div className="theme-card rounded-xl border p-4 space-y-3.5">
              {/* 2-level board pill selector */}
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {MAIN_BOARD_KEYS.map((mk) => (
                    <button
                      key={mk}
                      type="button"
                      onClick={() => {
                        const firstSub = CATEGORIES[mk].subcategories[0];
                        setPost((p) => ({ ...p, category: firstSub }));
                      }}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                        selectedMainBoard === mk ? 'theme-btn-primary' : 'theme-btn-ghost'
                      }`}
                    >
                      {getCategoryLabel(mk, lang)}
                    </button>
                  ))}
                  <div className="ml-auto inline-flex rounded-md border theme-border overflow-hidden text-[11px]">
                    {['zh', 'en'].map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => setPost((p) => ({ ...p, lang: code }))}
                        className={`px-2 py-1 font-semibold ${
                          (post.lang || 'zh') === code ? 'bg-[var(--bg-accent-soft)] theme-accent-strong' : 'theme-text-muted'
                        }`}
                      >
                        {code === 'zh' ? '中' : 'EN'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {subBoardKeys.map((sk) => (
                    <button
                      key={sk}
                      type="button"
                      onClick={() => setPost((p) => ({ ...p, category: sk }))}
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium border transition-colors ${
                        post.category === sk
                          ? 'bg-[var(--bg-accent-soft)] theme-accent-strong border-[var(--border-strong)]'
                          : 'theme-border theme-text-secondary hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {getCategoryLabel(sk, lang)}
                    </button>
                  ))}
                </div>
              </div>

              <div data-tooltip={t('titlePlaceholder')}>
                <input
                  type="text"
                  value={post.title}
                  onChange={(e) => setPost((p) => ({ ...p, title: e.target.value }))}
                  placeholder={t('titlePlaceholder')}
                  className="w-full px-3 py-2 rounded-lg text-base font-semibold theme-input"
                />
              </div>

              {/* Speaker & Meta chip row */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="w-48">
                  <SpeakerSelect
                    value={post.is_anonymous ? '' : post.user_id}
                    customName={post.is_anonymous ? '' : post.display_username}
                    disabled={post.is_anonymous}
                    options={characters}
                    onChange={(char) =>
                      setPost((p) => ({
                        ...p,
                        is_anonymous: false,
                        user_id: char.id,
                        display_username: char.name || char.username,
                        display_en_name: char.en_name || '',
                        display_avatar: char.avatar || '',
                        display_rank: char.rank || '',
                        region: p.region || char.region || '',
                      }))
                    }
                    onCreateInline={(name) =>
                      handleCreateInlineCharacter(name, (c) =>
                        setPost((p) => ({
                          ...p,
                          is_anonymous: false,
                          user_id: c.id,
                          display_username: c.name,
                          display_en_name: '',
                          display_avatar: c.avatar || '',
                          display_rank: c.rank || '',
                        }))
                      )
                    }
                  />
                </div>

                <AnonToggleButton
                  checked={Boolean(post.is_anonymous)}
                  onClick={() => {
                    setPost((p) => ({ ...p, is_anonymous: !p.is_anonymous }));
                    if (showStudioTip) dismissStudioTip();
                  }}
                  label={t('anonToggle')}
                  tooltip={t('anonTooltip')}
                />

                <button
                  type="button"
                  onClick={() => {
                    setShowOpMeta((v) => !v);
                    if (showStudioTip) dismissStudioTip();
                  }}
                  data-tooltip={t('detailsTooltip')}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    showOpMeta ? 'bg-[var(--bg-accent-soft)] theme-accent-strong border-[var(--border-strong)] font-semibold' : 'theme-border theme-text-secondary hover:text-[var(--text-primary)]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>{t('detailsToggle')}</span>
                  <ChevronDown className={`w-3.5 h-3.5 opacity-75 transition-transform ${showOpMeta ? 'rotate-180' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={() => opImageRef.current?.click()}
                  data-tooltip={t('uploadImages')}
                  aria-label={t('uploadImages')}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border theme-border theme-text-secondary hover:text-[var(--text-primary)]"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                </button>
                <input ref={opImageRef} type="file" multiple accept="image/*" className="hidden" onChange={handleOpImagesUpload} />
              </div>

              {showStudioTip && (
                <div className="relative mt-1 rounded-lg border border-[#C9AA71] bg-[var(--bg-quote)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                  <span
                    className="absolute -top-[6px] left-56 w-2.5 h-2.5 rotate-45 border-l border-t border-[#C9AA71]"
                    style={{ backgroundColor: 'var(--bg-card-solid)' }}
                    aria-hidden="true"
                  />
                  <div className="flex items-start gap-2 flex-1 min-w-[200px] theme-text-secondary leading-relaxed">
                    <span className="w-5 h-5 rounded flex items-center justify-center bg-[var(--bg-accent-soft)] theme-accent shrink-0 mt-0.5">
                      <Sparkles className="w-3 h-3" />
                    </span>
                    <span>{t('studioTipText')}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setShowOpMeta(true);
                        dismissStudioTip();
                      }}
                      className="px-2.5 py-1 rounded-md text-[11px] font-medium theme-btn-ghost"
                    >
                      {t('studioTipExpand')}
                    </button>
                    <button
                      type="button"
                      onClick={dismissStudioTip}
                      className="px-2.5 py-1 rounded-md text-[11px] font-semibold theme-btn-primary"
                    >
                      {t('studioTipDismiss')}
                    </button>
                  </div>
                </div>
              )}

              {showOpMeta && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3 rounded-lg border theme-divider bg-[var(--bg-quote)]">
                  <MetaField label={isEn ? 'Time' : '时间'} tooltip={t('timeLabel')}>
                    <input
                      type="text"
                      value={post.custom_time || ''}
                      onChange={(e) => setPost((p) => ({ ...p, custom_time: e.target.value }))}
                      placeholder="YY-MM-DD HH:mm"
                      className="flex-1 min-w-0 px-2 py-1.5 text-xs bg-transparent theme-text-primary outline-none"
                    />
                  </MetaField>
                  <MetaField label={isEn ? 'Region' : '地区'} tooltip={t('regionLabel')}>
                    <select
                      value={post.region || ''}
                      onChange={(e) => setPost((p) => ({ ...p, region: e.target.value }))}
                      className="flex-1 min-w-0 px-2 py-1.5 text-xs bg-[var(--bg-input)] theme-text-primary outline-none"
                    >
                      <option value="">{isEn ? 'None' : '无'}</option>
                      {REGIONS.map((r) => (
                        <option key={r.cn} value={isEn ? r.en : r.cn}>
                          {isEn ? r.en : r.cn}
                        </option>
                      ))}
                    </select>
                  </MetaField>
                  <MetaField label={isEn ? 'Rank' : '段位'} tooltip={t('rankLabel')}>
                    <input
                      type="text"
                      value={post.user_rank || ''}
                      onChange={(e) => setPost((p) => ({ ...p, user_rank: e.target.value }))}
                      placeholder={t('rankLabel')}
                      className="flex-1 min-w-0 px-2 py-1.5 text-xs bg-transparent theme-text-primary outline-none"
                    />
                  </MetaField>
                  <MetaField label={isEn ? 'Title' : '头衔'} tooltip={t('titleLabel')}>
                    <input
                      type="text"
                      value={post.user_title || ''}
                      onChange={(e) => setPost((p) => ({ ...p, user_title: e.target.value }))}
                      placeholder={t('titleLabel')}
                      className="flex-1 min-w-0 px-2 py-1.5 text-xs bg-transparent theme-text-primary outline-none"
                    />
                  </MetaField>
                  <MetaField label={isEn ? 'Role' : '身份'} tooltip={t('identityLabel')}>
                    <input
                      type="text"
                      value={post.user_identity || ''}
                      onChange={(e) => setPost((p) => ({ ...p, user_identity: e.target.value }))}
                      placeholder={t('identityLabel')}
                      className="flex-1 min-w-0 px-2 py-1.5 text-xs bg-transparent theme-text-primary outline-none"
                    />
                  </MetaField>
                  <MetaField label={isEn ? 'Views' : '浏览'} tooltip={t('views')}>
                    <input
                      type="number"
                      min="0"
                      value={post.views ?? 0}
                      onChange={(e) => setPost((p) => ({ ...p, views: parseInt(e.target.value, 10) || 0 }))}
                      className="flex-1 min-w-0 px-2 py-1.5 text-xs bg-transparent theme-text-primary outline-none"
                    />
                  </MetaField>
                  <MetaField label={isEn ? 'Saves' : '收藏'} tooltip={t('bookmarks')}>
                    <input
                      type="number"
                      min="0"
                      value={post.likes ?? 0}
                      onChange={(e) => setPost((p) => ({ ...p, likes: parseInt(e.target.value, 10) || 0 }))}
                      className="flex-1 min-w-0 px-2 py-1.5 text-xs bg-transparent theme-text-primary outline-none"
                    />
                  </MetaField>
                  <MetaField label={isEn ? 'Replies' : '评论'} tooltip={t('virtualRepliesLabel')}>
                    <input
                      type="number"
                      min="0"
                      value={post.custom_replies_count ?? ''}
                      onChange={(e) =>
                        setPost((p) => ({
                          ...p,
                          custom_replies_count: e.target.value === '' ? null : parseInt(e.target.value, 10) || 0,
                        }))
                      }
                      placeholder={isEn ? 'Auto' : '自动'}
                      className="flex-1 min-w-0 px-2 py-1.5 text-xs bg-transparent theme-text-primary outline-none"
                    />
                  </MetaField>
                  <label className="flex items-center gap-1.5 px-2 text-xs theme-text-secondary cursor-pointer" data-tooltip={t('pinnedLabel')}>
                    <input
                      type="checkbox"
                      checked={Boolean(post.is_pinned)}
                      onChange={(e) => setPost((p) => ({ ...p, is_pinned: e.target.checked }))}
                    />
                    {t('pinnedLabel')}
                  </label>
                </div>
              )}

              <RichEditor
                value={post.content || ''}
                onChange={(html) => setPost((p) => ({ ...p, content: html }))}
                placeholder={t('contentPlaceholder')}
                minHeight={110}
                canUploadCloud={Boolean(creator && !isSandbox)}
              />

              {Array.isArray(post.images) && post.images.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {post.images.map((img, i) => (
                    <div key={i} className="relative group">
                      <img
                        src={img.startsWith('data:') || img.startsWith('http') ? img : getUploadUrl(img)}
                        alt=""
                        className="w-16 h-16 object-cover rounded-lg border theme-border"
                      />
                      <button
                        type="button"
                        onClick={() => setPost((p) => ({ ...p, images: p.images.filter((_, idx) => idx !== i) }))}
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-black/80 text-white flex items-center justify-center"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Sortable Floors List */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider theme-text-muted px-1">
                <span>{t('floors')} ({replies.length})</span>
              </div>

              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                <SortableContext items={replies.map((r) => r.id)} strategy={verticalListSortingStrategy}>
                  <div className="space-y-2.5">
                    {replies.map((reply, idx) => (
                      <SortableScriptFloor
                        key={reply.id}
                        reply={reply}
                        index={idx}
                        isActive={activeReplyId === reply.id}
                        onActivate={setActiveReplyId}
                        onChange={handleReplyChange}
                        onDelete={handleReplyDelete}
                        onQuote={(r) => setComposerQuote(r)}
                        characters={characters}
                        onCreateInlineCharacter={handleCreateInlineCharacter}
                        canUploadCloud={Boolean(creator && !isSandbox)}
                        lang={lang}
                        t={t}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            </div>

            {/* Persistent Bottom Quick-Composer */}
            <div className="theme-card rounded-xl border p-3.5 space-y-2.5 sticky bottom-2">
              {activeCast.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {activeCast.map((ch) => {
                    const active = !composerAnon && String(composerSpeakerId) === String(ch.id);
                    const chLabel = formatSpeakerName(ch.name, ch.en_name, lang);
                    const chAvatar = getAvatarUrl(ch.avatar, ch.name);
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => {
                          setComposerAnon(false);
                          setComposerSpeakerId(ch.id);
                          setComposerSpeakerName(ch.name);
                          setComposerSpeakerEnName(ch.en_name || '');
                          setComposerSpeakerAvatar(ch.avatar || '');
                        }}
                        className={`inline-flex items-center gap-1.5 pl-1 pr-2.5 py-0.5 rounded-full text-xs shrink-0 border transition-colors ${
                          active
                            ? 'bg-[var(--bg-accent-soft)] theme-accent-strong border-[var(--border-strong)]'
                            : 'theme-btn-ghost'
                        }`}
                      >
                        {chAvatar ? (
                          <div className="relative w-4 h-4 shrink-0">
                            <img
                              src={chAvatar}
                              alt={chLabel}
                              className="w-4 h-4 rounded-full object-cover"
                              onError={createAvatarErrorHandler(ch.name, chAvatar)}
                            />
                            <div className="hidden absolute inset-0 rounded-full theme-card items-center justify-center text-[8px] font-bold theme-accent leading-none">
                              {(chLabel || '?')[0].toUpperCase()}
                            </div>
                          </div>
                        ) : (
                          <div className="w-4 h-4 shrink-0 rounded-full theme-card flex items-center justify-center text-[8px] font-bold theme-accent leading-none">
                            {(chLabel || '?')[0].toUpperCase()}
                          </div>
                        )}
                        <span>{chLabel}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {composerQuote && (
                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border-l-2 border-[var(--accent-gold)] bg-[var(--bg-quote)] text-xs">
                  <CornerDownRight className="w-3.5 h-3.5 theme-accent shrink-0" />
                  <span className="truncate theme-text-secondary">
                    {t('replyingTo')} #{composerQuote.floor_number}{' '}
                    {formatSpeakerName(composerQuote.display_username, composerQuote.display_en_name, lang, composerQuote.is_anonymous)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setComposerQuote(null)}
                    className="ml-auto theme-text-muted hover:text-[var(--accent-danger)]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex-1 min-w-[160px]">
                  <SpeakerSelect
                    value={composerAnon ? '' : composerSpeakerId}
                    customName={composerAnon ? '' : composerSpeakerName}
                    disabled={composerAnon}
                    options={characters}
                    onChange={(char) => {
                      setComposerAnon(false);
                      setComposerSpeakerId(char.id);
                      setComposerSpeakerName(char.name || char.username);
                      setComposerSpeakerEnName(char.en_name || '');
                      setComposerSpeakerAvatar(char.avatar || '');
                    }}
                    onCreateInline={(name) =>
                      handleCreateInlineCharacter(name, (c) => {
                        setComposerAnon(false);
                        setComposerSpeakerId(c.id);
                        setComposerSpeakerName(c.name);
                        setComposerSpeakerEnName('');
                        setComposerSpeakerAvatar(c.avatar || '');
                      })
                    }
                  />
                </div>
                <AnonToggleButton
                  checked={composerAnon}
                  onClick={() => setComposerAnon((v) => !v)}
                  label={t('anonToggle')}
                  tooltip={t('anonTooltip')}
                />
                <button
                  type="button"
                  onClick={() => setComposerShowMeta((v) => !v)}
                  className={`p-1.5 rounded-lg border ${
                    composerShowMeta ? 'bg-[var(--bg-accent-soft)] theme-accent border-[var(--border-strong)]' : 'theme-border theme-text-secondary'
                  }`}
                  data-tooltip={t('detailsTooltip')}
                  aria-label={t('postMeta')}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </button>
              </div>

              {composerShowMeta && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <MetaField label={isEn ? 'Time' : '时间'} tooltip={t('timeLabel')}>
                    <input
                      type="text"
                      value={composerMeta.custom_time}
                      onChange={(e) => setComposerMeta({ ...composerMeta, custom_time: e.target.value })}
                      placeholder="YY-MM-DD HH:mm"
                      className="flex-1 min-w-0 px-2 py-1 text-xs bg-transparent theme-text-primary outline-none"
                    />
                  </MetaField>
                  <MetaField label={isEn ? 'Region' : '地区'} tooltip={t('regionLabel')}>
                    <select
                      value={composerMeta.region}
                      onChange={(e) => setComposerMeta({ ...composerMeta, region: e.target.value })}
                      className="flex-1 min-w-0 px-2 py-1 text-xs bg-[var(--bg-input)] theme-text-primary outline-none"
                    >
                      <option value="">{isEn ? 'None' : '无'}</option>
                      {REGIONS.map((r) => (
                        <option key={r.cn} value={isEn ? r.en : r.cn}>
                          {isEn ? r.en : r.cn}
                        </option>
                      ))}
                    </select>
                  </MetaField>
                  <MetaField label={isEn ? 'Rank' : '段位'} tooltip={t('rankLabel')}>
                    <input
                      type="text"
                      value={composerMeta.user_rank}
                      onChange={(e) => setComposerMeta({ ...composerMeta, user_rank: e.target.value })}
                      placeholder={t('rankLabel')}
                      className="flex-1 min-w-0 px-2 py-1 text-xs bg-transparent theme-text-primary outline-none"
                    />
                  </MetaField>
                  <MetaField label={isEn ? 'Title' : '头衔'} tooltip={t('titleLabel')}>
                    <input
                      type="text"
                      value={composerMeta.user_title}
                      onChange={(e) => setComposerMeta({ ...composerMeta, user_title: e.target.value })}
                      placeholder={t('titleLabel')}
                      className="flex-1 min-w-0 px-2 py-1 text-xs bg-transparent theme-text-primary outline-none"
                    />
                  </MetaField>
                  <MetaField label={isEn ? 'Role' : '身份'} tooltip={t('identityLabel')}>
                    <input
                      type="text"
                      value={composerMeta.user_identity}
                      onChange={(e) => setComposerMeta({ ...composerMeta, user_identity: e.target.value })}
                      placeholder={t('identityLabel')}
                      className="flex-1 min-w-0 px-2 py-1 text-xs bg-transparent theme-text-primary outline-none"
                    />
                  </MetaField>
                </div>
              )}

              <RichEditor
                value={composerText}
                onChange={setComposerText}
                placeholder={t('replyPlaceholder')}
                minHeight={64}
                compact
                canUploadCloud={Boolean(creator && !isSandbox)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                    e.preventDefault();
                    handleAddFloor();
                  }
                }}
              />

              <div className="flex items-center justify-between">
                <span className="text-[11px] theme-text-muted">Ctrl/Cmd + Enter</span>
                <button
                  type="button"
                  onClick={handleAddFloor}
                  disabled={isRichTextEmpty(composerText)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold theme-btn-primary disabled:opacity-45"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{t('addFloor')}</span>
                </button>
              </div>
            </div>
          </section>

          {/* RIGHT PANE: Live Layout Preview */}
          <section
            className={`flex flex-col lg:max-h-[calc(100vh-112px)] overflow-y-auto ${
              mobileTab === 'preview' ? 'block' : 'hidden lg:flex'
            }`}
          >
            {/* Preview toolbar */}
            <div className="sticky top-0 z-10 px-4 py-2 border-b theme-divider theme-nav flex items-center justify-between gap-2">
              <div className="inline-flex rounded-lg p-0.5 theme-segmented">
                {[
                  { id: 'mobile', label: '390', icon: Smartphone },
                  { id: 'wide', label: '430', icon: Smartphone },
                  { id: 'desktop', label: isEn ? 'Web' : '桌面', icon: Monitor },
                ].map(({ id: wId, label, icon: Icon }) => (
                  <button
                    key={wId}
                    type="button"
                    onClick={() => setPreviewWidth(wId)}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium ${
                      previewWidth === wId ? 'theme-btn-primary' : 'theme-text-secondary'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              <div className="inline-flex rounded-lg p-0.5 theme-segmented">
                <button
                  type="button"
                  onClick={() => setPreviewTheme('dark')}
                  className={`p-1.5 rounded-md ${previewTheme === 'dark' ? 'theme-btn-primary' : 'theme-text-secondary'}`}
                  title={t('themeDark')}
                >
                  <Moon className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTheme('light-white')}
                  className={`p-1.5 rounded-md ${previewTheme === 'light-white' ? 'theme-btn-primary' : 'theme-text-secondary'}`}
                  title={t('themeLight')}
                >
                  <Sun className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Canvas frame */}
            <div className="flex-1 p-4 sm:p-6 flex justify-center items-start bg-[repeating-radial-gradient(circle_at_0_0,transparent_0,transparent_18px,var(--border-divider)_19px)]">
              <ForumThreadRenderer
                post={post}
                replies={replies}
                lang={lang}
                themeOverride={previewTheme}
                widthClass={previewWidthClass}
                interactive
                onQuoteReply={(r) => setComposerQuote(r)}
              />
            </div>
          </section>
        </div>
      )}

      {/* Export Workbench Modal */}
      <ExportModal
        open={showExportModal}
        onClose={() => setShowExportModal(false)}
        post={post}
        replies={replies}
        lang={lang}
        initialTheme={previewTheme}
      />
    </div>
  );
};

export default ThreadStudio;
