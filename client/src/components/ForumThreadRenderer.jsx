import { Eye, MessageSquare, Bookmark, CornerDownRight, ThumbsUp } from 'lucide-react';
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
  const initial = (name || '?')[0].toUpperCase();

  if (!url) {
    return (
      <div
        className={`${dim} shrink-0 rounded-full border border-[#C9AA71] bg-[var(--bg-elevated)] flex items-center justify-center text-xs font-bold theme-accent leading-none`}
      >
        {initial}
      </div>
    );
  }

  return (
    <div className={`relative ${dim} shrink-0`}>
      <img
        src={url}
        alt={name}
        crossOrigin="anonymous"
        className={`${dim} rounded-full object-cover border border-[#C9AA71] bg-[var(--bg-elevated)]`}
        onError={createAvatarErrorHandler(name, url)}
      />
      <div
        className={`hidden absolute inset-0 ${dim} rounded-full border border-[#C9AA71] bg-[var(--bg-elevated)] items-center justify-center text-xs font-bold theme-accent leading-none`}
      >
        {initial}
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
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif',
      }}
    >
      {/* Top forum bar */}
      <div
        className="px-4 py-2.5 border-b-2 flex items-center justify-between gap-2 text-[11px]"
        style={{ backgroundColor: 'var(--bg-nav)', borderColor: '#C9AA71' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className={`font-bold text-[#C9AA71] whitespace-nowrap shrink-0 ${isEn ? 'brand-font-en tracking-[0.08em]' : 'brand-font-zh tracking-[0.06em]'}`}>
            {isEn ? 'Bandle Forest' : '班德尔密林'}
          </span>
          <span className="theme-text-muted shrink-0">/</span>
          <span
            className="badge-pill"
            style={getCategoryBadgeStyle(post.category)}
          >
            {getCategoryLabel(post.category, lang)}
          </span>
        </div>
        {sliceLabel && (
          <span className="theme-text-muted font-mono whitespace-nowrap shrink-0">{sliceLabel}</span>
        )}
      </div>

      {/* Continuation header (for slice 2..K in paginated exports) */}
      {continuationHeader && !includeOP && (
        <div
          className="px-4 py-3 border-b"
          style={{ backgroundColor: 'var(--bg-card-solid)', borderColor: 'var(--border-divider)' }}
        >
          <div className="text-sm font-bold leading-snug theme-text-primary">{post.title}</div>
        </div>
      )}

      {/* Opening Post (OP) */}
      {includeOP && (
        <article
          className="p-4 sm:p-5 border-b"
          style={{ backgroundColor: 'var(--bg-card-solid)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex flex-wrap items-center gap-2 mb-2.5">
            {post.is_pinned && (
              <span className="badge-pill badge-op">
                {isEn ? 'PIN' : '置顶'}
              </span>
            )}
            <span
              className="badge-pill"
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
                <span className="text-sm font-semibold theme-accent leading-5 whitespace-nowrap shrink-0">{opName}</span>
                <span className="badge-pill badge-op">{isEn ? 'OP' : '楼主'}</span>
                {opTitle && <span className="badge-pill badge-title">{opTitle}</span>}
                {opIdentity && <span className="badge-pill badge-identity">{opIdentity}</span>}
                <span className="text-[11px] theme-text-muted leading-5 whitespace-nowrap shrink-0">{opRank}</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-1 text-[11px] leading-none theme-text-muted">
                <span className="whitespace-nowrap shrink-0">{formatRuneterraTime(post.created_at, post.custom_time, lang)}</span>
                {opRegion && (
                  <>
                    <span className="opacity-60 shrink-0" aria-hidden="true">·</span>
                    <span className="whitespace-nowrap shrink-0">
                      {isEn ? `IP: ${opRegion}` : `IP ${opRegion}`}
                    </span>
                  </>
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
            <span className="inline-flex items-center gap-1 whitespace-nowrap shrink-0">
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span>{post.views || 0}</span>
            </span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap shrink-0">
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
              <span>{replyDisplayCount}</span>
            </span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap shrink-0">
              <Bookmark className="w-3.5 h-3.5 shrink-0" />
              <span>{post.likes || 0}</span>
            </span>
          </div>
        </article>
      )}

      {/* Replies stream */}
      <div className="divide-y" style={{ borderColor: 'var(--border-divider)' }}>
        {replies.length === 0 ? (
          <div className="py-8 text-center text-xs theme-text-muted" style={{ backgroundColor: 'var(--bg-card-solid)' }}>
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
                style={{ backgroundColor: 'var(--bg-card-solid)', borderColor: 'var(--border-divider)' }}
              >
                <div className="flex items-start gap-2.5">
                  <AvatarCircle
                    avatar={reply.is_anonymous ? '' : reply.display_avatar || reply.avatar}
                    name={rName}
                    size="md"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span className="text-[11px] font-mono theme-text-muted leading-5 whitespace-nowrap shrink-0">
                        #{reply.floor_number ?? idx + 1}
                      </span>
                      <span className="text-[13px] font-semibold theme-accent leading-5 whitespace-nowrap shrink-0">
                        {rName}
                      </span>
                      {isOpReply && <span className="badge-pill badge-op">{isEn ? 'OP' : '楼主'}</span>}
                      {rTitle && <span className="badge-pill badge-title">{rTitle}</span>}
                      {rIdentity && <span className="badge-pill badge-identity">{rIdentity}</span>}
                      <span className="text-[11px] theme-text-muted leading-5 whitespace-nowrap shrink-0">{rRank}</span>
                    </div>

                    {reply.parent_reply_id && reply.parent_content && (
                      <div
                        className="mb-2 px-2.5 py-1.5 rounded-r-md border-l-2 text-xs"
                        style={{
                          backgroundColor: 'var(--bg-quote)',
                          borderColor: '#C9AA71',
                        }}
                      >
                        <div className="flex items-center gap-1 font-medium theme-accent mb-0.5 whitespace-nowrap">
                          <CornerDownRight className="w-3 h-3 shrink-0" />
                          <span className="whitespace-nowrap">
                            #{reply.parent_floor_number || '?'} {reply.parent_username || (isEn ? 'Anonymous' : '匿名用户')}
                          </span>
                        </div>
                        <div
                          className="rich-content theme-text-secondary"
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
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-none">
                        <span className="whitespace-nowrap shrink-0">
                          {formatRuneterraTime(reply.created_at, reply.custom_time, lang)}
                        </span>
                        {rRegion && (
                          <>
                            <span className="opacity-60 shrink-0" aria-hidden="true">·</span>
                            <span className="whitespace-nowrap shrink-0">
                              {isEn ? `IP: ${rRegion}` : `IP ${rRegion}`}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                          <ThumbsUp className="w-3 h-3 shrink-0" />
                          <span>{reply.likes || 0}</span>
                        </span>
                        {interactive && onQuoteReply && (
                          <button
                            type="button"
                            onClick={() => onQuoteReply(reply)}
                            className="theme-accent hover:underline font-medium whitespace-nowrap"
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
          className="px-4 py-2 border-t flex items-center justify-between gap-2 text-[10px] theme-text-muted"
          style={{ backgroundColor: 'var(--bg-nav)', borderColor: 'var(--border-subtle)' }}
        >
          <span className={`theme-accent font-semibold whitespace-nowrap shrink-0 ${isEn ? 'brand-font-en tracking-[0.08em]' : 'brand-font-zh tracking-[0.06em]'}`}>
            {isEn ? 'Bandle Forest' : '班德尔密林'}
          </span>
          <span className="whitespace-nowrap shrink-0">bnnchamploo.github.io/runeterra</span>
        </div>
      )}
    </div>
  );
};

export default ForumThreadRenderer;
