import { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Plus, Search } from 'lucide-react';
import { getAvatarUrl, createAvatarErrorHandler } from '../utils/avatar';
import { formatSpeakerName } from '../utils/constants';
import { useLanguage } from '../contexts/LanguageContext';

const SpeakerSelect = ({
  value,
  customName = '',
  onChange,
  onCreateInline,
  options = [],
  disabled = false,
  placeholder,
  className = '',
}) => {
  const { lang, t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
        setSearchTerm('');
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const selectedOption = useMemo(
    () => options.find((opt) => String(opt.id) === String(value)),
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return options.slice(0, 60);
    return options
      .filter((opt) =>
        [opt.name, opt.username, opt.en_name, opt.rank]
          .some((field) => String(field || '').toLowerCase().includes(q))
      )
      .slice(0, 60);
  }, [options, searchTerm]);

  const exactMatch = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return options.some(
      (opt) =>
        String(opt.name || opt.username || '').toLowerCase() === q ||
        String(opt.en_name || '').toLowerCase() === q
    );
  }, [options, searchTerm]);

  const handleSelectOption = (opt) => {
    onChange(opt);
    setIsOpen(false);
    setSearchTerm('');
  };

  const handleInlineCreate = () => {
    const trimmed = searchTerm.trim();
    if (!trimmed) return;
    if (onCreateInline) onCreateInline(trimmed);
    setIsOpen(false);
    setSearchTerm('');
  };

  const displayLabel = selectedOption
    ? formatSpeakerName(selectedOption.name || selectedOption.username, selectedOption.en_name, lang)
    : customName || '';

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen((v) => !v)}
        className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-sm theme-input text-left ${
          disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
        }`}
      >
        {selectedOption ? (() => {
          const selName = selectedOption.name || selectedOption.username;
          const selAvatar = getAvatarUrl(selectedOption.avatar, selName);
          return selAvatar ? (
            <div className="relative w-5 h-5 shrink-0">
              <img
                src={selAvatar}
                alt={displayLabel}
                className="w-5 h-5 rounded-full object-cover border border-[#C9AA71]"
                onError={createAvatarErrorHandler(selName, selAvatar)}
              />
              <div className="hidden absolute inset-0 rounded-full theme-elevated items-center justify-center text-[10px] font-bold theme-accent leading-none">
                {(displayLabel || '?')[0].toUpperCase()}
              </div>
            </div>
          ) : (
            <div className="w-5 h-5 shrink-0 rounded-full border border-[#C9AA71] theme-elevated flex items-center justify-center text-[10px] font-bold theme-accent leading-none">
              {(displayLabel || '?')[0].toUpperCase()}
            </div>
          );
        })() : (
          <Search className="w-3.5 h-3.5 theme-text-muted shrink-0" />
        )}
        <span className={`flex-1 truncate ${displayLabel ? 'theme-text-primary' : 'theme-text-muted'}`}>
          {disabled ? t('anonName') : displayLabel || placeholder || t('searchSpeaker')}
        </span>
        <ChevronDown className={`w-3.5 h-3.5 theme-text-muted shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && !disabled && (
        <div className="absolute z-50 left-0 right-0 min-w-[230px] mt-1 rounded-xl border theme-dropdown overflow-hidden">
          <div className="p-2 border-b theme-divider">
            <input
              ref={inputRef}
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (filtered.length > 0 && exactMatch) handleSelectOption(filtered[0]);
                  else if (searchTerm.trim() && !exactMatch) handleInlineCreate();
                } else if (e.key === 'Escape') {
                  setIsOpen(false);
                }
              }}
              placeholder={t('searchSpeaker')}
              className="w-full px-2.5 py-1.5 rounded-md text-xs theme-input"
            />
          </div>

          <div className="max-h-60 overflow-y-auto py-1">
            {searchTerm.trim() && !exactMatch && onCreateInline && (
              <button
                type="button"
                onClick={handleInlineCreate}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold theme-accent hover:bg-[var(--bg-accent-soft)] text-left border-b theme-divider"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {t('createSpeakerPrefix')} "{searchTerm.trim()}"
                </span>
              </button>
            )}

            {filtered.length === 0 ? (
              <div className="px-3 py-3 text-xs text-center theme-text-muted">
                {lang === 'en' ? 'No matches' : '未找到匹配角色'}
              </div>
            ) : (
              filtered.map((opt) => {
                const isSelected = String(opt.id) === String(value);
                const optName = opt.name || opt.username;
                const optAvatar = getAvatarUrl(opt.avatar, optName);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectOption(opt)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-left text-xs transition-colors ${
                      isSelected ? 'bg-[var(--bg-accent-soft)] theme-accent-strong' : 'theme-dropdown-item'
                    }`}
                  >
                    {optAvatar ? (
                      <div className="relative w-6 h-6 shrink-0">
                        <img
                          src={optAvatar}
                          alt={optName}
                          className="w-6 h-6 rounded-full object-cover border border-[var(--border-subtle)]"
                          onError={createAvatarErrorHandler(optName, optAvatar)}
                        />
                        <div className="hidden absolute inset-0 rounded-full theme-elevated items-center justify-center text-[10px] font-bold theme-accent leading-none">
                          {(optName || '?')[0].toUpperCase()}
                        </div>
                      </div>
                    ) : (
                      <div className="w-6 h-6 shrink-0 rounded-full border border-[var(--border-subtle)] theme-elevated flex items-center justify-center text-[10px] font-bold theme-accent leading-none">
                        {(optName || '?')[0].toUpperCase()}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">
                        {formatSpeakerName(optName, opt.en_name, lang)}
                      </div>
                      {opt.en_name && lang === 'zh' && (
                        <div className="text-[10px] theme-text-muted truncate">{opt.en_name}</div>
                      )}
                    </div>
                    {!opt.is_builtin && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-teal-soft)] theme-teal shrink-0">
                        {lang === 'en' ? 'OC' : '自建'}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default SpeakerSelect;
