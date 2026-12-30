import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Day, Trip, Variant } from '../types';
import { dayDates, endDate, sharedDays, variantDays, variantPoll } from '../lib/plan';
import { fmtDate } from '../i18n';
import { useStore } from '../store';
import { Icon } from './Icons';
import { AddChapter, ChapterEditor, roman } from './Chapters';
import { WayEditor, hasFork, wayName } from './WayHome';
import type { Tab } from './StartView';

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
  onGo?: (tab: Tab) => void;
  /** Selects a day by id (a new chapter's first day) */
  onSelectId?: (id: string) => void;
}

/** Compact strip of all days of the plan; the way-home switch decides which last days are shown. */
export function DayStrip({ trip, variant, selectedDayId, onSelect, onVariant, lead, over, onGo, onSelectId }: Props) {
  const { t, tx, lang } = useStore();
  const [editing, setEditing] = useState<{ id: string; el: HTMLElement } | null>(null);
  const [adding, setAdding] = useState<HTMLElement | null>(null);
  const [wayEdit, setWayEdit] = useState<HTMLElement | null>(null);
  const forked = hasFork(trip);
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
        data-day={d.id}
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
      const label = ch ? `${roman(ci)} · ${tx(ch.name)}` : '';
      return (
        <div key={g.chapterId + gi + offset} className="strip-chapter" style={{ '--c': ch?.color ?? '#14213D' } as CSSProperties}>
          <button
            type="button"
            className={'strip-ch-label' + (editing?.id === g.chapterId ? ' on' : '')}
            title={`${label} · ${t('chapter.editHint')}`}
            aria-haspopup="dialog"
            aria-expanded={editing?.id === g.chapterId}
            onClick={(e) => {
              const el = e.currentTarget;
              setEditing((x) => (x?.id === g.chapterId ? null : { id: g.chapterId, el }));
            }}
          >
            {label}
          </button>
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
        <div className={'strip-fork' + (forked ? '' : ' strip-fork-one')} role="group" aria-label={t('tl.wayHome')}>
          <button type="button" className={'strip-fork-label' + (wayEdit ? ' on' : '')} onClick={(e) => setWayEdit(wayEdit ? null : e.currentTarget)} aria-haspopup="dialog" aria-expanded={!!wayEdit} title={t('way.edit')}>
            {t('tl.wayHome')} <Icon name="edit" size={11} />
          </button>
          {forked && (
            <span className="seg seg-mini">
              {(['A', 'B'] as Variant[]).map((v) => (
                <button key={v} type="button" className={v === variant ? 'on' : ''} onClick={() => onVariant(v)} aria-pressed={v === variant} title={`${v} · ${wayName(trip, v, tx)} · ${t('tl.homeOn', { date: fmtDate(endDate(trip, v), lang, 'long') })}`}>
                  {v}
                  <span className="seg-votes">{poll?.options.find((o) => o.id === v)?.votes.length ?? 0}</span>
                </button>
              ))}
            </span>
          )}
        </div>
        {groups(tail, shared.length)}
        <button type="button" className={'strip-add' + (adding ? ' on' : '')} onClick={(e) => setAdding(adding ? null : e.currentTarget)} aria-haspopup="dialog" aria-expanded={!!adding} title={t('chapter.addHint')}>
          <Icon name="plus" size={14} stroke={2.6} /> <span>{t('chapter.short')}</span>
        </button>
      </div>
      {editing && <ChapterEditor key={editing.id} chapterId={editing.id} anchor={editing.el} onClose={() => setEditing(null)} onGo={onGo} />}
      {wayEdit && <WayEditor anchor={wayEdit} onClose={() => setWayEdit(null)} variant={variant} onVariant={onVariant} />}
      {adding && (
        <AddChapter
          anchor={adding}
          onClose={() => setAdding(null)}
          defaultAfter={trip.days.find((d) => d.id === selectedDayId)?.chapterId}
          onAdded={(id) => onSelectId?.(id)}
        />
      )}
    </nav>
  );
}
