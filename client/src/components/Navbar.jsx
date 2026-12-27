import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useState, useEffect, useRef } from 'react';
import {
  Menu,
  X,
  Users,
  HelpCircle,
  Sun,
  Moon,
  Plus,
  LogOut,
  Settings,
  ChevronDown,
  Languages,
} from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import { useLanguage } from '../contexts/LanguageContext';
import { CATEGORIES, MAIN_BOARD_KEYS, getCategoryLabel } from '../utils/constants';
import { BrandWordmark } from './BoardIcon';

const Navbar = ({ creator, onLogout, onOpenCast, onOpenGuide }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const { lang, toggleLang, t } = useLanguage();

  const [hoveredBoard, setHoveredBoard] = useState(null);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const hoverTimeoutRef = useRef(null);
  const accountMenuRef = useRef(null);
  const accountTriggerRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(e.target) &&
        !accountTriggerRef.current?.contains(e.target)
      ) {
        setShowAccountMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const searchParams = new URLSearchParams(location.search);
  const activeCategory = searchParams.get('category') || '';

  const isBoardActive = (boardKey) => {
    if (!activeCategory) return false;
    return activeCategory === boardKey || activeCategory.startsWith(`${boardKey}_`);
  };

  const handleEnter = (key) => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    setHoveredBoard(key);
  };

  const handleLeave = () => {
    hoverTimeoutRef.current = setTimeout(() => setHoveredBoard(null), 160);
  };

  const handleBrandClick = (e) => {
    e.preventDefault();
    setShowMobileMenu(false);
    navigate('/');
  };

  return (
    <nav className="theme-nav sticky top-0 z-40 border-b-2 border-[#C9AA71] shadow-lg">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-5 h-16 flex items-center justify-between gap-2">
        {/* Left: Mobile toggle + Brand + Boards */}
        <div className="flex items-center gap-2 sm:gap-8 min-w-0">
          <button
            type="button"
            onClick={() => setShowMobileMenu((v) => !v)}
            className="lg:hidden p-1.5 rounded-lg theme-nav-util"
            aria-label="Menu"
          >
            {showMobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <Link to="/" onClick={handleBrandClick} className="group flex items-center shrink-0 py-0.5">
            <BrandWordmark lang={lang} />
          </Link>

          {/* Desktop board dropdowns */}
          <div className="hidden lg:flex items-center gap-1">
            {MAIN_BOARD_KEYS.map((boardKey) => {
              const board = CATEGORIES[boardKey];
              const active = isBoardActive(boardKey);
              return (
                <div
                  key={boardKey}
                  className="relative"
                  onMouseEnter={() => handleEnter(boardKey)}
                  onMouseLeave={handleLeave}
                >
                  <Link
                    to={`/?category=${boardKey}`}
                    className={`flex items-center px-3.5 py-1.5 rounded-lg text-[16.5px] font-semibold tracking-[0.04em] transition-colors ${
                      active
                        ? 'theme-accent-strong bg-[var(--bg-accent-soft)]'
                        : 'theme-text-secondary hover:bg-[var(--bg-accent-soft)] hover:text-[var(--accent-gold-strong)]'
                    }`}
                  >
                    <span>{lang === 'en' ? board.enName : board.name}</span>
                  </Link>

                  {hoveredBoard === boardKey && (
                    <div className="absolute left-0 top-full pt-1.5 z-50">
                      <div className="w-44 rounded-lg border theme-dropdown overflow-hidden">
                        {board.subcategories.map((subKey) => {
                          const subActive = activeCategory === subKey;
                          return (
                            <Link
                              key={subKey}
                              to={`/?category=${subKey}`}
                              onClick={() => setHoveredBoard(null)}
                              className={`block px-4 py-2.5 text-sm transition-colors ${
                                subActive ? 'theme-accent-strong bg-[var(--bg-accent-soft)]' : 'theme-dropdown-item'
                              }`}
                            >
                              {getCategoryLabel(subKey, lang)}
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Utilities + Studio Action + Auth */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="flex items-center gap-0.5 sm:gap-1">
            <button
              type="button"
              onClick={onOpenCast}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-medium theme-nav-util"
              title={t('cast')}
            >
              <Users className="w-4 h-4" strokeWidth={1.75} />
              <span className="hidden md:inline">{t('cast')}</span>
            </button>

            <button
              type="button"
              onClick={onOpenGuide}
              className="p-1.5 sm:p-2 rounded-lg theme-nav-util"
              title={t('guide')}
              aria-label={t('guide')}
            >
              <HelpCircle className="w-4 h-4" strokeWidth={1.75} />
            </button>

            <button
              type="button"
              onClick={toggleLang}
              className="hidden sm:flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold theme-nav-util"
              title="Switch Language"
            >
              <Languages className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{lang === 'zh' ? 'EN' : '中'}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="hidden sm:flex p-2 rounded-lg theme-nav-util"
              title={theme === 'dark' ? t('themeLight') : t('themeDark')}
              aria-label={theme === 'dark' ? t('themeLight') : t('themeDark')}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" strokeWidth={1.75} /> : <Moon className="w-4 h-4" strokeWidth={1.75} />}
            </button>
          </div>

          <div className="hidden sm:block h-5 w-px bg-[var(--border-subtle)] mx-1" aria-hidden="true" />

          <Link
            to="/studio/new"
            className="flex items-center gap-1.5 h-8 px-2.5 sm:px-3.5 rounded-lg text-sm font-semibold whitespace-nowrap theme-btn-primary"
          >
            <Plus className="w-4 h-4 shrink-0" strokeWidth={2.2} />
            <span className="hidden sm:inline">{t('newThread')}</span>
          </Link>

          {creator ? (
            <div className="relative">
              <button
                ref={accountTriggerRef}
                type="button"
                onClick={() => setShowAccountMenu((v) => !v)}
                className="account-trigger flex items-center gap-1.5"
              >
                {creator.avatar ? (
                  <img
                    src={creator.avatar}
                    alt={creator.display_name}
                    className="w-7 h-7 md:w-6 md:h-6 rounded-full object-cover border border-[#C9AA71]"
                  />
                ) : (
                  <span className="w-7 h-7 md:w-6 md:h-6 rounded-full border border-[#C9AA71] flex items-center justify-center text-xs font-bold bg-[var(--bg-accent-soft)] theme-accent">
                    {(creator.display_name || creator.username || '?')[0].toUpperCase()}
                  </span>
                )}
                <span className="hidden md:inline text-sm max-w-[110px] truncate">
                  {creator.display_name || creator.username}
                </span>
                <ChevronDown className="w-3.5 h-3.5 hidden md:inline theme-text-muted" />
              </button>

              {showAccountMenu && (
                <div
                  ref={accountMenuRef}
                  className="absolute right-0 top-full mt-1.5 w-48 rounded-lg border theme-dropdown py-1.5 z-50"
                >
                  <div className="px-3.5 py-2 border-b theme-divider">
                    <div className="text-sm font-semibold theme-text-primary truncate">{creator.display_name}</div>
                    <div className="text-xs theme-text-muted truncate">@{creator.username}</div>
                  </div>
                  <Link
                    to="/profile"
                    onClick={() => setShowAccountMenu(false)}
                    className="flex items-center gap-2 px-3.5 py-2 text-sm theme-dropdown-item"
                  >
                    <Settings className="w-4 h-4" strokeWidth={1.75} />
                    <span>{t('account')}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAccountMenu(false);
                      onLogout();
                    }}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-sm theme-dropdown-item hover:text-[var(--accent-danger)] border-t theme-divider mt-1 pt-2"
                  >
                    <LogOut className="w-4 h-4" strokeWidth={1.75} />
                    <span>{t('signOut')}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center h-8 px-3 rounded-lg text-sm font-medium whitespace-nowrap theme-btn-ghost"
            >
              {t('signIn')}
            </Link>
          )}
        </div>
      </div>

      {/* Mobile Board Drawer */}
      {showMobileMenu && (
        <>
          <div className="fixed inset-0 bg-black/55 backdrop-blur-xs z-40 lg:hidden" onClick={() => setShowMobileMenu(false)} />
          <div className="fixed inset-y-0 left-0 w-72 border-r theme-dropdown z-50 lg:hidden flex flex-col">
            <div className="h-16 px-4 border-b theme-divider flex items-center justify-between shrink-0">
              <Link to="/" onClick={handleBrandClick} className="group flex items-center py-0.5">
                <BrandWordmark lang={lang} />
              </Link>
              <button
                type="button"
                onClick={() => setShowMobileMenu(false)}
                className="p-1.5 rounded-lg theme-nav-util"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="grid grid-cols-2 gap-2 pb-3 border-b theme-divider">
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileMenu(false);
                    onOpenCast();
                  }}
                  className="h-9 flex items-center justify-center gap-1.5 px-2.5 rounded-md text-xs font-medium whitespace-nowrap theme-btn-ghost"
                >
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('cast')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileMenu(false);
                    onOpenGuide();
                  }}
                  className="h-9 flex items-center justify-center gap-1.5 px-2.5 rounded-md text-xs font-medium whitespace-nowrap theme-btn-ghost"
                >
                  <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('guide')}</span>
                </button>
                <button
                  type="button"
                  onClick={toggleLang}
                  className="h-9 flex items-center justify-center gap-1.5 px-2.5 rounded-md text-xs font-medium whitespace-nowrap theme-btn-ghost"
                >
                  <Languages className="w-3.5 h-3.5 shrink-0" />
                  <span>{lang === 'zh' ? 'English' : '中文'}</span>
                </button>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="h-9 flex items-center justify-center gap-1.5 px-2.5 rounded-md text-xs font-medium whitespace-nowrap theme-btn-ghost"
                >
                  {theme === 'dark' ? <Sun className="w-3.5 h-3.5 shrink-0" /> : <Moon className="w-3.5 h-3.5 shrink-0" />}
                  <span>{theme === 'dark' ? (lang === 'en' ? 'Light' : '浅色') : (lang === 'en' ? 'Dark' : '深色')}</span>
                </button>
              </div>

              <Link
                to="/"
                onClick={() => setShowMobileMenu(false)}
                className={`block px-3 py-2 rounded-md text-sm font-medium ${
                  !activeCategory ? 'theme-accent-strong bg-[var(--bg-accent-soft)]' : 'theme-dropdown-item'
                }`}
              >
                {t('allBoards')}
              </Link>

              {MAIN_BOARD_KEYS.map((boardKey) => {
                const board = CATEGORIES[boardKey];
                return (
                  <div key={boardKey} className="space-y-1">
                    <Link
                      to={`/?category=${boardKey}`}
                      onClick={() => setShowMobileMenu(false)}
                      className={`flex items-center px-3 py-2 rounded-md text-base font-semibold tracking-[0.03em] ${
                        activeCategory === boardKey ? 'theme-accent-strong bg-[var(--bg-accent-soft)]' : 'theme-text-primary'
                      }`}
                    >
                      <span>{lang === 'en' ? board.enName : board.name}</span>
                    </Link>
                    <div className="pl-7 space-y-0.5">
                      {board.subcategories.map((subKey) => (
                        <Link
                          key={subKey}
                          to={`/?category=${subKey}`}
                          onClick={() => setShowMobileMenu(false)}
                          className={`block px-3 py-1.5 rounded-md text-sm ${
                            activeCategory === subKey ? 'theme-accent-strong bg-[var(--bg-accent-soft)]' : 'theme-text-secondary hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {getCategoryLabel(subKey, lang)}
                        </Link>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </nav>
  );
};

export default Navbar;
