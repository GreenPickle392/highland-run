import { useMemo, useRef, useState } from 'react';
import type { Chapter, Day, Quest, Stop, StopKind } from '../types';
import type { DayRoute } from '../lib/useRoutes';
import { forgetRoute } from '../lib/useRoutes';
import { addDayAfter, addPlaceToDay, challengesNear, dayDates, deleteDay, distanceToLineKm, favouriteThreshold, isOverLimit, kmLimit, moveStop, nameNight, partsNeeded, planQuest, questState, removeStop, setQuestKind, sharedDays, splitDay, type SplitResult } from '../lib/plan';
import { nearestTown } from '../lib/geocode';
import { dayGpx, download, googleMapsDirections, googleMapsNavigate } from '../lib/links';
import { both, fmtDate, fmtDuration, fmtKm } from '../i18n';
import { useStore } from '../store';
import { Icon, kindIcon } from './Icons';
import { KmLimitField, PlaceSearch } from './ui';
import { PlacePhoto } from './Photo';
import { CHALLENGE_ICON } from './ChallengesView';
import type { Tab } from './StartView';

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
}

const KINDS: StopKind[] = ['stop', 'sight', 'food', 'fuel', 'ferry', 'base', 'start'];

export function DayPanel({ day, num, route, chapter, chapterNum, onPrev, onNext, onSelectDay, onGo }: Props) {
  const { trip, update, t, tx, lang } = useStore();
  const [menu, setMenu] = useState(false);
  const [details, setDetails] = useState(false);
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
      .map((q) => ({ q, km: distanceToLineKm(q, line) }))
      .filter((x) => x.km < 45 || x.q.dayId === day.id)
      .sort((a, b) => a.km - b.km)
      .slice(0, 6);
  }, [trip, day, route]);

  const challenges = useMemo(() => challengesNear(trip, day, route?.parts.flatMap((p) => p.coords) ?? []).slice(0, 6), [trip, day, route]);

  const fav = favouriteThreshold(trip.riders.length);
  const move = (from: number, to: number) => update((d) => moveStop(d, day.id, from, to));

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
          <span className="stat stat-grow" title={t('day.sleep')}>
            <Icon name="bed" size={15} />
            <b className="ellipsis">{tx(day.sleep) || '–'}</b>
          </span>
        </div>
      </header>

      <div className="day-scroll">
        {details && (
          <div className="day-details">
            <label className="field">
              <span>{t('edit.title')}</span>
              <input value={tx(day.title)} onChange={(e) => editDay((d) => (d.title = e.target.value))} />
            </label>
            <label className="field">
              <span>{t('day.sleep')}</span>
              <input value={tx(day.sleep)} onChange={(e) => editDay((d) => (d.sleep = e.target.value))} />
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

        {over && route && (
          <div className="note note-limit">
            <p className="limit-text">
              <Icon name="warn" size={16} /> {t('limit.over', { km: fmtKm(route.km, lang, !!route.approx), limit: kmLimit(trip) })}
            </p>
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
        {route && route.ferryMin > 0 && (
          <div className="note note-ferry">
            <Icon name="ferry" size={16} /> {t('day.ferryIncl', { min: Math.round(route.ferryMin) })}
          </div>
        )}
        {route?.pending && <div className="note">{t('day.routing')}</div>}
        {route?.approx && !route.pending && (
          <div className="note note-warn">
            {t('day.approx')}{' '}
            <button type="button" className="link-btn" onClick={() => route.parts.forEach((p) => p.approx && forgetRoute(p.key))}>
              {t('retry')}
            </button>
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
            return (
              <li key={s.id} className={'stop stop-' + s.kind + (isOpen ? ' open' : '') + (q?.wiki ? ' has-thumb' : '')}>
                <span className="stop-num" style={{ background: s.kind === 'base' ? '#14213D' : color }}>
                  {i + 1}
                </span>
                {q?.wiki && <PlacePhoto wiki={q.wiki} alt="" tag={q.tag} className="stop-thumb" credit={false} />}
                <div className="stop-body">
                  <div className="stop-line">
                    <Icon name={kindIcon[s.kind]} size={15} />
                    <b>{tx(s.name)}</b>
                    <input
                      className="time-inline"
                      value={s.time ?? ''}
                      placeholder="--:--"
                      aria-label={t('edit.time')}
                      onChange={(e) => editDay((d) => (d.stops[i].time = e.target.value || undefined))}
                    />
                  </div>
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
                  <button type="button" className="icon-btn icon-btn-small" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={t('edit.up')} title={t('edit.up')}>
                    <Icon name="up" size={14} />
                  </button>
                  <button type="button" className="icon-btn icon-btn-small" onClick={() => move(i, i + 1)} disabled={i === day.stops.length - 1} aria-label={t('edit.down')} title={t('edit.down')}>
                    <Icon name="down" size={14} />
                  </button>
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
                    <span className="idea-km">{km < 1 ? t('add.onRoute') : `${Math.round(km)} km`}</span>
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
