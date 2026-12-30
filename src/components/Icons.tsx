import type { CSSProperties } from 'react';
import type { StopKind } from '../types';

const P: Record<string, string> = {
  map: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Zm0 0v14m6-12v14',
  quest: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7L12 3Z',
  wallet: 'M3 7a2 2 0 0 1 2-2h12v4M3 7v10a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2Zm13 6h.01',
  crew: 'M8 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6 9c0-3.3 2.7-6 6-6s6 2.7 6 6m2-9a3 3 0 1 0 0-6m2 15c0-2.6-1.2-4.6-3-5.6',
  ferry: 'M4 15l1.5-5h13L20 15M7 10V6h10v4M12 3v3M2 19c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0 3-1 4.5 0',
  wave: 'M2 12c1.7 1.3 3.3 1.3 5 0s3.3-1.3 5 0 3.3 1.3 5 0 3.3-1.3 5 0',
  bed: 'M3 18V6m0 8h18v4M3 11h7V9a1 1 0 0 1 1-1h7a3 3 0 0 1 3 3v3',
  ticket: 'M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4V8Zm11-2v12',
  coin: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm3-12.5c-.6-.9-1.7-1.5-3-1.5-1.9 0-3 1-3 2.3 0 3.2 6.2 1.6 6.2 4.9 0 1.3-1.3 2.3-3.2 2.3-1.4 0-2.6-.6-3.2-1.6M12 5.5v1.5m0 10v1.5',
  fuel: 'M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M7 8h4M14 11h2a2 2 0 0 1 2 2v3a1.5 1.5 0 0 0 3 0V9l-3-3',
  food: 'M7 3v8m-3-8v5a3 3 0 0 0 6 0V3M7 11v10m10-18c-2 1.5-3 4-3 7h3v11',
  sight: 'M3 8h3l2-3h8l2 3h3v11H3V8Zm9 9a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  base: 'M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6',
  start: 'M5 21V4m0 0h11l-2 4 2 4H5',
  tag: 'M3 4.5A1.5 1.5 0 0 1 4.5 3H11l10 10-8 8L3 11V4.5Zm4.8 3.3h.01',
  stop: 'M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  nav: 'M3 11 21 3l-8 18-2-8-8-2Z',
  download: 'M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M4 19h16',
  upload: 'M12 15V4m0 0L7.5 8.5M12 4l4.5 4.5M4 19h16',
  edit: 'M4 20h4L19 9l-4-4L4 16v4Zm9-13 4 4',
  trash: 'M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  up: 'M12 19V5m0 0-6 6m6-6 6 6',
  down: 'M12 5v14m0 0-6-6m6 6 6-6',
  play: 'M7 4.5v15l12-7.5-12-7.5Z',
  pause: 'M7 5v14m10-14v14',
  fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  check: 'M5 12.5 10 17l9-10',
  x: 'M6 6l12 12M18 6 6 18',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 4 4',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-5v-5m0-3h.01',
  calendar: 'M4 6h16v14H4V6Zm0 4h16M8 3v5m8-5v5',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v4.5l3 2',
  route: 'M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm12-12a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM6 16V9a3 3 0 0 1 3-3h1m-2 14h7a3 3 0 0 0 3-3V8',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  vote: 'M4 13l4 4 12-12M4 21h16',
  swap: 'M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4m4 4H7',
  bike: 'M5.5 18a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm13 0a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM5.5 14.5 9 9h5l4.5 5.5M14 9l-2-4h-2m4 4 1.5-2H18',
  menu: 'M4 7h16M4 12h16M4 17h16',
  share: 'M8.6 13.5l6.8 4M15.4 6.5l-6.8 4M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm12 7a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  rain: 'M7 15a4 4 0 0 1-.6-8A6 6 0 0 1 18 7.5 3.5 3.5 0 0 1 17.5 15M8 18l-1 2m5-2-1 2m5-2-1 2',
  lock: 'M6 11h12v9H6v-9Zm2 0V8a4 4 0 0 1 8 0v3',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-2.6-11.5A2.7 2.7 0 0 1 12 7.5c1.6 0 2.8 1 2.8 2.4 0 2.1-2.8 2.3-2.8 4.1m0 3h.01',
  compass: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm3.5-12.5-2 5-5 2 2-5 5-2Z',
  skip: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM5.6 5.6l12.8 12.8',
  restore: 'M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4',
  undo: 'M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  sparkle: 'M12 3v4m0 10v4M3 12h4m10 0h4M6 6l2.5 2.5m7 7L18 18M6 18l2.5-2.5m7-7L18 6',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z',
  pin: 'M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Zm0-8.5v-5m-2.5 2.5h5',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0V4Zm0 1.5H4.5V7A3.5 3.5 0 0 0 8 10.5m8-5h3.5V7a3.5 3.5 0 0 1-3.5 3.5M12 13v4m-4 3h8m-5.5-3h3',
  bag: 'M7 8.5a5 5 0 0 1 10 0V20H7V8.5Zm3-4.7V3h4v.8M7 13h10M10.5 13v2.5',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  print: 'M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7v-7Z',
  flame: 'M12 21c-3.9 0-7-2.7-7-6.5 0-3.2 2.3-5.4 4-7.5.5 2 1.6 3 3 3.5C12 7 13 4.5 15 3c.4 3.4 4 5.8 4 11 0 3.8-3.1 7-7 7Z',
  smile: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-3.5-7.5c.9 1.3 2.1 2 3.5 2s2.6-.7 3.5-2M9 9.5h.01M15 9.5h.01',
  castle: 'M4 21V9h2.5V6h2v3h2V6h3v3h2V6h2v3H20v12H4Zm6 0v-4a2 2 0 0 1 4 0v4',
  mountain: 'M2.5 20 9 8.5l3.8 6.5 2.4-3.8L21.5 20h-19ZM7.3 11.5 9 13l1.3-1.3',
  photo: 'M4 5h16v14H4V5Zm0 11 4.5-4.5 3.5 3.5 2.5-2.5L20 18M15.5 9.5h.01',
  plug: 'M9 3v5m6-5v5M6 8h12v3a6 6 0 0 1-12 0V8Zm6 9v4',
  shuffle: 'M4 7h3.5c4 0 5 10 9 10H20m0 0-2.5-2.5M20 17l-2.5 2.5M4 17h3.5c1.4 0 2.4-1.2 3.2-2.7M20 7h-3.5c-1.4 0-2.4 1.2-3.2 2.7M20 7l-2.5-2.5M20 7l-2.5 2.5',
  tent: 'M3 20 12 4l9 16H3Zm9 0-3-6m3 6 3-6M12 4v2',
  warn: 'M12 3.5 2.5 20h19L12 3.5ZM12 10v4.5m0 2.8v.2',
  split: 'M12 3v18M7 8l-4 4 4 4M3 12h6m8-4 4 4-4 4m4-4h-6',
  filter: 'M4 5h16l-6 7.5V18l-4 2v-7.5L4 5Z',
  grip: 'M9 5.5h.01M15 5.5h.01M9 12h.01M15 12h.01M9 18.5h.01M15 18.5h.01',
  scissors: 'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm0 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm2.1-13.1L20 19M8.1 16.1 20 5',
  layers: 'M12 3 3 8l9 5 9-5-9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5',
};

export type IconName = keyof typeof P;

export function Icon({ name, size = 18, stroke = 2, style, className, fill }: { name: IconName; size?: number; stroke?: number; style?: CSSProperties; className?: string; fill?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill ?? 'none'}
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      style={{ flex: 'none', ...style }}
    >
      <path d={P[name]} />
    </svg>
  );
}

export const kindIcon: Record<StopKind, IconName> = {
  start: 'start',
  stop: 'stop',
  fuel: 'fuel',
  food: 'food',
  ferry: 'ferry',
  base: 'base',
  sight: 'sight',
};

export function Thistle({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <path d="M20 37V24" stroke="#2F7D4F" strokeWidth="3" strokeLinecap="round" />
      <path d="M20 31c-3-1-6-3.5-7-6.5 3 .2 5.6 1.8 7 4.5M20 30c3-1 6-3.5 7-6.5-3 .2-5.6 1.8-7 4.5" fill="#8DC63F" stroke="#14213D" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12.5 19.5c0-4.5 3.4-7 7.5-7s7.5 2.5 7.5 7c0 2.6-3.4 4.6-7.5 4.6s-7.5-2-7.5-4.6Z" fill="#8DC63F" stroke="#14213D" strokeWidth="2" />
      <path d="M15 19l2.5 2.5M20 18.5v3.5M25 19l-2.5 2.5" stroke="#14213D" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M13 13.5 11 4.5M16.5 12.5 15.5 3M20 12.2V2.5M23.5 12.5 24.5 3M27 13.5 29 4.5" stroke="#B79AD3" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M13 13.5 11 4.5M16.5 12.5 15.5 3M20 12.2V2.5M23.5 12.5 24.5 3M27 13.5 29 4.5" stroke="#7B4FA0" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function Nessie({ size = 44, style }: { size?: number; style?: CSSProperties }) {
  return (
    <svg width={size} height={size * 0.62} viewBox="0 0 64 40" aria-hidden="true" style={style}>
      <path d="M2 34c4 0 4-3 8-3s4 3 8 3 4-3 8-3 4 3 8 3 4-3 8-3 4 3 8 3 4-3 8-3 4 3 4 3" fill="none" stroke="#5B8FC7" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M14 31c0-6 4-9 8-9s6 3 6 9" fill="#3FA06A" stroke="#14213D" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M31 31c0-5 3-7.5 6-7.5s5 2.5 5 7.5" fill="#3FA06A" stroke="#14213D" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M44 31V14c0-5 3-8 7-8s6.5 2.6 6.5 6c0 2.3-1.6 3.6-3.5 3.6H51V31" fill="#3FA06A" stroke="#14213D" strokeWidth="2.2" strokeLinejoin="round" />
      <circle cx="53" cy="10.5" r="1.6" fill="#14213D" />
      <path d="M47 6.5 46 3m4 3V2.5" stroke="#14213D" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M19 26.5c1.2-.8 2.6-.8 3.8 0M34.5 27c1-.6 2-.6 3 0" stroke="#14213D" strokeWidth="1.3" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function FlagUK({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size * 0.6} viewBox="0 0 60 36" aria-hidden="true">
      <clipPath id="ukc">
        <rect width="60" height="36" rx="4" />
      </clipPath>
      <g clipPath="url(#ukc)">
        <rect width="60" height="36" fill="#012169" />
        <path d="M0 0l60 36M60 0 0 36" stroke="#fff" strokeWidth="7.2" />
        <path d="M0 0l60 36M60 0 0 36" stroke="#C8102E" strokeWidth="2.6" />
        <path d="M30 0v36M0 18h60" stroke="#fff" strokeWidth="12" />
        <path d="M30 0v36M0 18h60" stroke="#C8102E" strokeWidth="7" />
      </g>
    </svg>
  );
}

export function FlagDE({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size * 0.6} viewBox="0 0 60 36" aria-hidden="true">
      <clipPath id="dec">
        <rect width="60" height="36" rx="4" />
      </clipPath>
      <g clipPath="url(#dec)">
        <rect width="60" height="12" fill="#000" />
        <rect y="12" width="60" height="12" fill="#DD0000" />
        <rect y="24" width="60" height="12" fill="#FFCE00" />
      </g>
    </svg>
  );
}

/** Little illustrations for the main quests. */
export function QuestArt({ id }: { id: string }) {
  if (id === 'skye')
    return (
      <svg viewBox="0 0 120 70" aria-hidden="true">
        <rect width="120" height="70" fill="#CFE3F2" />
        <path d="M0 52 22 30l12 10 18-24 16 18 10-8 18 16 24-6v34H0Z" fill="#6E8F7A" stroke="#14213D" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M44 27l8-11 6 7-5 2-4-3-5 5Z" fill="#fff" />
        <path d="M0 58c10-3 20-3 30 0s20 3 30 0 20-3 30 0 20 3 30 0v12H0Z" fill="#5B8FC7" />
        <circle cx="98" cy="16" r="7" fill="#F5C542" stroke="#14213D" strokeWidth="2" />
      </svg>
    );
  if (id === 'glenfinnan')
    return (
      <svg viewBox="0 0 120 70" aria-hidden="true">
        <rect width="120" height="70" fill="#D9EAD3" />
        <path d="M0 40c20-8 40-10 60-6s40 2 60-6v42H0Z" fill="#8DB580" />
        <path d="M4 34h112v6H4Z" fill="#C9A27E" stroke="#14213D" strokeWidth="2" />
        {[10, 30, 50, 70, 90].map((x) => (
          <path key={x} d={`M${x} 40v30h4V48a6 6 0 0 1 12 0v22h4V40`} fill="#C9A27E" stroke="#14213D" strokeWidth="2" />
        ))}
        <path d="M62 34V22h22v12M84 26h12v8M66 22v-6h6v6" fill="#B22234" stroke="#14213D" strokeWidth="2" strokeLinejoin="round" />
        <path d="M68 14c-2-4 2-6 0-10M74 12c2-3 6-3 8-6" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" />
      </svg>
    );
  return (
    <svg viewBox="0 0 120 70" aria-hidden="true">
      <rect width="120" height="70" fill="#CFE3F2" />
      <path d="M0 30 18 18l14 8 18-12 20 12 16-8 34 14v8H0Z" fill="#7C9D74" stroke="#14213D" strokeWidth="2" strokeLinejoin="round" />
      <rect y="36" width="120" height="34" fill="#4A7DB5" />
      <path d="M30 52c0-7 4-10 8-10s6 3 6 10M50 52c0-5 3-7 5-7s4 2 4 7" fill="#3FA06A" stroke="#14213D" strokeWidth="2" />
      <path d="M62 52V36c0-5 3-8 6-8s6 2.6 6 6c0 2-1.4 3.4-3.2 3.4H68V52" fill="#3FA06A" stroke="#14213D" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="70" cy="32" r="1.3" fill="#14213D" />
      <path d="M22 54c4 2 8 2 12 0s8-2 12 0 8 2 12 0 8-2 12 0" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".7" />
    </svg>
  );
}

/**
 * A motorcycle helmet in the rider's colour (side view, visor to the right), with the rider's initials or number.
 * Used everywhere a rider appears.
 */
export function Helmet({ color, label, size = 32 }: { color: string; label?: string; size?: number }) {
  const showLabel = !!label && size >= 22;
  return (
    <svg width={size * 1.2} height={size} viewBox="0 0 48 40" aria-hidden="true" style={{ flex: 'none', display: 'block' }}>
      <path d="M4 26C4 13 13 4 25 4c11 0 19 8 19 18v8c0 3.5-2.5 6-6 6H10c-3.5 0-6-4-6-10Z" fill={color} stroke="#14213D" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M8.5 18.5C11 11 17 7 24 6.6" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M25 14h16.5c1.5 0 2.5 1.2 2.5 2.8V23c0 1.5-1.2 2.5-2.7 2.5H28c-2 0-3.5-1.5-3.5-3.5v-7c0-.6.3-1 .5-1Z" fill="#1E2A44" stroke="#14213D" strokeWidth="2" strokeLinejoin="round" />
      <path d="M28.5 17.3h9" stroke="#fff" strokeOpacity=".6" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M35 30.5h6" stroke="#14213D" strokeWidth="1.8" strokeLinecap="round" opacity=".6" />
      <path d="M6.6 31.5c1 2.7 2.2 4.5 3.4 4.5h28c3 0 5.3-1.9 5.9-4.5Z" fill="#14213D" opacity=".28" />
      {showLabel && (
        <text x="15" y="27.5" textAnchor="middle" fontFamily="Rubik, system-ui, sans-serif" fontWeight="700" fontSize={label!.length > 2 ? 9 : 12} fill="#fff" stroke="#14213D" strokeWidth=".6" paintOrder="stroke">
          {label}
        </text>
      )}
    </svg>
  );
}
