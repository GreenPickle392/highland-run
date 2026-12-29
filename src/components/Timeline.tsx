import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { Day, Trip, Variant } from '../types';
import { dayDates, endDate, sharedDays, variantDays, variantPoll } from '../lib/plan';
import { fmtDate } from '../i18n';
import { useStore } from '../store';
import { Icon } from './Icons';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

interface Props {
  trip: Trip;
  variant: Variant;
  selectedDayId: string | null;
  onSelect: (day: Day) => void;
  onVariant: (v: Variant) => void;
  /** Shown before the days (the day/overview switch) */
  lead?: ReactNode;
  /** Days riding more than the crew's limit */
  over?: Set<string>;
}

/** Compact strip of all days of the plan; the way-home switch decides which last days are shown. */
export function DayStrip({ trip, variant, selectedDayId, onSelect, onVariant, lead, over }: Props) {
  const { t, tx, lang } = useStore();
  const shared = sharedDays(trip);
  const tail = variantDays(trip, variant);
  const dates = dayDates(trip);
  const poll = variantPoll(trip);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    box.current?.querySelector('.strip-day.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }, [selectedDayId]);

  const chip = (d: Day, num: number) => {
    const ch = trip.chapters.find((c) => c.id === d.chapterId);
    const on = d.id === selectedDayId;
    const ferry = d.stops.some((s) => s.kind === 'ferry');
    const tooLong = !!over?.has(d.id);
    return (
      <button
        key={d.id}
        type="button"
        className={'strip-day' + (on ? ' on' : '') + (d.noRiding ? ' rest' : '') + (tooLong ? ' over' : '')}
        style={{ '--c': ch?.color ?? '#14213D' } as CSSProperties}
        onClick={() => onSelect(d)}
        aria-pressed={on}
        aria-label={`${t('day')} ${num}, ${fmtDate(dates[d.id], lang, 'long')}: ${tx(d.title)}`}
        title={`${t('day')} ${num}: ${tx(d.title)}${tooLong ? ' · ' + t('limit.stripTitle') : ''}`}
      >
        <span className="strip-num">{num}</span>
        <span className="strip-date">{fmtDate(dates[d.id], lang, 'dow')}</span>
        {tooLong && (
          <span className="strip-over" aria-label={t('limit.stripTitle')}>
            !
          </span>
        )}
        {ferry && (
          <span className="strip-ferry">
            <Icon name="wave" size={11} stroke={2.6} />
          </span>
        )}
      </button>
    );
  };

  // Consecutive days of the same chapter are grouped under its name.
  const groups = (list: Day[], offset: number) => {
    const out: { chapterId: string; items: { d: Day; num: number }[] }[] = [];
    list.forEach((d, i) => {
      const last = out[out.length - 1];
      if (last && last.chapterId === d.chapterId) last.items.push({ d, num: offset + i + 1 });
      else out.push({ chapterId: d.chapterId, items: [{ d, num: offset + i + 1 }] });
    });
    return out.map((g, gi) => {
      const ci = trip.chapters.findIndex((c) => c.id === g.chapterId);
      const ch = trip.chapters[ci];
      const label = ch ? `${ROMAN[ci] ?? ci + 1} · ${tx(ch.name)}` : '';
      return (
        <div key={g.chapterId + gi + offset} className="strip-chapter" style={{ '--c': ch?.color ?? '#14213D' } as CSSProperties}>
          <span className="strip-ch-label" title={label}>
            {label}
          </span>
          <div className="strip-days">{g.items.map(({ d, num }) => chip(d, num))}</div>
        </div>
      );
    });
  };

  return (
    <nav className="day-strip" aria-label={t('tl.label')}>
      {lead}
      <div className="strip-scroll" ref={box}>
        {groups(shared, 0)}
        <div className="strip-fork" role="group" aria-label={t('tl.wayHome')}>
          <span className="strip-fork-label">{t('tl.wayHome')}</span>
          <span className="seg seg-mini">
            {(['A', 'B'] as Variant[]).map((v) => (
              <button key={v} type="button" className={v === variant ? 'on' : ''} onClick={() => onVariant(v)} aria-pressed={v === variant} title={`${t(v === 'A' ? 'tl.laneA' : 'tl.laneB')} · ${t('tl.homeOn', { date: fmtDate(endDate(trip, v), lang, 'long') })}`}>
                {v}
                <span className="seg-votes">{poll?.options.find((o) => o.id === v)?.votes.length ?? 0}</span>
              </button>
            ))}
          </span>
        </div>
        {groups(tail, shared.length)}
      </div>
    </nav>
  );
}
