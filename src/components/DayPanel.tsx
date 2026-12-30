import { useMemo, useRef, useState, type DragEvent } from 'react';
import type { Chapter, Day, Quest, Stop, StopKind, Variant } from '../types';
import type { DayRoute } from '../lib/useRoutes';
import { forgetRoute } from '../lib/useRoutes';
import { addCostKm, addDayAfter, addPlaceToDay, challengesNear, dayDates, deleteDay, distanceToLineKm, favouriteThreshold, isOverLimit, kmLimit, moveStop, nameNight, partsNeeded, planQuest, questState, removeStop, setQuestKind, sharedDays, splitDay, type SplitResult } from '../lib/plan';
import { addStay, nightKind, nightPlace, setNightStay, setSpot, stayOfNight, stays } from '../lib/stays';
import { SpotField } from './SpotField';
import { fmtTime, stopTimes } from '../lib/times';
import { nearestTown } from '../lib/geocode';
import { dayGpx, download, googleMapsDirections, googleMapsNavigate } from '../lib/links';
import { both, fmtDate, fmtDuration, fmtKm } from '../i18n';
import { useStore } from '../store';
import { Icon, kindIcon, type IconName } from './Icons';
import { KmLimitField, PlaceSearch, Stamp } from './ui';
import { PlacePhoto } from './Photo';
import { CHALLENGE_ICON } from './ChallengesView';
import { MoveSheet } from './MoveSheet';
import type { Tab } from './StartView';

/** A riding day longer than this without a fuel stop gets a reminder: out west, stations are far apart. */
const FUEL_KM = 200;

interface Props {
  day: Day;
  num: number;
  route?: DayRoute;
  chapter?: Chapter;
  chapterNum: string;
  onPrev?: () => void;
  onNext?: () => void;
  onSelectDay: (id: string) => void;
  onGo: (tab: Tab) => void;
  variant: Variant;
  /** Show the selected day on the map again (its base moved) */
  onFocusMap?: () => void;
}

const KINDS: StopKind[] = ['stop', 'sight', 'food', 'fuel', 'ferry', 'base', 'start'];

export function DayPanel({ day, num, route, chapter, chapterNum, onPrev, onNext, onSelectDay, onGo, variant, onFocusMap }: Props) {
  const { trip, update, t, tx, lang } = useStore();
  const [menu, setMenu] = useState(false);
  const [moving, setMoving] = useState<string | null>(null);
  const [armed, setArmed] = useState<string | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dropAt, setDropAt] = useState<number | null>(null);
  const [details, setDetails] = useState(false);
  const [nightOpen, setNightOpen] = useState(false);
  const [openStop, setOpenStop] = useState<string | null>(null);
  const [limitEdit, setLimitEdit] = useState(false);
  const addBox = useRef<HTMLDivElement>(null);
  const color = chapter?.color ?? '#14213D';
  const date = dayDates(trip)[day.id];

  const editDay = (fn: (d: Day) => void, undo?: string) =>
    update((draft) => {
      const d = draft.days.find((x) => x.id === day.id);
      if (d) fn(d);
    }, undo);

  const questOf = (s: Stop): Quest | undefined => (s.questId ? trip.quests.find((q) => q.id === s.questId) : undefined);

  // Riding limit: a warning, and an offer to split the day into parts under the limit.
  const over = !day.noRiding && !!route && !route.pending && isOverLimit(trip, route.km);
  const parts = route ? partsNeeded(trip, route.km) : 1;
  const firstDay = sharedDays(trip)[0]?.id === day.id;
  const split = () => {
    if (!route) return;
    const night = both('split.night');
    const out: { r: SplitResult | null } = { r: null };
    update((d) => void (out.r = splitDay(d, day.id, parts, night, route.parts.flatMap((p) => p.coords))), t('undo.split', { name: tx(day.title), n: parts }));
    const r = out.r;
    if (!r) return;
    onSelectDay(r.dayIds[0]);
    // Name the new nights after the nearest town, in the background.
    for (const n of r.newNights)
      void nearestTown(n.lat, n.lon, lang).then((place) => {
        if (place) update((d) => nameNight(d, n, night, both('split.near', { place })));
      });
  };

  const gpx = () => {
    const title = `${t('day')} ${num} · ${tx(day.title)}`;
    const tracks = route?.parts.filter((p) => p.kind === 'road').map((p) => p.coords) ?? [];
    download(`highland-run-day-${num}.gpx`, dayGpx(day, title, (s) => tx(s.name), tracks, date), 'application/gpx+xml');
  };

  // Ideas close to this day's route, closest first.
  const nearby = useMemo(() => {
    const line = route?.parts.flatMap((p) => p.coords) ?? day.stops.map((s) => [s.lon, s.lat] as [number, number]);
    return trip.quests
      .filter((q) => questState(trip, q) === 'idea')
      .map((q) => ({ q, near: distanceToLineKm(q, line), km: addCostKm(day.stops, q) }))
      .filter((x) => x.near < 45 || x.q.dayId === day.id)
      .sort((a, b) => a.km - b.km)
      .slice(0, 6);
  }, [trip, day, route]);

  const challenges = useMemo(() => challengesNear(trip, day, route?.parts.flatMap((p) => p.coords) ?? []).slice(0, 6), [trip, day, route]);

  const fav = favouriteThreshold(trip.riders.length);
  const move = (from: number, to: number) => update((d) => moveStop(d, day.id, from, to));

  // Where we sleep tonight.
  const nk = nightKind(trip, day);
  const stay = stayOfNight(trip, day.id);
  const here = nightPlace(day);
  const nightText = stay ? tx(stay.title) : t(('night.' + nk) as 'night.open');

  // Times work themselves out from the first stop, the riding and the stops on the way.
  const times = useMemo(() => stopTimes(day, route), [day, route]);

  // Fuel: a long riding day without a fuel stop.
  const limit = kmLimit(trip);
  const noFuel = !day.noRiding && !!route && !route.pending && route.km > FUEL_KM && !day.stops.slice(1, -1).some((s) => s.kind === 'fuel');
  const fuelAt = useMemo(() => {
    const line = route?.parts.filter((p) => p.kind === 'road').flatMap((p) => p.coords) ?? [];
    if (!noFuel || line.length < 2) return null;
    return line[Math.floor(line.length / 2)];
  }, [route, noFuel]);

  // Everything worth knowing about the day, as one row of small notes; the details open on tap.
  const [noteOpen, setNoteOpen] = useState<string | null>(null);
  const notes: { id: string; icon: IconName; tone: 'red' | 'amber' | 'blue' | 'grey'; label: string; detail: boolean }[] = [];
  if (over && route) notes.push({ id: 'limit', icon: 'warn', tone: 'red', label: t('note.limit', { limit: kmLimit(trip) }), detail: true });
  if (noFuel) notes.push({ id: 'fuel', icon: 'fuel', tone: 'amber', label: t('note.fuel'), detail: true });
  if (route && route.ferryMin > 0) notes.push({ id: 'ferry', icon: 'ferry', tone: 'blue', label: t('note.ferry', { min: Math.round(route.ferryMin) }), detail: false });
  if (route?.pending) notes.push({ id: 'pending', icon: 'route', tone: 'grey', label: t('note.routing'), detail: false });
  else if (route?.approx) notes.push({ id: 'approx', icon: 'warn', tone: 'amber', label: t('note.approx'), detail: true });

  // Reordering by dragging the handle (or with the arrow keys on it).
  const dropIndex = (e: DragEvent<HTMLLIElement>, i: number) => {
    const r = e.currentTarget.getBoundingClientRect();
    return i + (e.clientY > r.top + r.height / 2 ? 1 : 0);
  };
  const endDrag = () => {
    setArmed(null);
    setDragFrom(null);
    setDropAt(null);
  };

  return (
    <section className="day-panel" aria-label={t('day.panel')}>
      <header className="day-head" style={{ borderTopColor: color }}>
        <div className="day-chapter">
          <span className="day-chapter-dot" style={{ background: color }} />
          <span className="ellipsis">
            {t('chapter')} {chapterNum} · {chapter ? tx(chapter.name) : ''}
            {chapter?.base && <span className="muted"> · {tx(chapter.base)}</span>}
          </span>
        </div>
        <div className="day-title-row">
          <button type="button" className="icon-btn" onClick={onPrev} disabled={!onPrev} aria-label={t('day.prev')}>
            <Icon name="left" />
          </button>
          <div className="day-title">
            <div className="day-date">
              {t('day')} {num} · {date ? fmtDate(date, lang, 'long') : ''}
              {day.variant && <span className="chip chip-small">{t('variant')} {day.variant}</span>}
            </div>
            <h2>{tx(day.title)}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onNext} disabled={!onNext} aria-label={t('day.next')}>
            <Icon name="right" />
          </button>
          <div className="menu-wrap">
            <button type="button" className="icon-btn" onClick={() => setMenu((m) => !m)} aria-label={t('day.menu')} aria-expanded={menu} title={t('day.menu')}>
              <Icon name="more" stroke={3.2} />
            </button>
            {menu && (
              <div className="menu card" onMouseLeave={() => setMenu(false)}>
                <button
                  type="button"
                  onClick={() => {
                    setDetails(true);
                    setMenu(false);
                  }}
                >
                  <Icon name="edit" size={16} /> {t('day.editDetails')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    let id: string | null = null;
                    update((d) => void (id = addDayAfter(d, day.id, t('day.newTitle'))), t('undo.dayAdded'));
                    setMenu(false);
                    if (id) onSelectDay(id);
                  }}
                >
                  <Icon name="plus" size={16} /> {t('day.addAfter')}
                </button>
                <button
                  type="button"
                  className="danger"
                  onClick={() => {
                    setMenu(false);
                    const go = onPrev ?? onNext;
                    update((d) => deleteDay(d, day.id), t('undo.dayDeleted', { name: tx(day.title) }));
                    go?.();
                  }}
                >
                  <Icon name="trash" size={16} /> {t('day.delete')}
                </button>
              </div>
            )}
          </div>
        </div>
        <div className="day-stats">
          <span className={'stat' + (over ? ' stat-over' : '')} title={t('day.riding')}>
            <Icon name={over ? 'warn' : 'route'} size={15} />
            <b>{day.noRiding ? t('day.rest') : route ? fmtKm(route.km, lang, !!route.approx || route.pending) : '–'}</b>
          </span>
          <span className="stat" title={t('day.time')}>
            <Icon name="clock" size={15} />
            <b>{day.noRiding || !route ? '–' : fmtDuration(route.min, lang)}</b>
          </span>
          <button
            type="button"
            className={'stat stat-grow stat-btn' + (nk === 'open' ? ' stat-open' : '') + (nightOpen ? ' on' : '')}
            title={`${t('night.label')}: ${nightText}`}
            aria-expanded={nightOpen}
            onClick={() => setNightOpen((o) => !o)}
          >
            <Icon name="bed" size={15} />
            <b className="ellipsis">{nightText}</b>
            {stay && <Stamp status={stay.status} />}
          </button>
        </div>
        {nightOpen && (
          // Tonight in place: which stay, and where it is (the map shows the pin and the day starts and ends there).
          <div className="night-box">
            <label className="field">
              <span>{t('night.label')}</span>
              <select
                value={stay?.id ?? ''}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === '__new') update((d) => void addStay(d, here?.name ?? t('stay.newName'), [day.id], here), t('undo.stayAdded'));
                  else update((d) => setNightStay(d, day.id, v || null), t('undo.nightSet'));
                }}
              >
                <option value="">{nk === 'stay' ? t('night.open') : t(('night.' + nk) as 'night.open')}</option>
                {stays(trip).map((b) => (
                  <option key={b.id} value={b.id}>
                    {tx(b.title)}
                  </option>
                ))}
                <option value="__new">{t('night.newHere', { place: here ? tx(here.name) : t('stay.newName') })}</option>
              </select>
            </label>
            {stay && (
              <div className="night-spot">
                <span className="small muted">{t('night.address')}</span>
                <SpotField
                  address={stay.address}
                  hint={t('stay.spotHint')}
                  onPick={(at) => {
                    update((d) => setSpot(d, stay.id, null, at), t('undo.spotSet', { name: tx(stay.title) }));
                    onFocusMap?.();
                  }}
                  onClear={() => update((d) => setSpot(d, stay.id, null, null))}
                />
              </div>
            )}
            <button type="button" className="link-btn small" onClick={() => onGo('stays')}>
              {t('map.openStays')} <Icon name="right" size={13} />
            </button>
          </div>
        )}
        {!day.noRiding && route && limit > 0 && (
          <div className={'km-meter' + (over ? ' over' : '')} title={t('day.meter', { km: Math.round(route.km), limit })} aria-hidden="true">
            <span style={{ width: Math.min(100, (route.km / limit) * 100) + '%' }} />
          </div>
        )}
      </header>

      <div className="day-scroll">
        {details && (
          <div className="day-details">
            <label className="field">
              <span>{t('edit.title')}</span>
              <input value={tx(day.title)} onChange={(e) => editDay((d) => (d.title = e.target.value))} />
            </label>
            <label className="field">
              <span>{t('edit.tip')}</span>
              <textarea rows={2} value={tx(day.tip)} onChange={(e) => editDay((d) => (d.tip = e.target.value || undefined))} />
            </label>
            <label className="check">
              <input type="checkbox" checked={!!day.noRiding} onChange={(e) => editDay((d) => (d.noRiding = e.target.checked || undefined))} />
              {t('edit.noRiding')}
            </label>
            <button type="button" className="btn btn-small" onClick={() => setDetails(false)}>
              <Icon name="check" size={15} /> {t('done')}
            </button>
          </div>
        )}

        {notes.length > 0 && (
          <div className="day-notes">
            <div className="day-notes-row">
              {notes.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  className={'dnote dnote-' + n.tone + (noteOpen === n.id ? ' on' : '')}
                  onClick={() => n.detail && setNoteOpen(noteOpen === n.id ? null : n.id)}
                  aria-expanded={n.detail ? noteOpen === n.id : undefined}
                  disabled={!n.detail}
                >
                  <Icon name={n.icon} size={14} /> {n.label}
                  {n.detail && <Icon name={noteOpen === n.id ? 'up' : 'down'} size={12} />}
                </button>
              ))}
            </div>
            {noteOpen === 'limit' && over && route && (
              <div className="dnote-detail dnote-detail-red">
                <p className="limit-text">{t('limit.over', { km: fmtKm(route.km, lang, !!route.approx), limit: kmLimit(trip) })}</p>
                <div className="limit-actions">
                  {parts > 1 && (
                    <button type="button" className="btn btn-small" onClick={split}>
                      <Icon name="split" size={15} /> {t('limit.split', { n: parts, km: fmtKm(route.km / parts, lang, true) })}
                    </button>
                  )}
                  <button type="button" className="link-btn small" onClick={() => setLimitEdit((v) => !v)} aria-expanded={limitEdit}>
                    {t('limit.change')}
                  </button>
                </div>
                {limitEdit && <KmLimitField compact />}
                <p className="small muted">{firstDay ? t('limit.firstDay') : t('limit.splitHint')}</p>
              </div>
            )}
            {noteOpen === 'fuel' && noFuel && route && (
              <div className="dnote-detail">
                {t('fuel.none', { km: fmtKm(route.km, lang), half: Math.round(route.km / 2) })}{' '}
                {fuelAt && (
                  <a href={`https://www.google.com/maps/search/petrol+station/@${fuelAt[1].toFixed(4)},${fuelAt[0].toFixed(4)},11z`} target="_blank" rel="noreferrer">
                    {t('fuel.find')}
                  </a>
                )}
              </div>
            )}
            {noteOpen === 'approx' && route?.approx && (
              <div className="dnote-detail">
                {t('day.approx')}{' '}
                <button type="button" className="link-btn" onClick={() => route.parts.forEach((p) => p.approx && forgetRoute(p.key))}>
                  {t('retry')}
                </button>
              </div>
            )}
          </div>
        )}

        <div className="list-label">
          <span>
            {t('day.stops', { n: day.stops.length })} <span className="muted small">· {t('day.stopsHint')}</span>
          </span>
          <button
            type="button"
            className="link-btn small"
            onClick={() => {
              addBox.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
              addBox.current?.querySelector('input')?.focus({ preventScroll: true });
            }}
          >
            <Icon name="plus" size={14} stroke={2.6} /> {t('add.jump')}
          </button>
        </div>
        <ol className="stops">
          {day.stops.map((s, i) => {
            const q = questOf(s);
            const isOpen = openStop === s.id;
            const tm = times[i];
            return (
              <li
                key={s.id}
                className={'stop stop-' + s.kind + (isOpen ? ' open' : '') + (q?.wiki ? ' has-thumb' : '') + (dragFrom === i ? ' dragging' : '') + (dropAt === i ? ' drop-before' : '') + (dropAt === day.stops.length && i === day.stops.length - 1 ? ' drop-after' : '')}
                draggable={armed === s.id}
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', s.id);
                  setTimeout(() => setDragFrom(i), 0);
                }}
                onDragOver={(e) => {
                  if (dragFrom === null) return;
                  e.preventDefault();
                  const at = dropIndex(e, i);
                  if (at !== dropAt) setDropAt(at);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragFrom !== null && dropAt !== null) {
                    const to = dropAt > dragFrom ? dropAt - 1 : dropAt;
                    if (to !== dragFrom) move(dragFrom, to);
                  }
                  endDrag();
                }}
                onDragEnd={endDrag}
              >
                <button
                  type="button"
                  className="drag-handle"
                  onPointerDown={() => setArmed(s.id)}
                  onPointerUp={() => setArmed(null)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowUp' && i > 0) {
                      e.preventDefault();
                      move(i, i - 1);
                    } else if (e.key === 'ArrowDown' && i < day.stops.length - 1) {
                      e.preventDefault();
                      move(i, i + 1);
                    }
                  }}
                  aria-label={t('edit.drag', { name: tx(s.name) })}
                  title={t('edit.dragHint')}
                >
                  <Icon name="grip" size={16} stroke={3.2} />
                </button>
                <span className="stop-num" style={{ background: s.kind === 'base' ? '#14213D' : color }}>
                  {i + 1}
                </span>
                {q?.wiki && <PlacePhoto wiki={q.wiki} alt="" tag={q.tag} className="stop-thumb" credit={false} />}
                <div className="stop-body">
                  <div className="stop-line">
                    <Icon name={kindIcon[s.kind]} size={15} />
                    <b>{tx(s.name)}</b>
                    <input
                      className={'time-inline' + (s.time ? ' fixed' : '')}
                      value={s.time ?? ''}
                      placeholder={tm ? '≈' + fmtTime(tm.min) : '--:--'}
                      aria-label={t('edit.time')}
                      title={s.time ? t('time.fixed') : t('time.auto')}
                      onChange={(e) => editDay((d) => (d.stops[i].time = e.target.value || undefined))}
                    />
                  </div>
                  {tm?.late && <div className="stop-late">{t('time.late', { min: tm.late, time: s.time ?? '' })}</div>}
                  {s.note && !isOpen && <div className="stop-note">{tx(s.note)}</div>}
                  {q && (
                    <button
                      type="button"
                      className={'quest-tag quest-tag-btn ' + (q.kind === 'main' ? 'quest-tag-main' : 'quest-tag-in')}
                      title={q.kind === 'main' ? t('kind.toSide') : t('kind.toMain')}
                      onClick={() => {
                        const to = q.kind === 'main' ? 'side' : 'main';
                        update((d) => setQuestKind(d, q.id, to), t(to === 'main' ? 'undo.toMain' : 'undo.toSide', { name: tx(q.name) }));
                      }}
                    >
                      <Icon name="quest" size={12} fill="currentColor" stroke={1.5} />
                      {q.kind === 'main' ? t('quest.main') : t('quest.side')}
                      {q.kind === 'side' && q.votes.length > 0 && ` · ${t('quest.wants', { n: q.votes.length })}`}
                      {q.kind === 'side' && q.votes.length >= fav && ` · ${t('quest.favourite')}`}
                      <Icon name="swap" size={11} className="quest-tag-swap" />
                    </button>
                  )}
                  {s.ferryToNext && (
                    <span className="quest-tag quest-tag-ferry">
                      <Icon name="wave" size={12} /> {t('day.ferryNext')}
                    </span>
                  )}
                </div>
                <div className="stop-tools">
                  <button
                    type="button"
                    className={'icon-btn icon-btn-small' + (isOpen ? ' on' : '')}
                    onClick={() => setOpenStop(isOpen ? null : s.id)}
                    aria-label={t('edit.stop')}
                    title={t('edit.stop')}
                    aria-expanded={isOpen}
                  >
                    <Icon name="edit" size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn-small danger"
                    onClick={() => {
                      const willBeIdea = !!s.questId || s.kind === 'sight';
                      update((d) => void removeStop(d, day.id, s.id), willBeIdea ? t('undo.toIdeas', { name: tx(s.name) }) : t('undo.removed', { name: tx(s.name) }));
                    }}
                    aria-label={t('edit.remove', { name: tx(s.name) })}
                    title={t('edit.removeHint')}
                  >
                    <Icon name="x" size={14} stroke={2.6} />
                  </button>
                </div>
                {isOpen && (
                  <div className="stop-edit">
                    <input value={tx(s.name)} aria-label={t('edit.stopName')} onChange={(e) => editDay((d) => (d.stops[i].name = e.target.value))} />
                    <input
                      value={tx(s.note)}
                      placeholder={t('edit.note')}
                      aria-label={t('edit.note')}
                      onChange={(e) => editDay((d) => (d.stops[i].note = e.target.value || undefined))}
                    />
                    <div className="field-row">
                      <select value={s.kind} aria-label={t('edit.kind')} onChange={(e) => editDay((d) => (d.stops[i].kind = e.target.value as StopKind))}>
                        {KINDS.map((k) => (
                          <option key={k} value={k}>
                            {t(('kind.' + k) as 'kind.stop')}
                          </option>
                        ))}
                      </select>
                      <a className="btn btn-small" href={googleMapsNavigate(s)} target="_blank" rel="noreferrer">
                        <Icon name="nav" size={14} /> {t('navigate')}
                      </a>
                      {s.kind !== 'start' && s.kind !== 'base' && s.kind !== 'ferry' && (
                        <button type="button" className="btn btn-small" onClick={() => setMoving(s.id)}>
                          <Icon name="swap" size={14} /> {t('move.other')}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        <div className="add-place" ref={addBox}>
          <div className="add-place-head">
            <Icon name="pin" size={18} /> {t('add.title', { n: num })}
          </div>
          <PlaceSearch
            placeholder={t('add.search')}
            onPick={(p) => update((d) => void addPlaceToDay(d, day.id, { name: p.name, lat: p.lat, lon: p.lon, kind: 'sight' }), t('undo.added', { name: p.name }))}
          />
          {nearby.length > 0 && (
            <>
              <div className="small muted add-place-sub">{t('add.nearby')}</div>
              <div className="idea-chips">
                {nearby.map(({ q, km }) => (
                  <button key={q.id} type="button" className="idea-chip" onClick={() => update((d) => planQuest(d, q.id, day.id), t('undo.added', { name: tx(q.name) }))} title={tx(q.desc)}>
                    <Icon name="plus" size={14} stroke={2.6} />
                    {q.wiki && <PlacePhoto wiki={q.wiki} alt="" tag={q.tag} className="chip-thumb" credit={false} />}
                    <span>{tx(q.name)}</span>
                    <span className="idea-km">{km < 3 ? t('add.onRoute') : `+${Math.round(km)} km`}</span>
                    {q.votes.length > 0 && (
                      <span className="idea-votes">
                        <Icon name="heart" size={11} fill="currentColor" stroke={1} /> {q.votes.length}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </>
          )}
          <p className="small muted">{t('add.mapHint')}</p>
        </div>

        {challenges.length > 0 && (
          <div className="day-challenges">
            <div className="small muted">
              <Icon name="trophy" size={14} /> {t('day.challenges')}
            </div>
            <div className="idea-chips">
              {challenges.map((c) => (
                <button key={c.id} type="button" className="idea-chip ch-chip" onClick={() => onGo('challenges')} title={tx(c.desc)}>
                  <Icon name={CHALLENGE_ICON[c.kind]} size={14} />
                  <span>{tx(c.name)}</span>
                  <span className="idea-km">{t('ch.points', { n: c.points })}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {day.tip && (
          <div className="tip">
            <Icon name="info" size={18} />
            <span>{tx(day.tip)}</span>
          </div>
        )}
      </div>

      {moving && <MoveSheet what={{ kind: 'stop', dayId: day.id, stopId: moving }} variant={variant} onClose={() => setMoving(null)} onMoved={() => setOpenStop(null)} />}
      <footer className="day-actions">
        <a className="btn btn-primary" href={googleMapsDirections(day.stops)} target="_blank" rel="noreferrer">
          <Icon name="map" /> {t('day.gmaps')}
        </a>
        <button type="button" className="btn" onClick={gpx} disabled={day.stops.length < 2} title={t('day.gpxHint')}>
          <Icon name="download" /> GPX
        </button>
      </footer>
    </section>
  );
}
