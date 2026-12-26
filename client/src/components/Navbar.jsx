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
import { BoardIcon, BrandCrest } from './BoardIcon';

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
    <nav className="theme-nav sticky top-0 z-40 border-b backdrop-blur-sm">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-5 h-14 flex items-center justify-between gap-2">
        {/* Left: Mobile toggle + Brand + Boards */}
        <div className="flex items-center gap-2 sm:gap-5 min-w-0">
          <button
            type="button"
            onClick={() => setShowMobileMenu((v) => !v)}
            className="lg:hidden p-1.5 rounded-md theme-btn-ghost"
            aria-label="Menu"
          >
            {showMobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <Link to="/" onClick={handleBrandClick} className="flex items-center gap-2.5 shrink-0">
            <BrandCrest className="w-7 h-7" />
            <div className="flex items-baseline gap-2">
              <span className="text-base sm:text-lg font-bold tracking-wide font-display theme-accent">
                {t('brandName')}
              </span>
              <span className="hidden xl:inline text-xs uppercase tracking-widest theme-text-muted">
                {t('brandSub')}
              </span>
            </div>
          </Link>

          {/* Desktop board dropdowns */}
          <div className="hidden lg:flex items-center gap-0.5">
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
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                      active ? 'theme-accent-strong bg-[var(--bg-accent-soft)]' : 'theme-text-secondary hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <BoardIcon iconKey={board.icon} className="w-3.5 h-3.5" />
                    <span>{lang === 'en' ? board.enName : board.name}</span>
                  </Link>

                  {hoveredBoard === boardKey && (
                    <div className="absolute left-0 top-full pt-1.5 z-50">
                      <div className="w-48 rounded-lg border theme-dropdown py-1.5">
                        {board.subcategories.map((subKey) => {
                          const subActive = activeCategory === subKey;
                          return (
                            <Link
                              key={subKey}
                              to={`/?category=${subKey}`}
                              onClick={() => setHoveredBoard(null)}
                              className={`flex items-center gap-2 px-3.5 py-2 text-sm transition-colors ${
                                subActive ? 'theme-accent-strong bg-[var(--bg-accent-soft)]' : 'theme-dropdown-item'
                              }`}
                            >
                              <span
                                className="w-1.5 h-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: subActive ? 'var(--accent-gold)' : 'var(--text-muted)' }}
                              />
                              <span>{getCategoryLabel(subKey, lang)}</span>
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
          <button
            type="button"
            onClick={onOpenCast}
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-sm theme-btn-ghost"
            title={t('cast')}
          >
            <Users className="w-4 h-4" strokeWidth={1.75} />
            <span className="hidden md:inline">{t('cast')}</span>
          </button>

          <button
            type="button"
            onClick={onOpenGuide}
            className="p-1.5 rounded-md theme-btn-ghost"
            title={t('guide')}
            aria-label={t('guide')}
          >
            <HelpCircle className="w-4 h-4" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={toggleLang}
            className="flex items-center gap-1 px-2 py-1.5 rounded-md text-xs font-semibold theme-btn-ghost"
            title="Switch Language"
          >
            <Languages className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>{lang === 'zh' ? 'EN' : '中'}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="p-1.5 rounded-md theme-btn-ghost"
            title={theme === 'dark' ? t('themeLight') : t('themeDark')}
            aria-label={theme === 'dark' ? t('themeLight') : t('themeDark')}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" strokeWidth={1.75} /> : <Moon className="w-4 h-4" strokeWidth={1.75} />}
          </button>

          <Link
            to="/studio/new"
            className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-md text-sm font-semibold theme-btn-primary"
          >
            <Plus className="w-4 h-4" strokeWidth={2.2} />
            <span className="hidden sm:inline">{t('newThread')}</span>
          </Link>

          {creator ? (
            <div className="relative">
              <button
                ref={accountTriggerRef}
                type="button"
                onClick={() => setShowAccountMenu((v) => !v)}
                className="flex items-center gap-1.5 pl-1.5 pr-2 py-1 rounded-md theme-btn-ghost"
              >
                {creator.avatar ? (
                  <img
                    src={creator.avatar}
                    alt={creator.display_name}
                    className="w-6 h-6 rounded-full object-cover border theme-border"
                  />
                ) : (
                  <span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold bg-[var(--bg-accent-soft)] theme-accent">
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
                      onOpenCast();
                    }}
                    className="w-full sm:hidden flex items-center gap-2 px-3.5 py-2 text-sm theme-dropdown-item"
                  >
                    <Users className="w-4 h-4" strokeWidth={1.75} />
                    <span>{t('cast')}</span>
                  </button>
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
              className="px-2.5 sm:px-3 py-1.5 rounded-md text-sm font-medium theme-btn-ghost"
            >
              {t('signIn')}
            </Link>
          )}
        </div>
      </div>

      {/* Mobile Board Drawer */}
      {showMobileMenu && (
        <>
          <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setShowMobileMenu(false)} />
          <div className="fixed left-0 top-14 bottom-0 w-72 border-r theme-dropdown z-50 lg:hidden overflow-y-auto p-4 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b theme-divider">
              <button
                type="button"
                onClick={() => {
                  setShowMobileMenu(false);
                  onOpenCast();
                }}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-sm theme-btn-ghost"
              >
                <Users className="w-4 h-4" />
                <span>{t('cast')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMobileMenu(false);
                  onOpenGuide();
                }}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-sm theme-btn-ghost"
              >
                <HelpCircle className="w-4 h-4" />
                <span>{t('guide')}</span>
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
                    className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm font-semibold ${
                      activeCategory === boardKey ? 'theme-accent-strong bg-[var(--bg-accent-soft)]' : 'theme-text-primary'
                    }`}
                  >
                    <BoardIcon iconKey={board.icon} className="w-4 h-4 theme-accent" />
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
        </>
      )}
    </nav>
  );
};

export default Navbar;
