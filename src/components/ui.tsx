import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Rider } from '../types';
import { useStore } from '../store';
import { Helmet, Icon } from './Icons';

export function initials(name: string): string {
  const m = name.trim().match(/^(?:rider|fahrer(?:in)?)\s*(\d+)$/i);
  if (m) return m[1];
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function RiderToken({ rider, size = 30, ring, faded, onClick, title }: { rider?: Rider; size?: number; ring?: boolean; faded?: boolean; onClick?: () => void; title?: string }) {
  const { rn } = useStore();
  const label = title ?? (rider ? rn(rider) : '');
  const inner = rider ? (
    <Helmet color={rider.color} label={initials(rider.name)} size={size} />
  ) : (
    <span className="helmet-empty" style={{ width: size * 1.2, height: size }}>
      <Icon name="plus" size={Math.round(size * 0.5)} />
    </span>
  );
  const cls = 'token' + (ring ? ' token-ring' : '') + (faded ? ' token-faded' : '') + (onClick ? ' token-btn' : '');
  if (onClick)
    return (
      <button type="button" className={cls} onClick={onClick} title={label} aria-label={label} aria-pressed={ring}>
        {inner}
      </button>
    );
  return (
    <span className={cls} title={label} aria-label={label || undefined} role={label ? 'img' : undefined}>
      {inner}
    </span>
  );
}

export function TokenRow({ riders, ids, max = 8, size = 24 }: { riders: Rider[]; ids: string[]; max?: number; size?: number }) {
  const list = ids.map((id) => riders.find((r) => r.id === id)).filter(Boolean) as Rider[];
  const shown = list.slice(0, max);
  return (
    <span className="token-row">
      {shown.map((r) => (
        <RiderToken key={r.id} rider={r} size={size} />
      ))}
      {list.length > max && <span className="token-more">+{list.length - max}</span>}
    </span>
  );
}

export function Modal({ title, onClose, children, wide, className }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; className?: string }) {
  const { t } = useStore();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    ref.current?.querySelector<HTMLElement>('input, select, textarea, button')?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal card' + (wide ? ' modal-wide' : '') + (className ? ' ' + className : '')} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t('close')}>
            <Icon name="x" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export interface Place {
  name: string;
  sub: string;
  lat: number;
  lon: number;
}

/** Free place search via Photon (komoot, OpenStreetMap data, no key), biased towards Scotland. */
export function PlaceSearch({ onPick, placeholder, autoFocus }: { onPick: (p: Place) => void; placeholder?: string; autoFocus?: boolean }) {
  const { lang, t } = useStore();
  const [q, setQ] = useState('');
  const [res, setRes] = useState<Place[]>([]);
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');

  useEffect(() => {
    if (q.trim().length < 3) {
      setRes([]);
      setState('idle');
      return;
    }
    const ctl = new AbortController();
    const timer = setTimeout(async () => {
      setState('loading');
      try {
        const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q.trim())}&limit=6&lang=${lang}&lat=56.8&lon=-4.6`;
        const r = await fetch(url, { signal: ctl.signal });
        const j = await r.json();
        type F = { geometry: { coordinates: [number, number] }; properties: Record<string, string> };
        setRes(
          (j.features as F[]).map((f) => {
            const p = f.properties;
            const sub = [p.city || p.county || p.state, p.country].filter((x) => x && x !== p.name).join(', ');
            // An address has no name of its own: "Station Road 5" then.
            const street = p.street ? (p.housenumber ? `${p.street} ${p.housenumber}` : p.street) : '';
            return { name: p.name || street || q, sub, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] };
          }),
        );
        setState('idle');
      } catch {
        if (!ctl.signal.aborted) setState('error');
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [q, lang]);

  return (
    <div className="place-search">
      <label className="search-field">
        <Icon name="search" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder ?? t('search.placeholder')} autoFocus={autoFocus} aria-label={placeholder ?? t('search.placeholder')} />
      </label>
      {state === 'loading' && <div className="muted small pad-s">{t('search.loading')}</div>}
      {state === 'error' && <div className="muted small pad-s">{t('search.error')}</div>}
      {res.length > 0 && (
        <ul className="search-results">
          {res.map((p, i) => (
            <li key={i}>
              <button
                type="button"
                onClick={() => {
                  onPick(p);
                  setQ('');
                  setRes([]);
                }}
              >
                <Icon name="stop" size={16} />
                <span>
                  <b>{p.name}</b>
                  {p.sub && <span className="muted"> · {p.sub}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Stamp({ status }: { status: 'open' | 'deposit' | 'booked' | 'optional' }) {
  const { t } = useStore();
  return <span className={'stamp stamp-' + status}>{t(('status.' + status) as 'status.open')}</span>;
}

/** Only http(s) links are rendered as links (user-entered text never becomes a javascript: URL). */
export function safeUrl(u?: string): string | undefined {
  return u && /^https?:\/\//i.test(u.trim()) ? u.trim() : undefined;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

/** The crew's riding limit per day; changing it updates every warning at once. */
export function KmLimitField({ compact }: { compact?: boolean }) {
  const { trip, update, t } = useStore();
  const value = trip.maxKm ?? 270;
  return (
    <label className={'limit-field' + (compact ? ' compact' : '')}>
      <span>{t('limit.label')}</span>
      <input
        type="number"
        min={0}
        max={1500}
        step={10}
        value={value}
        onChange={(e) => {
          const v = Math.round(Number(e.target.value));
          if (Number.isFinite(v) && v >= 0) update((d) => void (d.maxKm = v));
        }}
      />
      <span>{t('limit.unit')}</span>
    </label>
  );
}

/** A small panel under a button (rendered on top of everything, so scrolling strips do not cut it off). */
export function Popover({ anchor, onClose, label, width = 330, children }: { anchor: HTMLElement | null; onClose: () => void; label: string; width?: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<CSSProperties | null>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useLayoutEffect(() => {
    const place = () => {
      if (!anchor) return;
      const r = anchor.getBoundingClientRect();
      const w = Math.min(width, window.innerWidth - 16);
      const left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
      const below = window.innerHeight - r.bottom - 14;
      if (below < 280 && r.top > below) setPos({ left, width: w, bottom: window.innerHeight - r.top + 6, maxHeight: r.top - 14 });
      else setPos({ left, width: w, top: r.bottom + 6, maxHeight: below });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [anchor, width]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    const onDown = (e: PointerEvent) => {
      const el = e.target as Node;
      if (!ref.current?.contains(el) && !anchor?.contains(el)) close.current();
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [anchor]);
  if (!pos) return null;
  return createPortal(
    <div className="popover card" role="dialog" aria-label={label} ref={ref} style={pos}>
      {children}
    </div>,
    document.body,
  );
}
