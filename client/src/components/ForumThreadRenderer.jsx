import { MapPin, Eye, MessageSquare, Bookmark, CornerDownRight, ThumbsUp } from 'lucide-react';
import { formatRuneterraTime } from '../utils/runeterraTime';
import { getAvatarUrl, createAvatarErrorHandler } from '../utils/avatar';
import { highlightMentionsSimple } from '../utils/highlightMentions';
import {
  getCategoryLabel,
  getCategoryBadgeStyle,
  getRegionLabel,
  formatSpeakerName,
} from '../utils/constants';
import { getUploadUrl } from '../utils/config';

const AvatarCircle = ({ avatar, name, size = 'md' }) => {
  const url = getAvatarUrl(avatar, name);
  const dim = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-9 h-9' : 'w-8 h-8';
  return (
    <div className={`relative ${dim} shrink-0`}>
      <img
        src={url}
        alt={name}
        crossOrigin="anonymous"
        className={`${dim} rounded-full object-cover border border-[var(--accent-gold)] bg-[var(--bg-elevated)]`}
        onError={createAvatarErrorHandler(name, url)}
      />
      <div
        className={`hidden absolute inset-0 ${dim} rounded-full border border-[var(--accent-gold)] bg-[var(--bg-elevated)] items-center justify-center text-xs font-bold theme-accent`}
      >
        {(name || '?')[0].toUpperCase()}
      </div>
    </div>
  );
};

const ForumThreadRenderer = ({
  post,
  replies = [],
  themeOverride,
  lang = 'zh',
  includeOP = true,
  continuationHeader = false,
  sliceLabel = '',
  showWatermark = false,
  onQuoteReply,
  interactive = false,
  widthClass = '',
}) => {
  const isEn = lang === 'en';
  const opName = formatSpeakerName(
    post.display_username || post.username,
    post.display_en_name,
    lang,
    post.is_anonymous
  );
  const opRegion = getRegionLabel(post.region, lang);
  const opRank = post.is_anonymous
    ? (isEn ? 'Iron' : '坚韧黑铁')
    : post.user_rank || post.display_rank || post.rank || (isEn ? 'Iron' : '坚韧黑铁');
  const opTitle = post.is_anonymous ? '' : post.user_title || post.display_title || '';
  const opIdentity = post.is_anonymous ? '' : post.user_identity || post.display_identity || '';
  const replyDisplayCount =
    post.custom_replies_count !== null && post.custom_replies_count !== undefined && post.custom_replies_count !== ''
      ? post.custom_replies_count
      : replies.length;

  return (
    <div
      data-theme={themeOverride || undefined}
      className={`rounded-xl border overflow-hidden ${widthClass}`}
      style={{
        backgroundColor: 'var(--bg-canvas)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-primary)',
      }}
    >
      {/* Top forum bar */}
      <div
        className="px-4 py-2.5 border-b flex items-center justify-between gap-2 text-[11px]"
        style={{ backgroundColor: 'var(--bg-nav)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-display font-bold tracking-wide theme-accent shrink-0">
            {isEn ? 'Bandle Forest' : '班德尔密林'}
          </span>
          <span className="theme-text-muted">/</span>
          <span
            className="px-1.5 py-0.5 rounded font-medium truncate"
            style={getCategoryBadgeStyle(post.category)}
          >
            {getCategoryLabel(post.category, lang)}
          </span>
        </div>
        {sliceLabel && (
          <span className="theme-text-muted font-mono shrink-0">{sliceLabel}</span>
        )}
      </div>

      {/* Continuation header (for slice 2..K in paginated exports) */}
      {continuationHeader && !includeOP && (
        <div
          className="px-4 py-3 border-b"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-divider)' }}
        >
          <div className="text-sm font-bold leading-snug theme-text-primary">{post.title}</div>
        </div>
      )}

      {/* Opening Post (OP) */}
      {includeOP && (
        <article
          className="p-4 sm:p-5 border-b"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex flex-wrap items-center gap-2 mb-2.5">
            {post.is_pinned && (
              <span className="px-1.5 py-0.5 rounded text-[11px] font-bold bg-[var(--accent-gold)] text-[var(--accent-gold-contrast)]">
                {isEn ? 'PIN' : '置顶'}
              </span>
            )}
            <span
              className="px-2 py-0.5 rounded text-[11px] font-medium"
              style={getCategoryBadgeStyle(post.category)}
            >
              {getCategoryLabel(post.category, lang)}
            </span>
          </div>

          <h1 className="text-lg sm:text-xl font-bold leading-snug mb-3 theme-text-primary">
            {post.title || (isEn ? 'Untitled Story' : '未命名帖子')}
          </h1>

          {/* Author meta bar */}
          <div className="flex items-start gap-2.5 mb-4">
            <AvatarCircle avatar={post.is_anonymous ? '' : post.display_avatar || post.avatar} name={opName} size="lg" />
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-sm font-semibold theme-accent">{opName}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold bg-[var(--bg-accent-soft)] theme-accent-strong">
                  {isEn ? 'OP' : '楼主'}
                </span>
                {opTitle && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-teal-soft)] theme-teal font-medium">
                    {opTitle}
                  </span>
                )}
                {opIdentity && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded border theme-border theme-text-secondary font-medium">
                    {opIdentity}
                  </span>
                )}
                <span className="text-[11px] theme-text-muted">{opRank}</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-0.5 text-[11px] theme-text-muted">
                <span>{formatRuneterraTime(post.created_at, post.custom_time, lang)}</span>
                {opRegion && (
                  <span className="inline-flex items-center gap-0.5">
                    <MapPin className="w-3 h-3" />
                    {opRegion}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Body */}
          <div
            className="rich-content text-[14px] leading-relaxed theme-text-primary"
            dangerouslySetInnerHTML={{ __html: highlightMentionsSimple(post.content || '') }}
          />

          {Array.isArray(post.images) && post.images.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {post.images.map((img, i) => (
                <img
                  key={i}
                  src={img.startsWith('data:') || img.startsWith('http') ? img : getUploadUrl(img)}
                  alt=""
                  crossOrigin="anonymous"
                  className="max-w-full rounded-lg border theme-border"
                />
              ))}
            </div>
          )}

          {/* Stats row */}
          <div className="mt-4 pt-3 border-t theme-divider flex items-center gap-4 text-[11px] theme-text-muted">
            <span className="inline-flex items-center gap-1">
              <Eye className="w-3.5 h-3.5" />
              {post.views || 0}
            </span>
            <span className="inline-flex items-center gap-1">
              <MessageSquare className="w-3.5 h-3.5" />
              {replyDisplayCount}
            </span>
            <span className="inline-flex items-center gap-1">
              <Bookmark className="w-3.5 h-3.5" />
              {post.likes || 0}
            </span>
          </div>
        </article>
      )}

      {/* Replies stream */}
      <div className="divide-y" style={{ borderColor: 'var(--border-divider)' }}>
        {replies.length === 0 ? (
          <div className="py-8 text-center text-xs theme-text-muted" style={{ backgroundColor: 'var(--bg-card)' }}>
            {isEn ? 'No replies yet' : '暂无回复'}
          </div>
        ) : (
          replies.map((reply, idx) => {
            const rName = formatSpeakerName(
              reply.display_username || reply.username,
              reply.display_en_name,
              lang,
              reply.is_anonymous
            );
            const rRegion = getRegionLabel(reply.region, lang);
            const rRank = reply.is_anonymous
              ? (isEn ? 'Iron' : '坚韧黑铁')
              : reply.user_rank || reply.display_rank || reply.rank || (isEn ? 'Iron' : '坚韧黑铁');
            const rTitle = reply.is_anonymous ? '' : reply.user_title || reply.display_title || '';
            const rIdentity = reply.is_anonymous ? '' : reply.user_identity || reply.display_identity || '';
            const isOpReply =
              !post.is_anonymous &&
              !reply.is_anonymous &&
              post.user_id &&
              reply.user_id &&
              String(post.user_id) === String(reply.user_id);

            return (
              <div
                key={reply.id ?? idx}
                className="px-4 py-3.5"
                style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-divider)' }}
              >
                <div className="flex items-start gap-2.5">
                  <AvatarCircle
                    avatar={reply.is_anonymous ? '' : reply.display_avatar || reply.avatar}
                    name={rName}
                    size="md"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mb-1">
                      <span className="text-[11px] font-mono theme-text-muted">#{reply.floor_number ?? idx + 1}</span>
                      <span className="text-[13px] font-semibold theme-accent">{rName}</span>
                      {isOpReply && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded font-semibold bg-[var(--bg-accent-soft)] theme-accent-strong">
                          {isEn ? 'OP' : '楼主'}
                        </span>
                      )}
                      {rTitle && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-[var(--bg-teal-soft)] theme-teal font-medium">
                          {rTitle}
                        </span>
                      )}
                      {rIdentity && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded border theme-border theme-text-secondary font-medium">
                          {rIdentity}
                        </span>
                      )}
                      <span className="text-[11px] theme-text-muted">{rRank}</span>
                    </div>

                    {reply.parent_reply_id && reply.parent_content && (
                      <div
                        className="mb-2 px-2.5 py-1.5 rounded-r-md border-l-2 text-xs"
                        style={{
                          backgroundColor: 'var(--bg-quote)',
                          borderColor: 'var(--accent-gold)',
                        }}
                      >
                        <div className="flex items-center gap-1 font-medium theme-accent mb-0.5">
                          <CornerDownRight className="w-3 h-3" />
                          <span>
                            #{reply.parent_floor_number || '?'} {reply.parent_username || (isEn ? 'Anonymous' : '匿名用户')}
                          </span>
                        </div>
                        <div
                          className="rich-content theme-text-secondary line-clamp-2"
                          dangerouslySetInnerHTML={{ __html: highlightMentionsSimple(reply.parent_content) }}
                        />
                      </div>
                    )}

                    <div
                      className="rich-content text-[13.5px] leading-relaxed theme-text-primary"
                      dangerouslySetInnerHTML={{ __html: highlightMentionsSimple(reply.content || '') }}
                    />

                    {Array.isArray(reply.images) && reply.images.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {reply.images.map((img, i) => (
                          <img
                            key={i}
                            src={img.startsWith('data:') || img.startsWith('http') ? img : getUploadUrl(img)}
                            alt=""
                            crossOrigin="anonymous"
                            className="max-w-full rounded-md border theme-border"
                          />
                        ))}
                      </div>
                    )}

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] theme-text-muted">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>{formatRuneterraTime(reply.created_at, reply.custom_time, lang)}</span>
                        {rRegion && (
                          <span className="inline-flex items-center gap-0.5">
                            <MapPin className="w-3 h-3" />
                            {rRegion}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1">
                          <ThumbsUp className="w-3 h-3" />
                          {reply.likes || 0}
                        </span>
                        {interactive && onQuoteReply && (
                          <button
                            type="button"
                            onClick={() => onQuoteReply(reply)}
                            className="theme-accent hover:underline font-medium"
                          >
                            {isEn ? 'Quote' : '引用'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {showWatermark && (
        <div
          className="px-4 py-2 border-t flex items-center justify-between text-[10px] theme-text-muted"
          style={{ backgroundColor: 'var(--bg-nav)', borderColor: 'var(--border-subtle)' }}
        >
          <span className="font-display theme-accent font-semibold">
            {isEn ? 'Bandle Forest · Story Studio' : '班德尔密林 · 叙事工坊'}
          </span>
          <span>bnnchamploo.github.io/runeterra</span>
        </div>
      )}
    </div>
  );
};

export default ForumThreadRenderer;
