import { useRef, useEffect } from 'react';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Heading2,
  List,
  ListOrdered,
  Link as LinkIcon,
  ImagePlus,
  RemoveFormatting,
} from 'lucide-react';
import api from '../utils/api';
import { getUploadUrl } from '../utils/config';
import { compressImageFileToDataUrl } from '../utils/studioStore';

export function isRichTextEmpty(html) {
  if (!html) return true;
  if (/<img\b/i.test(html)) return false;
  const text = String(html)
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .trim();
  return text.length === 0;
}

const RichEditor = ({
  value = '',
  onChange,
  placeholder = '',
  minHeight = 96,
  compact = false,
  autoFocus = false,
  canUploadCloud = false,
  onKeyDown,
  showToolbar = true,
}) => {
  const editorRef = useRef(null);
  const fileRef = useRef(null);
  const lastHtmlRef = useRef(value);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (value !== lastHtmlRef.current && el.innerHTML !== value) {
      el.innerHTML = value || '';
      lastHtmlRef.current = value || '';
    }
  }, [value]);

  useEffect(() => {
    const el = editorRef.current;
    if (el && el.innerHTML === '' && value) {
      el.innerHTML = value;
      lastHtmlRef.current = value;
    }
    if (autoFocus && el) {
      el.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const emitChange = () => {
    const el = editorRef.current;
    if (!el) return;
    const html = el.innerHTML;
    lastHtmlRef.current = html;
    onChange(html);
  };

  const exec = (cmd, arg = null) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, arg);
    emitChange();
  };

  const handleLink = () => {
    const url = window.prompt('URL:', 'https://');
    if (url && url !== 'https://') {
      exec('createLink', url);
    }
  };

  const handleImagePick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      let imgSrc;
      if (canUploadCloud) {
        const fd = new FormData();
        fd.append('images', file);
        const res = await api.post('/upload-image', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        imgSrc = getUploadUrl(res.data.images[0]);
      } else {
        imgSrc = await compressImageFileToDataUrl(file, 960, 0.82);
      }
      editorRef.current?.focus();
      document.execCommand('insertHTML', false, `<img src="${imgSrc}" alt="" />`);
      emitChange();
    } catch (err) {
      console.error('Insert image error:', err);
      alert('Image upload failed');
    }
  };

  const tools = [
    { icon: Bold, action: () => exec('bold'), title: 'Bold' },
    { icon: Italic, action: () => exec('italic'), title: 'Italic' },
    { icon: Underline, action: () => exec('underline'), title: 'Underline' },
    { icon: Strikethrough, action: () => exec('strikeThrough'), title: 'Strike' },
    { icon: Heading2, action: () => exec('formatBlock', '<h3>'), title: 'Heading' },
    { icon: List, action: () => exec('insertUnorderedList'), title: 'Bullets' },
    { icon: ListOrdered, action: () => exec('insertOrderedList'), title: 'Numbered' },
    { icon: LinkIcon, action: handleLink, title: 'Link' },
    { icon: ImagePlus, action: () => fileRef.current?.click(), title: 'Image' },
    { icon: RemoveFormatting, action: () => exec('removeFormat'), title: 'Clear formatting' },
  ];

  return (
    <div className="rounded-lg border theme-border overflow-hidden bg-[var(--bg-input)] focus-within:border-[var(--accent-gold)] transition-colors">
      {showToolbar && (
        <div className="flex items-center flex-wrap gap-0.5 px-1.5 py-1 border-b theme-divider bg-[var(--bg-elevated)]">
          {tools.map(({ icon: Icon, action, title }) => (
            <button
              key={title}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                action();
              }}
              title={title}
              className="p-1.5 rounded theme-text-secondary hover:text-[var(--accent-gold-strong)] hover:bg-[var(--bg-accent-soft)] transition-colors"
            >
              <Icon className="w-3.5 h-3.5" strokeWidth={2} />
            </button>
          ))}
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleImagePick} />
        </div>
      )}
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onInput={emitChange}
        onBlur={emitChange}
        onKeyDown={onKeyDown}
        onPaste={(e) => {
          // Preserve plain text or basic HTML safely without weird external styles
          const text = e.clipboardData?.getData('text/plain');
          if (text && !e.clipboardData?.types.includes('Files')) {
            e.preventDefault();
            document.execCommand('insertText', false, text);
            emitChange();
          }
        }}
        className={`rich-editor-area rich-content outline-none theme-text-primary ${
          compact ? 'px-3 py-2 text-sm' : 'px-3.5 py-2.5 text-sm'
        }`}
        style={{ minHeight: `${minHeight}px` }}
      />
    </div>
  );
};

export default RichEditor;
