import { useState } from 'react';
import type { Text } from '../types';
import { CHAPTER_COLORS, addChapter, ferryHomeBooked, mergeChapter, moveRunTo, neighbourChapter, removeChapter, setChapter, sharedRuns, splitChapterAt } from '../lib/chapters';
import { addDaysIso, dayDates, dayNumber, endDate, sharedDays, variantDays } from '../lib/plan';
import { stayOfNight } from '../lib/stays';
import { both, fmtDate } from '../i18n';
import { useStore } from '../store';
import { Icon } from './Icons';
import { PlaceSearch, Popover, type Place } from './ui';
import type { Tab } from './StartView';

export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
export const roman = (i: number) => ROMAN[i] ?? String(i + 1);

/** Rename, recolour, move, split, join or remove a chapter. Opens under the chapter's name. */
export function ChapterEditor({ chapterId, anchor, onClose, onGo }: { chapterId: string; anchor: HTMLElement | null; onClose: () => void; onGo?: (tab: Tab) => void }) {
  const { trip, update, t, tx, lang } = useStore();
  const [id, setId] = useState(chapterId);
  const ci = trip.chapters.findIndex((c) => c.id === id);
  const ch = trip.chapters[ci];
  const [splitAt, setSplitAt] = useState('');
  if (!ch) return null;
  const name = tx(ch.name);
  const dates = dayDates(trip);
  const shared = sharedDays(trip);
  const days = [...shared, ...variantDays(trip, 'A'), ...variantDays(trip, 'B')].filter((d) => d.chapterId === id);
  const runs = sharedRuns(trip);
  const run = runs.findIndex((r) => r.chapterId === id);
  // Days where a new chapter can start: the day before belongs to this chapter too.
  const cuts = [shared, variantDays(trip, 'A'), variantDays(trip, 'B')].flatMap((list) => list.filter((d, i) => d.chapterId === id && i > 0 && list[i - 1].chapterId === id));
  const next = neighbourChapter(trip, id, 1);
  const nextCh = trip.chapters.find((c) => c.id === next);
  const prevId = neighbourChapter(trip, id, -1) ?? next;
  const prevCh = trip.chapters.find((c) => c.id === prevId);
  const stay = days[0] && stayOfNight(trip, days[0].id);
  const span = days.length ? `${fmtDate(dates[days[0].id], lang, 'dm')} – ${fmtDate(dates[days[days.length - 1].id], lang, 'dm')}` : '';
  const edit = (patch: Parameters<typeof setChapter>[2], label?: string) => update((d) => setChapter(d, id, patch), label);
  const label = (dayId: string) => {
    const d = trip.days.find((x) => x.id === dayId)!;
    return `${t('day')} ${dayNumber(trip, dayId)}${d.variant ? ` (${d.variant})` : ''} · ${fmtDate(dates[dayId], lang, 'long')}`;
  };

  return (
    <Popover anchor={anchor} onClose={onClose} label={t('chapter.edit')}>
      <div className="chx">
        <div className="chx-head">
          <span className="chx-num" style={{ background: ch.color }}>
            {roman(ci)}
          </span>
          <span className="small muted">
            {(days.length === 1 ? t('chapter.oneDay') : t('chapter.days', { n: days.length }))} · {span}
          </span>
          <button type="button" className="icon-btn icon-btn-small" onClick={onClose} aria-label={t('close')}>
            <Icon name="x" size={14} />
          </button>
        </div>
        <label className="field">
          <span>{t('chapter.name')}</span>
          <input value={name} onChange={(e) => edit({ name: e.target.value })} />
        </label>
        <div className="seg seg-block" role="group" aria-label={t('chapter.kind')}>
          <button type="button" className={!ch.stay ? 'on' : ''} aria-pressed={!ch.stay} onClick={() => edit({ stay: undefined })}>
            <Icon name="route" size={15} /> {t('chapter.road')}
          </button>
          <button type="button" className={ch.stay ? 'on' : ''} aria-pressed={!!ch.stay} onClick={() => edit({ stay: true })}>
            <Icon name="base" size={15} /> {t('chapter.stay')}
          </button>
        </div>
        <p className="small muted chx-kind">
          {ch.stay ? (
            <>
              {stay ? t('chapter.stayAt', { place: tx(stay.title) }) : t('chapter.stayHint')}{' '}
              {onGo && (
                <button type="button" className="link-btn small" onClick={() => onGo('stays')}>
                  {t('tab.stays')} →
                </button>
              )}
            </>
          ) : (
            t('chapter.roadHint')
          )}
        </p>
        <div className="chx-colors" role="group" aria-label={t('chapter.color')}>
          {CHAPTER_COLORS.map((c) => (
            <button key={c} type="button" className={'swatch' + (c.toUpperCase() === ch.color.toUpperCase() ? ' on' : '')} style={{ background: c }} onClick={() => edit({ color: c })} aria-label={c} aria-pressed={c.toUpperCase() === ch.color.toUpperCase()} />
          ))}
        </div>
        {run >= 0 && runs.length > 1 && (
          <div className="chx-row">
            <span className="small">{t('chapter.move')}</span>
            <button type="button" className="btn btn-small" disabled={run === 0} onClick={() => update((d) => moveRunTo(d, run, run - 1), t('undo.chMoved', { name }))}>
              <Icon name="left" size={14} /> {t('chapter.earlier')}
            </button>
            <button type="button" className="btn btn-small" disabled={run === runs.length - 1} onClick={() => update((d) => moveRunTo(d, run, run + 1), t('undo.chMoved', { name }))}>
              {t('chapter.later')} <Icon name="right" size={14} />
            </button>
          </div>
        )}
        {cuts.length > 0 && (
          <div className="chx-row">
            <select value={splitAt || cuts[0].id} onChange={(e) => setSplitAt(e.target.value)} aria-label={t('chapter.splitFrom')}>
              {cuts.map((d) => (
                <option key={d.id} value={d.id}>
                  {t('chapter.splitFromDay', { day: label(d.id) })}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-small"
              onClick={() => {
                let made: string | null = null;
                update((d) => void (made = splitChapterAt(d, splitAt || cuts[0].id, both('chapter.newName'))), t('undo.chSplit', { name }));
                setSplitAt('');
                if (made) setId(made);
              }}
            >
              <Icon name="scissors" size={14} /> {t('chapter.split')}
            </button>
          </div>
        )}
        <div className="chx-row chx-end">
          {nextCh && (
            <button type="button" className="btn btn-small" onClick={() => update((d) => mergeChapter(d, nextCh.id, id), t('undo.chJoined', { name }))}>
              {t('chapter.join', { name: tx(nextCh.name) })}
            </button>
          )}
          {prevCh && (
            <button
              type="button"
              className="btn btn-small danger-btn"
              onClick={() => {
                update((d) => void removeChapter(d, id), t('undo.chRemoved', { name }));
                onClose();
              }}
            >
              <Icon name="trash" size={14} /> {t('chapter.remove')}
            </button>
          )}
        </div>
        {prevCh && <p className="small muted">{t('chapter.removeHint', { name: tx(prevCh.name) })}</p>}
      </div>
    </Popover>
  );
}

/** A new chapter of days, e.g. two days at Loch Lomond, after one of the chapters. */
export function AddChapter({ anchor, onClose, defaultAfter, onAdded }: { anchor: HTMLElement | null; onClose: () => void; defaultAfter?: string; onAdded: (firstDayId: string) => void }) {
  const { trip, update, t, tx, lang } = useStore();
  const shared = sharedDays(trip);
  const options = trip.chapters.filter((c) => shared.some((d) => d.chapterId === c.id));
  const [name, setName] = useState('');
  const [stay, setStay] = useState(true);
  const [days, setDays] = useState(2);
  const [after, setAfter] = useState(options.some((c) => c.id === defaultAfter) ? defaultAfter! : (options[options.length - 1]?.id ?? ''));
  const [place, setPlace] = useState<Place | null>(null);
  const title = name.trim() || place?.name || '';
  const homeA = fmtDate(addDaysIso(endDate(trip, 'A'), days), lang, 'long');

  const add = () => {
    if (!title || !after) return;
    let out: { chapterId: string; dayIds: string[] } | null = null;
    const where: Text | undefined = place?.name;
    update(
      (d) =>
        void (out = addChapter(d, {
          name: title,
          stay,
          days,
          afterChapterId: after,
          ...(stay && place ? { place: { name: place.name, lat: place.lat, lon: place.lon } } : {}),
          firstTitle: both('chapter.rideTo', { place: where ?? title }),
          dayTitle: stay ? both('day.freeTitle') : both('day.newTitle'),
        })),
      t('undo.chAdded', { name: title }),
    );
    onClose();
    const r = out as { chapterId: string; dayIds: string[] } | null;
    if (r) onAdded(r.dayIds[0]);
  };

  return (
    <Popover anchor={anchor} onClose={onClose} label={t('chapter.add')} width={360}>
      <form
        className="chx"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <div className="chx-head">
          <b>{t('chapter.add')}</b>
          <button type="button" className="icon-btn icon-btn-small" onClick={onClose} aria-label={t('close')}>
            <Icon name="x" size={14} />
          </button>
        </div>
        <label className="field">
          <span>{t('chapter.name')}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('chapter.namePh')} autoFocus />
        </label>
        <div className="seg seg-block" role="group" aria-label={t('chapter.kind')}>
          <button type="button" className={!stay ? 'on' : ''} aria-pressed={!stay} onClick={() => setStay(false)}>
            <Icon name="route" size={15} /> {t('chapter.road')}
          </button>
          <button type="button" className={stay ? 'on' : ''} aria-pressed={stay} onClick={() => setStay(true)}>
            <Icon name="base" size={15} /> {t('chapter.stay')}
          </button>
        </div>
        {stay && (
          <div className="field">
            <span>{t('chapter.where')}</span>
            {place ? (
              <div className="chx-place">
                <Icon name="pin" size={16} /> <b>{place.name}</b>
                <span className="muted small">{place.sub}</span>
                <button type="button" className="icon-btn icon-btn-small" onClick={() => setPlace(null)} aria-label={t('close')}>
                  <Icon name="x" size={13} />
                </button>
              </div>
            ) : (
              <PlaceSearch onPick={setPlace} placeholder={t('chapter.wherePh')} />
            )}
          </div>
        )}
        <div className="chx-row">
          <label className="field chx-days">
            <span>{t('chapter.dayCount')}</span>
            <input type="number" min={1} max={14} value={days} onChange={(e) => setDays(Math.max(1, Math.min(14, Math.round(Number(e.target.value)) || 1)))} />
          </label>
          <div className="field grow">
            <span>{t('chapter.after')}</span>
            <div className="chx-after" role="group">
              {options.map((c) => (
                <button key={c.id} type="button" className={'chx-roman' + (after === c.id ? ' on' : '')} style={{ ['--c' as string]: c.color }} onClick={() => setAfter(c.id)} aria-pressed={after === c.id} title={tx(c.name)}>
                  {roman(trip.chapters.indexOf(c))}
                </button>
              ))}
            </div>
          </div>
        </div>
        <p className="note note-warn small chx-warn">
          <Icon name="calendar" size={14} /> {t('chapter.longer', { days: days === 1 ? t('chapter.oneDay') : t('chapter.days', { n: days }), date: homeA })}
          {ferryHomeBooked(trip) && <> {t('chapter.ferryBooked')}</>}
        </p>
        <button type="submit" className="btn btn-primary" disabled={!title || !after}>
          <Icon name="plus" size={15} /> {t('chapter.addBtn')}
        </button>
      </form>
    </Popover>
  );
}
