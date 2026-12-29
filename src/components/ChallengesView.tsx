import { useState } from 'react';
import type { Challenge, ChallengeKind, Variant } from '../types';
import { dayNumber, leaderboard, nearestDay, uid } from '../lib/plan';
import { useStore } from '../store';
import { Icon, type IconName } from './Icons';
import { Modal, RiderToken, TokenRow } from './ui';

type Filter = 'all' | ChallengeKind | 'mine';
const KINDS: ChallengeKind[] = ['sport', 'fun', 'food', 'ride'];
export const CHALLENGE_ICON: Record<ChallengeKind, IconName> = { sport: 'flame', fun: 'smile', food: 'food', ride: 'route' };
const POINTS = [5, 10, 15, 20, 25, 30, 50];

export function ChallengesView({ onShowDay, variant }: { onShowDay: (dayId: string) => void; variant: Variant }) {
  const { trip, me, t } = useStore();
  const [filter, setFilter] = useState<Filter>('all');
  const [adding, setAdding] = useState(false);
  const test = (c: Challenge, f: Filter) => (f === 'all' ? true : f === 'mine' ? !!me && (c.in.includes(me) || c.done.includes(me)) : c.kind === f);
  const shown = trip.challenges.filter((c) => test(c, filter));

  return (
    <div className="page challenges">
      <header className="page-head">
        <div>
          <h1>{t('ch.title')}</h1>
          <p className="muted intro">{t('ch.intro')}</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
          <Icon name="plus" /> {t('ch.add')}
        </button>
      </header>

      <div className="ch-layout">
        <div>
          <div className="filters" role="group" aria-label={t('filter')}>
            {(['all', ...KINDS, 'mine'] as Filter[]).map((f) => (
              <button key={f} type="button" className={'chip chip-btn' + (filter === f ? ' on' : '')} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {f !== 'all' && f !== 'mine' && <Icon name={CHALLENGE_ICON[f]} size={14} />}
                {t(('ch.filter.' + f) as 'ch.filter.all')} <span className="chip-count">{trip.challenges.filter((c) => test(c, f)).length}</span>
              </button>
            ))}
          </div>
          <div className="ch-grid">
            {shown.map((c) => (
              <ChallengeCard key={c.id} c={c} variant={variant} onShowDay={onShowDay} />
            ))}
            {!shown.length && <div className="empty">{t('quest.none')}</div>}
          </div>
        </div>
        <Leaderboard />
      </div>
      {adding && <AddChallenge onClose={() => setAdding(false)} />}
    </div>
  );
}

function Leaderboard() {
  const { trip, me, t, rn } = useStore();
  const board = leaderboard(trip);
  const max = Math.max(1, ...board.map((b) => b.points));
  const anyone = board.some((b) => b.points > 0);
  const total = trip.challenges.reduce((a, c) => a + c.points, 0);
  return (
    <aside className="card leaderboard">
      <h2 className="card-title">
        <Icon name="trophy" /> {t('ch.board')}
      </h2>
      {!anyone && <p className="small muted">{t('ch.boardEmpty')}</p>}
      <ol className="board">
        {board.map((b, i) => {
          const r = trip.riders.find((x) => x.id === b.riderId);
          return (
            <li key={b.riderId} className={b.riderId === me ? 'me' : ''}>
              <span className="board-rank">{anyone && b.points > 0 ? i + 1 : '–'}</span>
              <RiderToken rider={r} size={22} />
              <span className="board-name ellipsis">{rn(r)}</span>
              <span className="board-bar">
                <span style={{ width: (b.points / max) * 100 + '%', background: r?.color }} />
              </span>
              <b className="board-pts">{b.points}</b>
            </li>
          );
        })}
      </ol>
      <p className="small muted">{t('ch.boardHint', { total })}</p>
    </aside>
  );
}

function ChallengeCard({ c, variant, onShowDay }: { c: Challenge; variant: Variant; onShowDay: (id: string) => void }) {
  const { trip, update, me, t, tx } = useStore();
  const isIn = !!me && c.in.includes(me);
  const isDone = !!me && c.done.includes(me);
  const near = c.lat !== undefined && c.lon !== undefined ? nearestDay(trip, variant, { lat: c.lat, lon: c.lon }) : null;
  const edit = (fn: (x: Challenge) => void) =>
    update((d) => {
      const x = d.challenges.find((y) => y.id === c.id);
      if (x) fn(x);
    });
  const toggle = (list: 'in' | 'done') =>
    me &&
    edit((x) => {
      const has = x[list].includes(me);
      x[list] = has ? x[list].filter((v) => v !== me) : [...x[list], me];
      // Doing it means you were in; leaving means you did not do it either.
      if (list === 'done' && !has && !x.in.includes(me)) x.in.push(me);
      if (list === 'in' && has) x.done = x.done.filter((v) => v !== me);
    });
  return (
    <article className={'card ch-card ch-' + c.kind + (isDone ? ' ch-done' : '')}>
      <div className="ch-head">
        <span className="ch-icon">
          <Icon name={CHALLENGE_ICON[c.kind]} size={20} />
        </span>
        <h3>{tx(c.name)}</h3>
        <span className="ch-points">{t('ch.points', { n: c.points })}</span>
      </div>
      <p className="small">{tx(c.desc)}</p>
      <div className="ch-meta">
        {c.where && <span className="chip chip-small">{tx(c.where)}</span>}
        {near && near.km < 40 && (
          <button type="button" className="chip chip-btn chip-small" onClick={() => onShowDay(near.day.id)}>
            <Icon name="map" size={13} /> {t('quest.onDay', { n: dayNumber(trip, near.day.id) })}
          </button>
        )}
      </div>
      <div className="ch-people">
        {c.in.length > 0 ? (
          <>
            <TokenRow riders={trip.riders} ids={c.in} max={6} size={18} />
            <span className="small muted">
              {t('ch.inCount', { n: c.in.length })}
              {c.done.length > 0 && ` · ${t('ch.doneCount', { n: c.done.length })}`}
            </span>
          </>
        ) : (
          <span className="small muted">{t('ch.nobody')}</span>
        )}
      </div>
      <div className="ch-actions">
        <button type="button" className={'want-btn' + (isIn ? ' on' : '')} onClick={() => toggle('in')} disabled={!me} aria-pressed={isIn}>
          <Icon name="heart" size={15} fill={isIn ? 'currentColor' : 'none'} /> {isIn ? t('ch.youreIn') : t('ch.imIn')}
        </button>
        <button type="button" className={'btn btn-small done-btn' + (isDone ? ' on' : '')} onClick={() => toggle('done')} disabled={!me} aria-pressed={isDone}>
          <Icon name="check" size={15} stroke={2.6} /> {isDone ? t('ch.didIt') : t('ch.done')}
        </button>
        <button
          type="button"
          className="icon-btn icon-btn-small ch-del"
          onClick={() => update((d) => void (d.challenges = d.challenges.filter((x) => x.id !== c.id)), t('undo.deleted', { name: tx(c.name) }))}
          aria-label={t('delete')}
          title={t('delete')}
        >
          <Icon name="trash" size={14} />
        </button>
      </div>
    </article>
  );
}

function AddChallenge({ onClose }: { onClose: () => void }) {
  const { update, t } = useStore();
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [kind, setKind] = useState<ChallengeKind>('fun');
  const [points, setPoints] = useState(10);
  return (
    <Modal title={t('ch.add')} onClose={onClose}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          update((d) => void d.challenges.unshift({ id: uid('ch'), kind, points, name: name.trim(), desc: desc.trim(), in: [], done: [] }), t('undo.added', { name: name.trim() }));
          onClose();
        }}
      >
        <label className="field">
          <span>{t('ch.name')}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('ch.namePh')} />
        </label>
        <label className="field">
          <span>{t('ch.desc')}</span>
          <input value={desc} onChange={(e) => setDesc(e.target.value)} />
        </label>
        <div className="field-row">
          <label className="field">
            <span>{t('ch.kind')}</span>
            <select value={kind} onChange={(e) => setKind(e.target.value as ChallengeKind)}>
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {t(('ch.filter.' + k) as 'ch.filter.all')}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t('ch.pointsLabel')}</span>
            <select value={points} onChange={(e) => setPoints(Number(e.target.value))}>
              {POINTS.map((p) => (
                <option key={p} value={p}>
                  {t('ch.points', { n: p })}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>
            {t('cancel')}
          </button>
          <button type="submit" className="btn btn-primary" disabled={!name.trim()}>
            {t('ch.create')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
