import { Fragment, useMemo, useRef, useState, type CSSProperties, type DragEvent } from 'react';
import type { Day, Stop, Variant } from '../types';
import type { DayRoute } from '../lib/useRoutes';
import { moveRunTo, sharedRuns, splitChapterAt } from '../lib/chapters';
import { dayDates, insertCostKm, isOverLimit, moveDay, moveStopToDay, planQuest, questState, removeSaveKm, sharedDays, variantDays } from '../lib/plan';
import { nightKind, stayOfNight } from '../lib/stays';
import { both, fmtDate, fmtDuration, fmtKm } from '../i18n';
import { useStore } from '../store';
import { Icon, kindIcon } from './Icons';
import { PlacePhoto } from './Photo';
import { KmLimitField, Stamp } from './ui';
import { ChapterEditor, roman } from './Chapters';
import { MoveSheet, type MoveWhat } from './MoveSheet';
import type { Tab } from './StartView';

type Drag = { kind: 'stop'; dayId: string; stopId: string } | { kind: 'idea'; questId: string } | { kind: 'day'; dayId: string } | { kind: 'run'; index: number };
type Over = { kind: 'stop'; dayId: string; index: number } | { kind: 'day'; beforeId: string | null; dayId: string; side: 'l' | 'r' } | { kind: 'run'; index: number } | null;

interface Props {
  variant: Variant;
  routes: Record<string, DayRoute>;
  selectedDayId: string | null;
  onOpenDay: (id: string) => void;
  onGo: (tab: Tab) => void;
}

/**
 * The whole plan as a board: one column per day under its chapter. Drag stops between days, drag a day to another
 * place, drag a chapter by its handle; the ideas column on the left drags onto days too. While dragging, both days show
 * how long they would get. Every card also has a menu (phones and keyboards).
 */
/** Where a day starts, where we sleep and the ferry: they stay put when stops are dragged around. */
const isAnchor = (s: Stop) => s.kind === 'start' || s.kind === 'base' || s.kind === 'ferry';

export function Board({ variant, routes, selectedDayId, onOpenDay, onGo }: Props) {
  const { trip, update, t, tx, lang } = useStore();
  const dates = dayDates(trip);
  const shared = sharedDays(trip);
  const tail = variantDays(trip, variant);
  const runs = sharedRuns(trip);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const [over, setOverState] = useState<Over>(null);
  const overRef = useRef<Over>(null);
  const setOver = (o: Over) => {
    overRef.current = o;
    setOverState((cur) => (JSON.stringify(cur) === JSON.stringify(o) ? cur : o));
  };
  const [moving, setMoving] = useState<MoveWhat | null>(null);
  const [editing, setEditing] = useState<{ id: string; el: HTMLElement } | null>(null);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<'all' | 'main' | 'side'>('all');
  // On a phone the days come first; the ideas fold open with one tap.
  const [ideasOpen, setIdeasOpen] = useState(() => !window.matchMedia('(max-width: 899px)').matches);

  const ideas = useMemo(
    () =>
      trip.quests
        .filter((x) => questState(trip, x) === 'idea')
        .sort((a, b) => b.votes.length - a.votes.length || tx(a.name).localeCompare(tx(b.name))),
    [trip, tx],
  );
  const shown = ideas.filter((x) => (kind === 'all' || x.kind === kind) && (!q.trim() || tx(x.name).toLowerCase().includes(q.trim().toLowerCase())));
  const days = [...shared, ...tail];
  const num = (id: string) => days.findIndex((d) => d.id === id) + 1;
  const totals = days.reduce((a, d) => ({ km: a.km + (d.noRiding ? 0 : (routes[d.id]?.km ?? 0)), min: a.min + (d.noRiding ? 0 : (routes[d.id]?.min ?? 0)) }), { km: 0, min: 0 });

  const start = (e: DragEvent, d: Drag) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', JSON.stringify(d));
    dragRef.current = d;
    // Changing the page under the pointer at once can cancel the drag in some browsers.
    setTimeout(() => setDrag(d), 0);
  };
  const end = () => {
    dragRef.current = null;
    setDrag(null);
    setOver(null);
  };
  const hover = (e: DragEvent, o: Over) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    setOver(o);
  };

  /** Where the dragged stop or idea is, for the estimates. */
  const point = (d: Drag | null) => {
    if (d?.kind === 'stop') return trip.days.find((x) => x.id === d.dayId)?.stops.find((s) => s.id === d.stopId);
    if (d?.kind === 'idea') return trip.quests.find((x) => x.id === d.questId);
    return undefined;
  };

  const drop = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const d = dragRef.current;
    const o = overRef.current;
    end();
    if (!d || !o) return;
    if (d.kind === 'stop' && o.kind === 'stop') {
      const name = tx(point(d)?.name);
      const fromDay = trip.days.find((x) => x.id === d.dayId);
      const fromIdx = fromDay?.stops.findIndex((s) => s.id === d.stopId) ?? -1;
      // Inside the same day the stop leaves its old place first.
      const index = o.dayId === d.dayId && fromIdx >= 0 && fromIdx < o.index ? o.index - 1 : o.index;
      if (o.dayId === d.dayId && index === fromIdx) return;
      update((t2) => moveStopToDay(t2, d.dayId, d.stopId, o.dayId, index), o.dayId === d.dayId ? undefined : t('undo.movedTo', { name, n: num(o.dayId) }));
    } else if (d.kind === 'idea' && o.kind === 'stop') {
      const qq = trip.quests.find((x) => x.id === d.questId);
      update((t2) => planQuest(t2, d.questId, o.dayId, o.index), t('undo.added', { name: tx(qq?.name) }));
    } else if (d.kind === 'day' && o.kind === 'day') {
      const day = trip.days.find((x) => x.id === d.dayId);
      update((t2) => moveDay(t2, d.dayId, o.beforeId), t('undo.dayMoved', { name: tx(day?.title) }));
    } else if (d.kind === 'run' && o.kind === 'run' && d.index !== o.index) {
      const ch = trip.chapters.find((c) => c.id === runs[d.index]?.chapterId);
      update((t2) => moveRunTo(t2, d.index, o.index), t('undo.chMoved', { name: tx(ch?.name) }));
    }
  };

  /** Dropped below the last card: the day still ends where we sleep (the base or the ferry). */
  const endIndex = (d: Day) => {
    const last = d.stops[d.stops.length - 1];
    return d.stops.length > 1 && isAnchor(last) ? d.stops.length - 1 : d.stops.length;
  };
  /** A day still starts where it starts and ends where we sleep. */
  const clampIndex = (d: Day, i: number) => Math.max(d.stops[0] && isAnchor(d.stops[0]) ? 1 : 0, Math.min(endIndex(d), i));

  const kmLine = (d: Day) => {
    const r = routes[d.id];
    if (d.noRiding) return { text: t('day.rest'), over: false };
    if (!r) return { text: '–', over: false };
    const base = { text: fmtKm(r.km, lang, r.pending || r.approx), over: !r.pending && isOverLimit(trip, r.km) };
    const p = point(drag);
    if (!p || !over || over.kind !== 'stop' || !drag || (drag.kind !== 'stop' && drag.kind !== 'idea')) return base;
    const isSource = drag.kind === 'stop' && drag.dayId === d.id;
    const isTarget = over.dayId === d.id;
    if (isSource === isTarget) return base;
    let after = r.km;
    if (isSource) {
      const idx = d.stops.findIndex((s) => drag.kind === 'stop' && s.id === drag.stopId);
      after -= removeSaveKm(d.stops, idx);
    } else after += insertCostKm(d.stops, over.index, p);
    return { text: `${fmtKm(r.km, lang)} → ${fmtKm(Math.max(0, after), lang, true)}`, over: isOverLimit(trip, after), change: after - r.km };
  };

  const nightLine = (d: Day) => {
    const k = nightKind(trip, d);
    if (k === 'stay') {
      const s = stayOfNight(trip, d.id)!;
      return (
        <>
          <span className="ellipsis">{tx(s.title)}</span> <Stamp status={s.status} />
        </>
      );
    }
    return <span className={k === 'open' ? 'bday-night-open' : ''}>{t(('night.' + k) as 'night.open')}</span>;
  };

  const dayCol = (d: Day, color: string) => {
    const km = kmLine(d);
    const stopOver = over?.kind === 'stop' && over.dayId === d.id ? over.index : -1;
    const dayOver = over?.kind === 'day' && over.dayId === d.id ? over.side : null;
    const part = d.variant ?? '';
    return (
      <article
        key={d.id}
        className={'bday' + (d.id === selectedDayId ? ' sel' : '') + (dayOver ? ' drop-' + dayOver : '') + (drag?.kind === 'day' && drag.dayId === d.id ? ' dragging' : '')}
        style={{ '--c': color } as CSSProperties}
        onDragOver={(e) => {
          const dd = dragRef.current;
          if (!dd) return;
          if (dd.kind === 'day') {
            const from = trip.days.find((x) => x.id === dd.dayId);
            if ((from?.variant ?? '') !== part) return;
            const r = e.currentTarget.getBoundingClientRect();
            const right = e.clientX > r.left + r.width / 2;
            const list = part ? tail : shared;
            const i = list.findIndex((x) => x.id === d.id);
            hover(e, { kind: 'day', dayId: d.id, side: right ? 'r' : 'l', beforeId: right ? (list[i + 1]?.id ?? null) : d.id });
          } else if (dd.kind === 'stop' || dd.kind === 'idea') hover(e, { kind: 'stop', dayId: d.id, index: endIndex(d) });
        }}
        onDrop={drop}
      >
        <header className="bday-head" draggable onDragStart={(e) => start(e, { kind: 'day', dayId: d.id })} onDragEnd={end} title={t('board.dragDay')}>
          <Icon name="grip" size={14} stroke={3} className="bday-grip" />
          <span className="bday-num">{num(d.id)}</span>
          <span className="bday-date">{fmtDate(dates[d.id], lang, 'long')}</span>
          {d.variant && <span className="chip chip-small">{d.variant}</span>}
        </header>
        <button type="button" className="bday-title" onClick={() => onOpenDay(d.id)} title={t('itin.hint')}>
          {tx(d.title)}
        </button>
        <div className={'bday-km' + (km.over ? ' over' : '') + ('change' in km && km.change !== undefined ? (km.change < 0 ? ' down' : ' up') : '')}>
          <Icon name={km.over ? 'warn' : 'route'} size={13} /> {km.text}
          {!d.noRiding && routes[d.id] && !('change' in km) && <span className="muted"> · {fmtDuration(routes[d.id].min, lang)}</span>}
        </div>
        <ol className="bstops">
          {d.stops.map((s, i) => {
            const qq = s.questId ? trip.quests.find((x) => x.id === s.questId) : undefined;
            const fixed = isAnchor(s);
            return (
              <li
                key={s.id}
                className={'bstop bstop-' + s.kind + (stopOver === i ? ' drop-before' : '') + (drag?.kind === 'stop' && drag.stopId === s.id ? ' dragging' : '') + (qq?.kind === 'main' ? ' bstop-mainq' : '')}
                draggable={!fixed}
                onDragStart={(e) => start(e, { kind: 'stop', dayId: d.id, stopId: s.id })}
                onDragEnd={end}
                onDragOver={(e) => {
                  const dd = dragRef.current;
                  if (dd?.kind !== 'stop' && dd?.kind !== 'idea') return;
                  const r = e.currentTarget.getBoundingClientRect();
                  hover(e, { kind: 'stop', dayId: d.id, index: clampIndex(d, i + (e.clientY > r.top + r.height / 2 ? 1 : 0)) });
                }}
              >
                <Icon name={kindIcon[s.kind]} size={13} />
                <span className="bstop-name">{tx(s.name)}</span>
                {!fixed && (
                  <button type="button" className="bstop-more" onClick={() => setMoving({ kind: 'stop', dayId: d.id, stopId: s.id })} aria-label={t('move.title', { name: tx(s.name) })} title={t('move.title', { name: tx(s.name) })}>
                    <Icon name="more" size={14} stroke={3} />
                  </button>
                )}
              </li>
            );
          })}
          <li className={'bstop-end' + (stopOver === d.stops.length ? ' drop-before' : '')} aria-hidden="true">
            {(drag?.kind === 'stop' || drag?.kind === 'idea') && stopOver >= 0 ? t('board.dropHere') : ''}
          </li>
        </ol>
        <button type="button" className="bday-night" onClick={() => onGo('stays')} title={t('night.label')}>
          <Icon name="bed" size={13} /> {nightLine(d)}
        </button>
      </article>
    );
  };

  const groups = (list: Day[], isShared: boolean) => {
    const out: { chapterId: string; days: Day[] }[] = [];
    for (const d of list) {
      const last = out[out.length - 1];
      if (last && last.chapterId === d.chapterId) last.days.push(d);
      else out.push({ chapterId: d.chapterId, days: [d] });
    }
    return out.map((g, gi) => {
      const ci = trip.chapters.findIndex((c) => c.id === g.chapterId);
      const ch = trip.chapters[ci];
      const color = ch?.color ?? '#14213D';
      const runIndex = isShared ? gi : -1;
      const stay = ch?.stay ? stayOfNight(trip, g.days[0].id) : undefined;
      return (
        <section
          key={g.chapterId + gi + (isShared ? 's' : 'v')}
          className={'bch' + (over?.kind === 'run' && over.index === runIndex && drag?.kind === 'run' && drag.index !== runIndex ? ' drop' : '') + (drag?.kind === 'run' && drag.index === runIndex ? ' dragging' : '')}
          style={{ '--c': color } as CSSProperties}
          onDragOver={(e) => {
            if (dragRef.current?.kind === 'run' && runIndex >= 0) hover(e, { kind: 'run', index: runIndex });
          }}
          onDrop={drop}
        >
          <header className="bch-band">
            {/* Stays in view while the board scrolls sideways (one day per screen on a phone). */}
            <div className="bch-band-in">
            {runIndex >= 0 && runs.length > 1 && (
              <span className="bch-grip" draggable onDragStart={(e) => start(e, { kind: 'run', index: runIndex })} onDragEnd={end} title={t('board.dragChapter')} aria-hidden="true">
                <Icon name="grip" size={15} stroke={3} />
              </span>
            )}
            <button type="button" className="bch-name" data-ch={g.chapterId} onClick={(e) => setEditing({ id: g.chapterId, el: e.currentTarget })} title={t('chapter.editHint')} aria-haspopup="dialog">
              {roman(ci)} · {ch ? tx(ch.name) : ''} <Icon name="edit" size={13} />
            </button>
            <span className="bch-sub">
              {ch?.stay ? (stay ? t('board.stayAt', { place: tx(stay.title) }) : t('chapter.stay')) : t('chapter.road')} · {(g.days.length === 1 ? t('chapter.oneDay') : t('chapter.days', { n: g.days.length }))}
            </span>
            </div>
          </header>
          <div className="bch-days">
            {g.days.map((d, i) => (
              <Fragment key={d.id}>
                {i > 0 && (
                  <button
                    type="button"
                    className="bsplit"
                    title={t('board.split', { n: num(d.id) })}
                    aria-label={t('board.split', { n: num(d.id) })}
                    onClick={(e) => {
                      const el = e.currentTarget.closest('.bch')?.querySelector<HTMLElement>('.bch-name') ?? e.currentTarget;
                      let made: string | null = null;
                      update((t2) => void (made = splitChapterAt(t2, d.id, both('chapter.newName'))), t('undo.chSplit', { name: tx(ch?.name) }));
                      // Name the new chapter right away.
                      setTimeout(() => {
                        const target = made && document.querySelector<HTMLElement>(`.bch-name[data-ch="${made}"]`);
                        if (made) setEditing({ id: made, el: target || el });
                      }, 0);
                    }}
                  >
                    <Icon name="scissors" size={13} />
                  </button>
                )}
                {dayCol(d, color)}
              </Fragment>
            ))}
          </div>
        </section>
      );
    });
  };

  return (
    <div className={'board-wrap' + (ideasOpen ? '' : ' ideas-closed')}>
      <aside className="board-ideas" aria-label={t('board.ideas')}>
        <button type="button" className="board-ideas-head" onClick={() => setIdeasOpen((o) => !o)} aria-expanded={ideasOpen}>
          <Icon name="quest" size={16} /> {t('board.ideas')} <span className="chip chip-small">{ideas.length}</span>
          <Icon name={ideasOpen ? 'left' : 'right'} size={14} className="board-ideas-fold" />
        </button>
        {ideasOpen && (
          <>
            <label className="search-field small-search">
              <Icon name="search" size={15} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('board.search')} aria-label={t('board.search')} />
            </label>
            <div className="seg seg-mini board-kinds" role="group">
              {(['all', 'main', 'side'] as const).map((k) => (
                <button key={k} type="button" className={kind === k ? 'on' : ''} aria-pressed={kind === k} onClick={() => setKind(k)}>
                  {t(('board.kind.' + k) as 'board.kind.all')} <span className="seg-votes">{k === 'all' ? ideas.length : ideas.filter((x) => x.kind === k).length}</span>
                </button>
              ))}
            </div>
            <ul className="bideas">
              {shown.map((x) => (
                <li key={x.id} className={'bidea' + (drag?.kind === 'idea' && drag.questId === x.id ? ' dragging' : '')} draggable onDragStart={(e) => start(e, { kind: 'idea', questId: x.id })} onDragEnd={end} title={tx(x.desc)}>
                  {x.wiki ? <PlacePhoto wiki={x.wiki} alt="" tag={x.tag} className="bidea-thumb" credit={false} /> : <span className="bidea-thumb" />}
                  <span className="bidea-name">
                    {tx(x.name)}
                    {x.kind === 'main' && <span className="quest-tag quest-tag-main">{t('quest.main')}</span>}
                  </span>
                  {x.votes.length > 0 && (
                    <span className="idea-votes">
                      <Icon name="heart" size={11} fill="currentColor" stroke={1} /> {x.votes.length}
                    </span>
                  )}
                  <button type="button" className="icon-btn icon-btn-small" onClick={() => setMoving({ kind: 'idea', questId: x.id })} aria-label={t('move.addTitle', { name: tx(x.name) })} title={t('move.addTitle', { name: tx(x.name) })}>
                    <Icon name="plus" size={14} stroke={2.6} />
                  </button>
                </li>
              ))}
              {shown.length === 0 && <li className="small muted pad-s">{t('board.noIdeas')}</li>}
            </ul>
            <p className="small muted board-hint">{t('board.ideasHint')}</p>
          </>
        )}
      </aside>

      <div className="board-main">
        <div className="board-tools">
          <div>
            <h2>{t('itin.title', { v: variant })}</h2>
            <p className="small muted">
              {t('summary.days', { n: days.length })} · {fmtKm(totals.km, lang, true)} · {t('summary.riding', { time: fmtDuration(totals.min, lang, 'hours') })} · {t('board.hint')}
            </p>
          </div>
          <div className="itin-tools">
            <KmLimitField compact />
            <button type="button" className="btn btn-small" onClick={() => window.print()}>
              <Icon name="print" size={15} /> {t('itin.print')}
            </button>
          </div>
        </div>
        <div className="board-scroll">
          <div className="board-track">
            {groups(shared, true)}
            {tail.length > 0 && (
              <div className="board-fork">
                <span>{t('tl.wayHome')}</span>
                <b>{variant}</b>
              </div>
            )}
            {groups(tail, false)}
          </div>
        </div>
      </div>

      {moving && <MoveSheet what={moving} variant={variant} onClose={() => setMoving(null)} />}
      {editing && <ChapterEditor key={editing.id} chapterId={editing.id} anchor={editing.el} onClose={() => setEditing(null)} onGo={onGo} />}
    </div>
  );
}
