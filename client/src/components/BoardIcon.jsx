import { Landmark, Flame, Moon, Store } from 'lucide-react';

export const BoardIcon = ({ iconKey, className = 'w-4 h-4', strokeWidth = 1.75 }) => {
  switch (iconKey) {
    case 'landmark':
      return <Landmark className={className} strokeWidth={strokeWidth} />;
    case 'flame':
      return <Flame className={className} strokeWidth={strokeWidth} />;
    case 'moon':
      return <Moon className={className} strokeWidth={strokeWidth} />;
    case 'store':
      return <Store className={className} strokeWidth={strokeWidth} />;
    default:
      return null;
  }
};

export const BrandCrest = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <rect width="64" height="64" rx="14" fill="var(--bg-elevated)" stroke="var(--accent-gold)" strokeOpacity="0.45" strokeWidth="2" />
    <path d="M32 13L47 32L32 51L17 32L32 13Z" stroke="var(--accent-gold)" strokeWidth="2.6" strokeLinejoin="round" />
    <path d="M32 23L39 32L32 41L25 32L32 23Z" fill="var(--accent-gold)" />
  </svg>
);
