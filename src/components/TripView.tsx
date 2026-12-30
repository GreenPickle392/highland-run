import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { Day, QuestTag, Variant } from '../types';
import { addIdea, addPlaceToDay, isOverLimit, mapCategory, planDays, planQuest, removeStop, restoreQuest, setQuestKind, skipQuest, type MapCategory } from '../lib/plan';
import { DEFAULT_FILTER, useMapFilter } from '../lib/mapFilter';
import { useDayRoutes } from '../lib/useRoutes';
import { fmtDuration, fmtKm } from '../i18n';
import { useStore } from '../store';
import { DayPanel } from './DayPanel';
import { TripList } from './TripList';
import { Icon } from './Icons';
import { MapView, type Padding } from './MapView';
import { DayStrip } from './Timeline';
import { Itinerary } from './Itinerary';
import { Board } from './Board';
import { roman } from './Chapters';
import type { Tab } from './StartView';


export function useIsMobile() {
  const q = '(max-width: 899px)';
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return m;
}

interface Props {
  variant: Variant;
  onVariant: (v: Variant) => void;
  selectedDayId: string;
  onSelectDay: (id: string) => void;
  onGo: (tab: Tab) => void;
}

type Mode = 'day' | 'list';
/** On a phone the day is a panel over the map: just its head, half the screen, or (nearly) all of it. */
type Sheet = 'peek' | 'half' | 'full';
/** The room the panel has: the map's area under the day strip. */
const mapHeight = (sheet: HTMLElement) => (sheet.parentElement?.querySelector('.route-map') as HTMLElement | null)?.offsetHeight ?? 600;
const MODE_KEY = 'highland-run.route-mode';

/** The route planner: days and their stops on the left, the map on the right. */
export function TripView({ variant, onVariant, selectedDayId, onSelectDay, onGo }: Props) {
  const { trip, update, me, t, tx, lang } = useStore();
  const mobile = useIsMobile();
  // On a computer the day panel folds away for a bigger map (each browser remembers it); on a phone it is the sheet.
  const [panelOpen, setPanelOpen] = useState(() => localStorage.getItem('highland-run.panel') !== 'closed');
  useEffect(() => localStorage.setItem('highland-run.panel', panelOpen ? 'open' : 'closed'), [panelOpen]);
  const folded = !mobile && !panelOpen;
  const days = useMemo(() => planDays(trip, variant), [trip, variant]);
  const routes = useDayRoutes(trip.days);
  const [overviewTick, setOverviewTick] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [mode, setModeState] = useState<Mode>(() => (sessionStorage.getItem(MODE_KEY) === 'list' ? 'list' : 'day'));
  const setMode = (m: Mode) => {
    sessionStorage.setItem(MODE_KEY, m);
    setModeState(m);
  };

  // No day open ('') shows the whole trip; a day of the other way home falls back to the first day.
  const found = days.findIndex((d) => d.id === selectedDayId);
  const idx = selectedDayId === '' ? -1 : Math.max(0, found);
  const day: Day | undefined = idx >= 0 ? days[idx] : undefined;
  const [refitTick, setRefitTick] = useState(0);
  const chapter = trip.chapters.find((c) => c.id === day?.chapterId);
  const chapterNum = roman(trip.chapters.findIndex((c) => c.id === day?.chapterId));

  const [filter, setFilter] = useMapFilter();
  // Folded: the Filter button opens it when needed, so the map stays clear.
  const [filterOpen, setFilterOpen] = useState(false);
  // Planning a day shows the ideas near it; the whole trip (no day open) shows them all.
  const scope: 'day' | 'trip' = day ? 'day' : 'trip';
  useEffect(() => {
    if (selectedDayId === '') setOverviewTick((x) => x + 1);
  }, [selectedDayId]);

  const [sheet, setSheet] = useState<Sheet>('peek');
  const sheetRef = useRef<HTMLElement>(null);
  const [sheetH, setSheetH] = useState(0);
  useEffect(() => {
    const el = sheetRef.current;
    if (!mobile || !el) return;
    const ro = new ResizeObserver(() => setSheetH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [mobile, mode]);
  const drag = useRef<{ y: number; h: number; last: number; moved: boolean } | null>(null);
  const sheetDown = (e: PointerEvent<HTMLButtonElement>) => {
    const h = sheetRef.current?.offsetHeight ?? 0;
    drag.current = { y: e.clientY, h, last: h, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const sheetMove = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    const el = sheetRef.current;
    if (!d || !el) return;
    const dy = d.y - e.clientY;
    if (!d.moved && Math.abs(dy) > 6) {
      d.moved = true;
      el.classList.add('sheet-dragging'); // follows the finger, no animation
    }
    if (!d.moved) return;
    d.last = Math.max(90, Math.min(mapHeight(el) - 10, d.h + dy));
    el.style.height = d.last + 'px';
  };
  const sheetUp = () => {
    const d = drag.current;
    const el = sheetRef.current;
    drag.current = null;
    if (!d || !el) return;
    el.classList.remove('sheet-dragging');
    el.style.height = '';
    if (!d.moved) return setSheet((s) => (s === 'peek' ? 'half' : s === 'half' ? 'full' : 'peek'));
    // Snap to the height nearest to where the finger let go; a clear swipe moves at least one step.
    const total = mapHeight(el);
    const peek = ((el.querySelector('.day-head') as HTMLElement | null)?.offsetHeight ?? 160) + 20;
    const order: Sheet[] = ['peek', 'half', 'full'];
    const heights = [peek, total * 0.55, total - 10];
    let i = heights.reduce((best, h, k) => (Math.abs(h - d.last) < Math.abs(heights[best] - d.last) ? k : best), 0);
    const from = order.indexOf(sheet);
    const swipe = d.last - d.h;
    if (i === from && Math.abs(swipe) > 40) i = Math.max(0, Math.min(2, from + (swipe > 0 ? 1 : -1)));
    setSheet(order[i]);
  };
  const planDayIds = useMemo(() => new Set(days.map((d) => d.id)), [days]);
  const counts = useMemo(() => {
    const c: Record<MapCategory, number> = { main: 0, side: 0, idea: 0, skipped: 0 };
    for (const q of trip.quests) {
      if (filter.tag !== 'all' && q.tag !== filter.tag) continue;
      const cat = mapCategory(trip, q, planDayIds);
      if (cat) c[cat]++;
    }
    return c;
  }, [trip, planDayIds, filter.tag]);
  const placedChallenges = trip.challenges.filter((c) => c.lat !== undefined).length;
  // The names are a button of their own, not part of the filter.
  const filtered = JSON.stringify({ ...filter, names: false }) !== JSON.stringify(DEFAULT_FILTER);

  const over = useMemo(() => new Set(trip.days.filter((d) => !d.noRiding && !routes[d.id]?.pending && isOverLimit(trip, routes[d.id]?.km)).map((d) => d.id)), [trip, routes]);

  const totals = useMemo(() => {
    let km = 0;
    let min = 0;
    for (const d of days) {
      const r = routes[d.id];
      if (r) {
        km += r.km;
        min += r.min;
      }
    }
    return { km, min };
  }, [days, routes]);

  const padding: Padding = mobile ? { top: 60, bottom: Math.min(sheetH, 420) + 24, left: 24, right: 50 } : { top: 70, bottom: 60, left: 50, right: 70 };

  /** A click on a day opens it; a click on the open day closes it again (the whole trip). */
  const selectDay = (d: Day) => {
    if (mode === 'day' && d.id === day?.id) return onSelectDay('');
    if (d.variant && d.variant !== variant) onVariant(d.variant);
    onSelectDay(d.id);
  };

  const modeSwitch = (
    <div className="seg mode-switch" role="group" aria-label={t('itin.mode')}>
      <button type="button" className={mode === 'day' ? 'on' : ''} aria-pressed={mode === 'day'} onClick={() => setMode('day')} title={t('itin.byDay')}>
        <Icon name="map" size={15} /> <span>{t('itin.byDay')}</span>
      </button>
      <button type="button" className={mode === 'list' ? 'on' : ''} aria-pressed={mode === 'list'} onClick={() => setMode('list')} title={t('itin.overview')}>
        <Icon name="list" size={15} /> <span>{t('itin.overview')}</span>
      </button>
    </div>
  );

  const openDay = (id: string) => {
    onSelectDay(id);
    setMode('day');
  };

  if (mode === 'list')
    return (
      <div className="route-view route-list">
        <DayStrip
          trip={trip}
          variant={variant}
          selectedDayId={day?.id ?? null}
          onSelect={(d) => {
            selectDay(d);
            setMode('day');
          }}
          onVariant={onVariant}
          lead={modeSwitch}
          over={over}
          onGo={onGo}
          onSelectId={openDay}
        />
        <Board variant={variant} routes={routes} selectedDayId={day?.id ?? null} onOpenDay={openDay} onGo={onGo} />
        <div className="print-only">
          <Itinerary variant={variant} onOpenDay={openDay} />
        </div>
      </div>
    );

  return (
    <div className={'route-view' + (folded ? ' panel-closed' : '')} style={{ '--sheet-h': sheetH + 'px' } as CSSProperties}>
      <DayStrip trip={trip} variant={variant} selectedDayId={day?.id ?? null} onSelect={selectDay} onVariant={onVariant} lead={modeSwitch} over={over} onGo={onGo} onSelectId={onSelectDay} />
      <aside className={'planner sheet-' + sheet} ref={sheetRef}>
        <button
          type="button"
          className="sheet-handle"
          onPointerDown={sheetDown}
          onPointerMove={sheetMove}
          onPointerUp={sheetUp}
          onPointerCancel={sheetUp}
          aria-label={sheet === 'full' ? t('sheet.less') : t('sheet.more')}
          aria-expanded={sheet !== 'peek'}
        >
          <span />
        </button>
        {day ? (
          <DayPanel
            key={day.id}
            day={day}
            num={idx + 1}
            route={routes[day.id]}
            chapter={chapter}
            chapterNum={chapterNum}
            onPrev={idx > 0 ? () => onSelectDay(days[idx - 1].id) : undefined}
            onNext={idx < days.length - 1 ? () => onSelectDay(days[idx + 1].id) : undefined}
            onSelectDay={onSelectDay}
            onGo={onGo}
            variant={variant}
            onFocusMap={() => setRefitTick((x) => x + 1)}
          />
        ) : (
          <TripList days={days} routes={routes} variant={variant} over={over} onOpen={onSelectDay} />
        )}
      </aside>

      <div className="route-map">
        <button
          type="button"
          className="panel-tab"
          onClick={() => setPanelOpen((o) => !o)}
          aria-expanded={!folded}
          aria-label={folded ? t('panel.show') : t('panel.hide')}
          title={folded ? t('panel.show') : t('panel.hide')}
        >
          <Icon name={folded ? 'right' : 'left'} size={16} stroke={2.6} />
        </button>
        <MapView
          days={days}
          routes={routes}
          chapters={trip.chapters}
          crossings={trip.crossings}
          quests={trip.quests}
          riderCount={trip.riders.length}
          selectedDayId={day?.id ?? null}
          selectedDayNum={idx + 1}
          onSelectDay={onSelectDay}
          overviewTick={overviewTick}
          refitTick={refitTick}
          padding={padding}
          playing={playing}
          onPlayDay={onSelectDay}
          onPlayEnd={() => setPlaying(false)}
          onQuestAction={(qid, action, dayId) => {
            const q = trip.quests.find((x) => x.id === qid);
            if (!q) return;
            const name = tx(q.name);
            const target = dayId ?? day?.id;
            if (action === 'plan') {
              if (target) update((d) => planQuest(d, qid, target), t('undo.addedDay', { name, n: days.findIndex((x) => x.id === target) + 1 }));
            }
            else if (action === 'skip') update((d) => skipQuest(d, qid), t('undo.skipped', { name }));
            else if (action === 'restore') update((d) => restoreQuest(d, qid));
            else update((d) => setQuestKind(d, qid, action), t(action === 'main' ? 'undo.toMain' : 'undo.toSide', { name }));
          }}
          onRemoveStop={(stopId) => {
            if (!day) return;
            const s = day.stops.find((x) => x.id === stopId);
            update((d) => void removeStop(d, day.id, stopId), t('undo.toIdeas', { name: tx(s?.name) }));
          }}
          filter={filter}
          challenges={trip.challenges}
          onOpenChallenges={() => onGo('challenges')}
          variant={variant}
          scope={scope}
          onOpenStays={() => onGo('stays')}
          onAddPoint={(p, where, dayId) => {
            const target = dayId ?? day?.id;
            if (where === 'day' && target) update((d) => void addPlaceToDay(d, target, { name: p.name, lat: p.lat, lon: p.lon, kind: 'sight' }), t('undo.addedDay', { name: p.name, n: days.findIndex((x) => x.id === target) + 1 }));
            else if (where === 'idea') update((d) => void addIdea(d, { ...p, ...(day ? { dayId: day.id } : {}) }, me), t('undo.idea', { name: p.name }));
          }}
        />
        <div className="map-summary">
          <span className="chip chip-dark">
            {t('plan')} {variant}
          </span>
          <span>
            {t('summary.days', { n: days.length })} · {fmtKm(totals.km, lang, true)} · {t('summary.riding', { time: fmtDuration(totals.min, lang, 'hours') })}
          </span>
        </div>
        <div className="map-tools">
          <button
            type="button"
            className={'btn btn-map' + (!day ? ' btn-on' : '')}
            aria-pressed={!day}
            onClick={() => {
              onSelectDay('');
              setOverviewTick((x) => x + 1);
            }}
            title={t('map.wholeHint')}
          >
            <Icon name="fit" /> <span>{t('map.whole')}</span>
          </button>
          <button type="button" className={'btn btn-map btn-play' + (playing ? ' btn-on' : '')} onClick={() => setPlaying((p) => !p)} title={playing ? t('map.stop') : t('map.play')}>
            <Icon name={playing ? 'pause' : 'play'} /> <span>{playing ? t('map.stop') : t('map.play')}</span>
          </button>
          <button
            type="button"
            className={'btn btn-map btn-names' + (filter.names ? ' btn-on' : '')}
            aria-pressed={filter.names}
            onClick={() => setFilter({ ...filter, names: !filter.names })}
            title={t(filter.names ? 'map.namesHide' : 'map.namesShow')}
          >
            <Icon name="tag" /> <span>{t('map.names')}</span>
          </button>
          <button type="button" className={'btn btn-map btn-filter' + (filterOpen ? ' btn-on' : '') + (filtered ? ' filtered' : '')} onClick={() => setFilterOpen((o) => !o)} aria-expanded={filterOpen} title={t('mapf.title')}>
            <Icon name="filter" /> <span>{t('mapf.button')}</span>
          </button>
        </div>
        <div className={'map-filter' + (filterOpen ? ' open' : '')} role="group" aria-label={t('mapf.title')}>
          <div className="mapf-row">
            {(['main', 'side', 'idea', 'skipped'] as MapCategory[]).map((c) => (
              <button key={c} type="button" className={'mapf-chip' + (filter[c] ? ' on' : '')} aria-pressed={filter[c]} onClick={() => setFilter({ ...filter, [c]: !filter[c] })}>
                <span className={'qpin qpin-mini qpin-' + (c === 'side' ? 'planned' : c)} /> {t(('mapf.' + c) as 'mapf.main')} <span className="mapf-count">{counts[c]}</span>
              </button>
            ))}
            <button type="button" className={'mapf-chip' + (filter.challenges ? ' on' : '')} aria-pressed={filter.challenges} onClick={() => setFilter({ ...filter, challenges: !filter.challenges })}>
              <span className="cpin cpin-mini" /> {t('mapf.challenges')} <span className="mapf-count">{placedChallenges}</span>
            </button>
            <button type="button" className={'mapf-chip' + (filter.routes ? ' on' : '')} aria-pressed={filter.routes} onClick={() => setFilter({ ...filter, routes: !filter.routes })}>
              <span className="legend-route" /> {t('mapf.routes')}
            </button>
          </div>
          <div className="mapf-row">
            <select className="mapf-tag" value={filter.tag} onChange={(e) => setFilter({ ...filter, tag: e.target.value as QuestTag | 'all' })} aria-label={t('mapf.tag.all')}>
              {(['all', 'culture', 'nature', 'ride', 'fun', 'food'] as const).map((x) => (
                <option key={x} value={x}>
                  {t(('mapf.tag.' + x) as 'mapf.tag.all')}
                </option>
              ))}
            </select>
            {filtered && (
              <button type="button" className="link-btn small" onClick={() => setFilter({ ...DEFAULT_FILTER, names: filter.names })}>
                {t('mapf.reset')}
              </button>
            )}
            <span className="legend-item">
              <span className="legend-ferry" /> {t('ferry')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
