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

export const BrandRule = ({ className = 'w-full h-[5px] mt-1' }) => (
  <svg viewBox="0 0 180 6" className={className} preserveAspectRatio="none" aria-hidden="true">
    <path d="M2 3 L80 2.4 L80 3.6 Z" fill="currentColor" />
    <path d="M90 0.8 L92.8 3 L90 5.2 L87.2 3 Z" fill="currentColor" />
    <path d="M178 3 L100 2.4 L100 3.6 Z" fill="currentColor" />
  </svg>
);

export const BrandWordmark = ({ lang = 'zh', size = 'md' }) => {
  const isEn = lang === 'en';
  const isLg = size === 'lg';

  const titleClass = isEn
    ? `brand-font-en leading-none tracking-[0.1em] ${isLg ? 'text-[20px] sm:text-[23px]' : 'text-[15px] sm:text-[20px]'}`
    : `brand-font-zh leading-none tracking-[0.09em] ${isLg ? 'text-[26px] sm:text-[30px]' : 'text-[20px] sm:text-[26px]'}`;

  return (
    <span className="inline-flex flex-col items-center brand-wordmark-text select-none group-hover:opacity-85 transition-opacity duration-150">
      <span className={titleClass}>
        {isEn ? 'BANDLE FOREST' : '班德尔密林'}
      </span>
      <BrandRule className="w-full h-[5px] mt-1 opacity-90" />
    </span>
  );
};
