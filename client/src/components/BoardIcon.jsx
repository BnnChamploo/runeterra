import { useId } from 'react';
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

export const BrandWordmark = ({ lang = 'zh', size = 'md' }) => {
  const uid = useId();
  const goldGradId = `${uid}-gold`;
  const gemGradId = `${uid}-gem`;
  const isEn = lang === 'en';
  const isLg = size === 'lg';

  const emblemSize = isLg ? 'w-7 h-8' : 'w-6 h-7';
  const titleClass = isEn
    ? `brand-font-en brand-wordmark-text leading-none tracking-[0.1em] ${isLg ? 'text-[20px] sm:text-[23px]' : 'text-[16px] sm:text-[20px]'}`
    : `brand-font-zh brand-wordmark-text leading-none tracking-[0.09em] ${isLg ? 'text-[26px] sm:text-[30px]' : 'text-[22px] sm:text-[26px]'}`;

  return (
    <span className="inline-flex items-center gap-2 select-none group-hover:brightness-110 transition-all duration-200">
      <svg viewBox="0 0 28 34" fill="none" className={`${emblemSize} shrink-0`} aria-hidden="true">
        <defs>
          <linearGradient id={goldGradId} x1="0" y1="0" x2="0" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F5E3BE" />
            <stop offset="50%" stopColor="#C9AA71" />
            <stop offset="100%" stopColor="#8F6B2D" />
          </linearGradient>
          <linearGradient id={gemGradId} x1="14" y1="12" x2="14" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#A798F9" />
            <stop offset="100%" stopColor="#7B68EE" />
          </linearGradient>
        </defs>
        <path d="M1.5 17 L6 14 L4.8 17 L6 20 Z" fill={`url(#${goldGradId})`} />
        <path d="M26.5 17 L22 14 L23.2 17 L22 20 Z" fill={`url(#${goldGradId})`} />
        <path
          d="M14 1.5 L21.5 17 L14 32.5 L6.5 17 Z"
          stroke={`url(#${goldGradId})`}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M14 6.5 L18.5 17 L14 27.5 L9.5 17 Z"
          stroke={`url(#${goldGradId})`}
          strokeWidth="1"
          strokeLinejoin="round"
        />
        <path d="M14 12 L16.4 17 L14 22 L11.6 17 Z" fill={`url(#${gemGradId})`} />
        <circle cx="14" cy="17" r="0.9" fill="#FFF7E2" />
      </svg>

      <span className="inline-flex flex-col items-center">
        <span className={titleClass}>
          {isEn ? 'BANDLE FOREST' : '班德尔密林'}
        </span>
        <svg viewBox="0 0 180 6" className="w-full h-[5px] mt-1" preserveAspectRatio="none" aria-hidden="true">
          <path d="M2 3 L78 2.35 L78 3.65 Z" fill={`url(#${goldGradId})`} />
          <circle cx="83" cy="3" r="1" fill="#7B68EE" />
          <path d="M90 0.5 L93.2 3 L90 5.5 L86.8 3 Z" fill={`url(#${goldGradId})`} />
          <circle cx="97" cy="3" r="1" fill="#7B68EE" />
          <path d="M178 3 L102 2.35 L102 3.65 Z" fill={`url(#${goldGradId})`} />
        </svg>
      </span>
    </span>
  );
};
