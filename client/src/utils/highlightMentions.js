import { getUploadUrl } from './config';

// Rewrite legacy hardcoded localhost upload URLs and highlight @mentions in HTML content
export const highlightMentionsSimple = (htmlContent) => {
  if (!htmlContent || typeof htmlContent !== 'string') return htmlContent;

  const normalized = htmlContent.replace(
    /https?:\/\/localhost:3001\/uploads\/([^\s"'<>]+)/gi,
    (_, relPath) => getUploadUrl(relPath)
  );

  // Match @username outside HTML tags
  const mentionRegex = /@([\u4e00-\u9fa5a-zA-Z0-9_]+)(?![^<]*>)/g;

  return normalized.replace(mentionRegex, '<span class="mention-highlight">@$1</span>');
};
