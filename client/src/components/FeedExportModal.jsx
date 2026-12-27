import { useState, useEffect, useMemo, useRef } from 'react';
import { domToBlob } from 'modern-screenshot';
import { X, Download, Copy, Check, Loader2, MapPin, Eye, MessageSquare, Bookmark, Pin } from 'lucide-react';
import { formatRuneterraTime } from '../utils/runeterraTime';
import { getAvatarUrl, createAvatarErrorHandler } from '../utils/avatar';
import {
  getCategoryLabel,
  getCategoryBadgeStyle,
  getRegionLabel,
  formatSpeakerName,
} from '../utils/constants';

async function waitForImages(container) {
  const imgs = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    imgs.map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise((resolve) => {
        const done = () => resolve();
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
        setTimeout(done, 4000);
      });
    })
  );
}

const stripHtml = (html) => {
  if (!html) return '';
  return String(html).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
};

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

const FeedExportModal = ({ open, onClose, posts = [], boardLabel = '', lang = 'zh', initialTheme = 'dark' }) => {
  const isEn = lang === 'en';
  const [width, setWidth] = useState(768);
  const isCompactWidth = width < 560;
  const [exportTheme, setExportTheme] = useState(initialTheme);
  const [scale, setScale] = useState(2);
  const [showWatermark, setShowWatermark] = useState(true);
  const [selectedIds, setSelectedIds] = useState(() => new Set(posts.map((p) => String(p.id))));
  const [exporting, setExporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState('');
  const stageRef = useRef(null);

  useEffect(() => {
    if (open) {
      setSelectedIds(new Set(posts.map((p) => String(p.id))));
      setExportTheme(initialTheme);
      setStatus('');
    }
  }, [open, posts, initialTheme]);

  const selectedPosts = useMemo(
    () => posts.filter((p) => selectedIds.has(String(p.id))),
    [posts, selectedIds]
  );

  if (!open) return null;

  const allSelected = posts.length > 0 && selectedIds.size === posts.length;

  const toggleAll = () => {
    if (allSelected) setSelectedIds(new Set());
    else setSelectedIds(new Set(posts.map((p) => String(p.id))));
  };

  const toggleOne = (id) => {
    const key = String(id);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const safeFileBase = (boardLabel || 'bandle-feed').replace(/[\\/:*?"<>|]/g, '_').slice(0, 42);

  const capture = async () => {
    const node = stageRef.current;
    if (!node) return null;
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
    await waitForImages(node);
    return domToBlob(node, {
      scale,
      backgroundColor: exportTheme === 'dark' ? '#0F0D0B' : '#FFFFFF',
      style: {
        margin: '0',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif',
      },
    });
  };

  const handleDownload = async () => {
    if (selectedPosts.length === 0) return;
    setExporting(true);
    setStatus('');
    try {
      const blob = await capture();
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeFileBase}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus(isEn ? 'PNG downloaded' : 'PNG 已下载');
    } catch (err) {
      console.error('Feed export error:', err);
      setStatus(isEn ? 'Export failed — check image CORS' : '导出失败，请检查图片跨域权限');
    } finally {
      setExporting(false);
    }
  };

  const handleCopy = async () => {
    if (selectedPosts.length === 0) return;
    setExporting(true);
    setStatus('');
    try {
      const blob = await capture();
      if (!blob) return;
      if (navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopied(true);
        setStatus(isEn ? 'Copied to clipboard' : '已复制到剪贴板');
        setTimeout(() => setCopied(false), 2000);
      } else {
        setStatus(isEn ? 'Clipboard API unavailable in this browser' : '当前浏览器不支持复制图片');
      }
    } catch (err) {
      console.error('Feed copy error:', err);
      setStatus(isEn ? 'Copy failed — try downloading PNG' : '复制失败，请改用下载');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/70 backdrop-blur-xs">
      <div className="w-full max-w-5xl max-h-[92vh] rounded-2xl border theme-card flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b theme-divider flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#C9AA71]">
            {isEn ? 'Feed List Export' : '列表快照导出'}
          </h2>
          <button type="button" onClick={onClose} className="p-1.5 rounded-md theme-btn-ghost" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 flex flex-col md:grid md:grid-cols-[300px_1fr] min-h-0 overflow-y-auto md:overflow-hidden">
          {/* Controls */}
          <div className="p-4 sm:p-5 border-b md:border-b-0 md:border-r theme-divider space-y-4 sm:space-y-5 md:overflow-y-auto shrink-0">
            <div className="space-y-2">
              <div className="text-xs font-semibold theme-text-secondary">{isEn ? 'Canvas Width' : '画布宽度'}</div>
              <div className="grid grid-cols-3 gap-1.5">
                {[390, 430, 768].map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setWidth(w)}
                    className={`py-1.5 rounded-md text-xs font-semibold ${
                      width === w ? 'theme-btn-primary' : 'theme-btn-ghost'
                    }`}
                  >
                    {w}px
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold theme-text-secondary">{isEn ? 'Export Theme' : '导出主题'}</div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setExportTheme('dark')}
                  className={`py-1.5 rounded-md text-xs font-semibold ${
                    exportTheme === 'dark' ? 'theme-btn-primary' : 'theme-btn-ghost'
                  }`}
                >
                  {isEn ? 'Hextech Dark' : '古典暗金'}
                </button>
                <button
                  type="button"
                  onClick={() => setExportTheme('light-white')}
                  className={`py-1.5 rounded-md text-xs font-semibold ${
                    exportTheme === 'light-white' ? 'theme-btn-primary' : 'theme-btn-ghost'
                  }`}
                >
                  {isEn ? 'Platinum Light' : '白金浅色'}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold theme-text-secondary">{isEn ? 'Resolution' : '清晰度'}</span>
              <div className="inline-flex gap-1">
                {[2, 3].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setScale(s)}
                    className={`px-2.5 py-1 rounded text-xs font-semibold ${
                      scale === s ? 'theme-btn-primary' : 'theme-btn-ghost'
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between text-xs theme-text-secondary cursor-pointer">
              <span>{isEn ? 'Footer Signature' : '页脚署名'}</span>
              <input type="checkbox" checked={showWatermark} onChange={(e) => setShowWatermark(e.target.checked)} />
            </label>

            {/* Thread Picker */}
            <div className="space-y-2 pt-2 border-t theme-divider">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold theme-text-secondary">
                  {isEn ? `Included (${selectedPosts.length}/${posts.length})` : `包含帖子 (${selectedPosts.length}/${posts.length})`}
                </span>
                <button
                  type="button"
                  onClick={toggleAll}
                  className="theme-accent hover:underline font-medium"
                >
                  {allSelected ? (isEn ? 'Clear' : '取消全选') : (isEn ? 'Select All' : '全选')}
                </button>
              </div>
              <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                {posts.map((p) => {
                  const checked = selectedIds.has(String(p.id));
                  return (
                    <label
                      key={p.id}
                      className="flex items-start gap-2 text-xs theme-text-secondary cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleOne(p.id)}
                        className="mt-0.5 shrink-0"
                      />
                      <span className="line-clamp-1">{p.title || (isEn ? 'Untitled' : '未命名')}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t theme-divider">
              <button
                type="button"
                disabled={exporting || selectedPosts.length === 0}
                onClick={handleDownload}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold theme-btn-primary disabled:opacity-50"
              >
                {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                <span>{isEn ? 'Download PNG' : '下载高清 PNG'}</span>
              </button>

              <button
                type="button"
                disabled={exporting || selectedPosts.length === 0}
                onClick={handleCopy}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium theme-btn-ghost disabled:opacity-50"
              >
                {copied ? <Check className="w-4 h-4 theme-teal" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? (isEn ? 'Copied' : '已复制') : (isEn ? 'Copy Image' : '复制图片到剪贴板')}</span>
              </button>

              {status && <p className="text-xs text-center theme-teal">{status}</p>}
            </div>
          </div>

          {/* Preview Stage */}
          <div className="overflow-x-auto md:overflow-auto p-4 sm:p-7 bg-[var(--bg-canvas)]">
            <div className="w-fit mx-auto">
              <div
                ref={stageRef}
                data-theme={exportTheme}
                style={{
                  width: `${width}px`,
                  backgroundColor: 'var(--bg-canvas)',
                  color: 'var(--text-primary)',
                  borderColor: 'var(--border-subtle)',
                  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif',
                }}
                className="rounded-xl border overflow-hidden"
              >
              {/* Board Masthead */}
              <div
                className="px-4 py-3 border-b-2 flex items-center justify-between gap-2"
                style={{ backgroundColor: 'var(--bg-nav)', borderColor: '#C9AA71' }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`font-bold text-[#C9AA71] whitespace-nowrap shrink-0 ${
                      isEn ? 'brand-font-en text-sm tracking-[0.08em]' : 'brand-font-zh text-lg tracking-[0.08em]'
                    }`}
                  >
                    {isEn ? 'BANDLE FOREST' : '班德尔密林'}
                  </span>
                  {boardLabel && (
                    <>
                      <span className="theme-text-muted shrink-0">/</span>
                      <span className="text-sm font-semibold theme-text-primary truncate">{boardLabel}</span>
                    </>
                  )}
                </div>
              </div>

              {/* Feed List */}
              <div className="p-3.5 space-y-2.5">
                {selectedPosts.length === 0 ? (
                  <div className="py-10 text-center text-xs theme-text-muted">
                    {isEn ? 'Select at least one post to export' : '请至少勾选一篇帖子'}
                  </div>
                ) : (
                  selectedPosts.map((post) => {
                    const speakerName = formatSpeakerName(
                      post.display_username || post.username,
                      post.display_en_name,
                      lang,
                      post.is_anonymous
                    );
                    const avatarUrl = getAvatarUrl(
                      post.is_anonymous ? '' : post.display_avatar || post.avatar,
                      speakerName
                    );
                    const regionLabel = getRegionLabel(post.region, lang);
                    const replyCount =
                      post.custom_replies_count !== null && post.custom_replies_count !== undefined && post.custom_replies_count !== ''
                        ? post.custom_replies_count
                        : post.replies_count ?? (post.replies?.length || 0);

                    return (
                      <div
                        key={post.id}
                        className="rounded-lg border p-3.5"
                        style={{
                          backgroundColor: 'var(--bg-card-solid)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                          {post.is_pinned && (
                            <span className="badge-pill badge-pin gap-1">
                              <Pin className="w-2.5 h-2.5" />
                              {isEn ? 'PIN' : '置顶'}
                            </span>
                          )}
                          <span className="badge-pill" style={getCategoryBadgeStyle(post.category)}>
                            {getCategoryLabel(post.category, lang)}
                          </span>
                        </div>

                        <div className="text-[15px] font-semibold leading-snug theme-text-primary mb-1">
                          {post.title}
                        </div>
                        <div className="text-xs theme-text-secondary line-clamp-2 mb-2.5 leading-relaxed">
                          {stripHtml(post.content)}
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[11px] theme-text-muted whitespace-nowrap">
                          <div className={`flex items-center ${isCompactWidth ? 'gap-2' : 'gap-3'} min-w-0 overflow-hidden`}>
                            <span className="inline-flex items-center gap-1.5 min-w-0">
                              {avatarUrl ? (
                                <div className="relative w-5 h-5 shrink-0">
                                  <img
                                    src={avatarUrl}
                                    alt={speakerName}
                                    crossOrigin="anonymous"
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
                            {!isCompactWidth && !post.is_anonymous && post.display_title && (
                              <span className="badge-pill badge-title shrink-0">{post.display_title}</span>
                            )}
                            <span className="whitespace-nowrap shrink-0">
                              {formatRuneterraTime(post.created_at, post.custom_time, lang)}
                            </span>
                            {!isCompactWidth && regionLabel && (
                              <span className="inline-flex items-center gap-0.5 whitespace-nowrap leading-none shrink-0">
                                <MapPin className="w-3 h-3 shrink-0 -translate-y-[0.5px]" strokeWidth={1.9} />
                                <span>{regionLabel}</span>
                              </span>
                            )}
                          </div>

                          <div className={`flex items-center ${isCompactWidth ? 'gap-2' : 'gap-3'} shrink-0`}>
                            <span className={`inline-flex items-center ${isCompactWidth ? 'gap-0.5' : 'gap-1'} whitespace-nowrap`}>
                              <Eye className="w-3 h-3 shrink-0" />
                              <span>{formatCompactStat(post.views, lang)}</span>
                            </span>
                            <span className={`inline-flex items-center ${isCompactWidth ? 'gap-0.5' : 'gap-1'} whitespace-nowrap`}>
                              <MessageSquare className="w-3 h-3 shrink-0" />
                              <span>{formatCompactStat(replyCount, lang)}</span>
                            </span>
                            <span className={`inline-flex items-center ${isCompactWidth ? 'gap-0.5' : 'gap-1'} whitespace-nowrap`}>
                              <Bookmark className="w-3 h-3 shrink-0" />
                              <span>{formatCompactStat(post.likes, lang)}</span>
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {showWatermark && (
                <div
                  className="px-4 py-2 border-t flex items-center justify-between gap-2 text-[10px] theme-text-muted"
                  style={{ backgroundColor: 'var(--bg-nav)', borderColor: 'var(--border-subtle)' }}
                >
                  <span
                    className={`theme-accent font-semibold whitespace-nowrap shrink-0 ${
                      isEn ? 'brand-font-en tracking-[0.08em]' : 'brand-font-zh tracking-[0.06em]'
                    }`}
                  >
                    {isEn ? 'Bandle Forest' : '班德尔密林'}
                  </span>
                  <span className="whitespace-nowrap shrink-0">bnnchamploo.github.io/runeterra</span>
                </div>
              )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FeedExportModal;
