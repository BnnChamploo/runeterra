import { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { MapPin, MessageSquare, Eye, Bookmark, Sparkles, Pin, Plus, FileJson, ImageDown } from 'lucide-react';
import api from '../utils/api';
import { formatRuneterraTime } from '../utils/runeterraTime';
import { getAvatarUrl, createAvatarErrorHandler } from '../utils/avatar';
import { useLanguage } from '../contexts/LanguageContext';
import { useTheme } from '../contexts/ThemeContext';
import FeedExportModal from '../components/FeedExportModal';
import {
  getCategoryLabel,
  getCategoryBadgeStyle,
  getRegionLabel,
  formatSpeakerName,
} from '../utils/constants';
import {
  FALLBACK_SHOWCASE_POSTS,
  getSandboxPostsList,
  parseImportedStoryJson,
  saveSandboxPost,
} from '../utils/studioStore';

const formatCompactStat = (value, lang) => {
  const num = Number(value) || 0;
  if (num < 100000) return String(num);
  if (lang === 'en') {
    if (num >= 1000000) {
      return `${(num / 1000000).toFixed(num % 1000000 === 0 ? 0 : 1)}M`;
    }
    return `${(num / 1000).toFixed(num % 1000 === 0 ? 0 : 1)}K`;
  }
  const wan = num / 10000;
  return `${wan >= 100 ? Math.round(wan) : wan.toFixed(1).replace(/\.0$/, '')}万`;
};

const Home = ({ creator }) => {
  const { lang, t } = useLanguage();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const category = searchParams.get('category') || '';

  const [scope, setScope] = useState(() => (creator ? 'workspace' : 'showcase'));
  const [langFilter, setLangFilter] = useState('all');
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sandboxDrafts, setSandboxDrafts] = useState([]);
  const [showFeedExport, setShowFeedExport] = useState(false);

  useEffect(() => {
    setScope(creator ? 'workspace' : 'showcase');
  }, [creator]);

  useEffect(() => {
    setSandboxDrafts(getSandboxPostsList());
  }, [scope, category]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        if (scope === 'local') {
          if (active) setPosts(getSandboxPostsList());
          return;
        }
        const params = { scope };
        if (category) params.category = category;
        const res = await api.get('/posts', { params });
        if (active) setPosts(Array.isArray(res.data) ? res.data : []);
      } catch {
        if (active) {
          if (scope === 'showcase') {
            setPosts(FALLBACK_SHOWCASE_POSTS);
          } else {
            setPosts([]);
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [scope, category, creator]);

  const displayedPosts = useMemo(() => {
    let list = [...posts];
    if (category && scope === 'local') {
      list = list.filter((p) => {
        if (category === 'gossip') return p.category?.startsWith('gossip');
        if (category === 'gossip_melon') return p.category === 'gossip_melon' || p.category === 'gossip_bomb';
        return p.category === category || p.category?.startsWith(`${category}_`);
      });
    }
    if (scope === 'showcase' && langFilter !== 'all') {
      list = list.filter((p) => (p.lang || 'zh') === langFilter);
    }
    if (scope === 'showcase' && langFilter === 'all' && lang === 'en') {
      // Prioritize English showcase threads first for English-locale visitors
      list.sort((a, b) => {
        const aEn = a.lang === 'en' ? 1 : 0;
        const bEn = b.lang === 'en' ? 1 : 0;
        if (aEn !== bEn) return bEn - aEn;
        return (b.is_pinned ? 1 : 0) - (a.is_pinned ? 1 : 0);
      });
    }
    return list;
  }, [posts, category, scope, langFilter, lang]);

  const stripHtml = (html) => {
    if (!html) return '';
    return String(html).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  };

  const handleImportJson = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const { post, replies } = await parseImportedStoryJson(file);
      if (creator) {
        const res = await api.post('/posts', { ...post, replies });
        navigate(`/post/${res.data.id}`);
      } else {
        const saved = saveSandboxPost({ ...post, id: `local_${Date.now()}` }, replies);
        navigate(`/post/${saved.id}`);
      }
    } catch (err) {
      alert(err.message || 'Import failed');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-5 py-6 sm:py-8 space-y-5">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold font-display theme-accent">
            {category
              ? getCategoryLabel(category, lang)
              : scope === 'showcase'
              ? t('showcase')
              : scope === 'local'
              ? creator ? t('unsyncedDrafts') : t('myStories')
              : t('myStories')}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center h-8 rounded-lg p-0.5 theme-segmented">
            {creator && (
              <button
                type="button"
                onClick={() => setScope('workspace')}
                className={`h-full px-3 rounded-md text-xs font-semibold inline-flex items-center whitespace-nowrap transition-colors ${
                  scope === 'workspace' ? 'theme-btn-primary' : 'theme-text-secondary hover:text-[var(--text-primary)]'
                }`}
              >
                {t('myStories')}
              </button>
            )}
            <button
              type="button"
              onClick={() => setScope('showcase')}
              className={`h-full px-3 rounded-md text-xs font-semibold inline-flex items-center whitespace-nowrap transition-colors ${
                scope === 'showcase' ? 'theme-btn-primary' : 'theme-text-secondary hover:text-[var(--text-primary)]'
              }`}
            >
              {t('showcase')}
            </button>
            {(sandboxDrafts.length > 0 || !creator) && (
              <button
                type="button"
                onClick={() => setScope('local')}
                className={`h-full px-3 rounded-md text-xs font-semibold inline-flex items-center whitespace-nowrap transition-colors ${
                  scope === 'local' ? 'theme-btn-primary' : 'theme-text-secondary hover:text-[var(--text-primary)]'
                }`}
              >
                {creator ? t('unsyncedDrafts') : t('myStories')}
                {sandboxDrafts.length > 0 ? ` (${sandboxDrafts.length})` : ''}
              </button>
            )}
          </div>

          <label className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium whitespace-nowrap theme-btn-ghost cursor-pointer">
            <FileJson className="w-3.5 h-3.5 shrink-0" />
            <span>{t('importJson')}</span>
            <input type="file" accept="application/json,.json" className="hidden" onChange={handleImportJson} />
          </label>

          <button
            type="button"
            disabled={displayedPosts.length === 0}
            onClick={() => setShowFeedExport(true)}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap theme-btn-primary disabled:opacity-45"
          >
            <ImageDown className="w-3.5 h-3.5 shrink-0" />
            <span>{t('exportFeed')}</span>
          </button>
        </div>
      </div>

      {/* Language filter for Showcase */}
      {scope === 'showcase' && (
        <div className="flex items-center gap-1.5">
          {[
            { id: 'all', label: t('allLangs') },
            { id: 'en', label: 'English' },
            { id: 'zh', label: '中文' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setLangFilter(opt.id)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                langFilter === opt.id
                  ? 'bg-[var(--bg-accent-soft)] theme-accent-strong border border-[var(--border-strong)]'
                  : 'theme-text-secondary border theme-border hover:text-[var(--text-primary)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      {/* Feed */}
      {loading ? (
        <div className="py-16 text-center text-sm theme-accent">Loading...</div>
      ) : displayedPosts.length === 0 ? (
        <div className="theme-card rounded-2xl border py-16 text-center space-y-4">
          <p className="text-sm theme-text-secondary">{t('emptyFeed')}</p>
          <Link
            to="/studio/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold theme-btn-primary"
          >
            <Plus className="w-4 h-4" />
            <span>{t('startFirst')}</span>
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {displayedPosts.map((post) => {
            const speakerName = formatSpeakerName(
              post.display_username || post.username,
              post.display_en_name,
              lang,
              post.is_anonymous
            );
            const avatarUrl = getAvatarUrl(post.is_anonymous ? '' : post.display_avatar || post.avatar, speakerName);
            const regionLabel = getRegionLabel(post.region, lang);

            return (
              <Link
                key={post.id}
                to={`/post/${post.id}`}
                className="block rounded-xl border p-3.5 sm:p-5 theme-card-interactive"
              >
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  {post.is_pinned && (
                    <span className="badge-pill badge-pin gap-1">
                      <Pin className="w-3 h-3" />
                      {t('pinnedBadge')}
                    </span>
                  )}
                  <span
                    className="badge-pill"
                    style={getCategoryBadgeStyle(post.category)}
                  >
                    {getCategoryLabel(post.category, lang)}
                  </span>
                  {post.is_showcase && (
                    <span className="badge-pill badge-showcase gap-1">
                      <Sparkles className="w-3 h-3" />
                      {t('showcaseBadge')}
                    </span>
                  )}
                  {post.is_sandbox && (
                    <span className="badge-pill border theme-border theme-text-secondary">
                      {t('sandboxBadge')}
                    </span>
                  )}
                </div>

                <h2 className="text-base sm:text-lg font-semibold theme-text-primary leading-snug mb-1.5">
                  {post.title}
                </h2>
                <p className="text-sm theme-text-secondary line-clamp-2 mb-3.5">
                  {stripHtml(post.content)}
                </p>

                <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs theme-text-muted whitespace-nowrap">
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0 overflow-hidden">
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      {avatarUrl ? (
                        <div className="relative w-5 h-5 shrink-0">
                          <img
                            src={avatarUrl}
                            alt={speakerName}
                            className="w-5 h-5 rounded-full object-cover border border-[#C9AA71]"
                            onError={createAvatarErrorHandler(speakerName, avatarUrl)}
                          />
                          <div className="hidden absolute inset-0 rounded-full theme-elevated items-center justify-center text-[9px] font-bold theme-accent leading-none">
                            {(speakerName || '?')[0].toUpperCase()}
                          </div>
                        </div>
                      ) : (
                        <div className="w-5 h-5 shrink-0 rounded-full border border-[#C9AA71] theme-elevated flex items-center justify-center text-[9px] font-bold theme-accent leading-none">
                          {(speakerName || '?')[0].toUpperCase()}
                        </div>
                      )}
                      <span className="font-medium theme-accent truncate">{speakerName}</span>
                    </span>
                    {!post.is_anonymous && post.display_title && (
                      <span className="hidden sm:inline-flex badge-pill badge-title shrink-0">
                        {post.display_title}
                      </span>
                    )}
                    <span className="whitespace-nowrap shrink-0">{formatRuneterraTime(post.created_at, post.custom_time, lang)}</span>
                    {regionLabel && (
                      <span className="hidden md:inline-flex items-center gap-1 whitespace-nowrap leading-none shrink-0">
                        <MapPin className="w-3 h-3 shrink-0 -translate-y-[0.5px]" strokeWidth={1.9} />
                        <span>{regionLabel}</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
                    <span className="inline-flex items-center gap-0.5 sm:gap-1 whitespace-nowrap">
                      <Eye className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                      {formatCompactStat(post.views, lang)}
                    </span>
                    <span className="inline-flex items-center gap-0.5 sm:gap-1 whitespace-nowrap">
                      <MessageSquare className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                      {formatCompactStat(post.replies_count ?? (post.replies?.length || 0), lang)}
                    </span>
                    <span className="inline-flex items-center gap-0.5 sm:gap-1 whitespace-nowrap">
                      <Bookmark className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                      {formatCompactStat(post.likes, lang)}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <FeedExportModal
        open={showFeedExport}
        onClose={() => setShowFeedExport(false)}
        posts={displayedPosts}
        boardLabel={category ? getCategoryLabel(category, lang) : ''}
        lang={lang}
        initialTheme={theme}
      />
    </div>
  );
};

export default Home;
