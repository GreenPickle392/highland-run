import { useState } from 'react';
import type { PackCat, PackItem } from '../types';
import { activePacking, campingOn, packProgress, uid, unassignedGroupKit } from '../lib/plan';
import { PACK_CATS } from '../data/extras';
import { FACTS } from '../data/facts';
import { useStore } from '../store';
import { Icon, type IconName } from './Icons';
import { RiderToken } from './ui';

const CAT_ICON: Record<PackCat, IconName> = { docs: 'ticket', bike: 'bike', gear: 'bag', weather: 'rain', tech: 'plug', ferry: 'ferry', health: 'heart', group: 'crew', camping: 'tent' };

export function PackingView({ onVote, onTravel }: { onVote: () => void; onTravel: () => void }) {
  const { trip, me, t, rn } = useStore();
  const camping = campingOn(trip);
  const mine = packProgress(trip, me);
  const pct = mine.total ? Math.round((mine.done / mine.total) * 100) : 0;
  const open = unassignedGroupKit(trip).length;
  const groupTotal = activePacking(trip).filter((i) => i.group).length;

  return (
    <div className="page packing">
      <header className="page-head">
        <div>
          <h1>{t('pack.title')}</h1>
          <p className="muted intro">{t('pack.intro')}</p>
        </div>
      </header>

      <div className="pack-top">
        <section className="card pack-me">
          <div className="pack-me-head">
            <b>{t('pack.mine', { n: mine.done, total: mine.total })}</b>
            <span className="pack-pct">{pct}%</span>
          </div>
          <div className="bar">
            <span style={{ width: pct + '%' }} />
          </div>
          <p className="small muted">{open ? t('pack.groupOpen', { n: open, total: groupTotal }) : t('pack.groupDone')}</p>
        </section>
        <section className="card pack-crew">
          <h2 className="card-title">
            <Icon name="crew" /> {t('pack.crew')}
          </h2>
          <ul className="crew-bars">
            {trip.riders.map((r) => {
              const p = packProgress(trip, r.id);
              const x = p.total ? Math.round((p.done / p.total) * 100) : 0;
              return (
                <li key={r.id} className={r.id === me ? 'me' : ''} title={`${rn(r)}: ${p.done}/${p.total}`}>
                  <RiderToken rider={r} size={20} />
                  <span className="bar bar-thin">
                    <span style={{ width: x + '%', background: r.color }} />
                  </span>
                  <span className="small">{x}%</span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <details className="card before-go">
        <summary>
          <Icon name="info" /> <b>{t('pack.before')}</b> <span className="small muted">{t('pack.beforeHint')}</span>
        </summary>
        <ul>
          {FACTS.filter((f) => f.kind === 'useful').map((f, i) => (
            <li key={i}>
              <Icon name="check" size={15} stroke={2.6} /> <TxSpan text={f.text} />
            </li>
          ))}
        </ul>
        <button type="button" className="btn btn-small before-go-more" onClick={onTravel}>
          <Icon name="compass" size={14} /> {t('travel.open')} <Icon name="right" size={14} />
        </button>
      </details>

      <div className="pack-grid">
        {PACK_CATS.map((cat) =>
          cat === 'camping' && !camping ? (
            <section key={cat} className="card pack-cat pack-off">
              <h2 className="pack-cat-head">
                <Icon name={CAT_ICON[cat]} /> {t('pack.cat.camping')}
              </h2>
              <p className="small muted">{t('pack.campingOff')}</p>
              <button type="button" className="btn btn-small" onClick={onVote}>
                <Icon name="vote" size={15} /> {t('pack.toVote')}
              </button>
            </section>
          ) : (
            <PackCategory key={cat} cat={cat} />
          ),
        )}
      </div>
    </div>
  );
}

function TxSpan({ text }: { text: PackItem['name'] }) {
  const { tx } = useStore();
  return <span>{tx(text)}</span>;
}

function PackCategory({ cat }: { cat: PackCat }) {
  const { trip, update, me, t } = useStore();
  const [draft, setDraft] = useState('');
  const items = trip.packing.filter((i) => i.cat === cat);
  const isGroup = cat === 'group';
  const mineDone = me ? items.filter((i) => (i.group ? i.bringer === me && i.done.includes(me) : i.done.includes(me))).length : 0;
  const mineTotal = me ? items.filter((i) => (i.group ? i.bringer === me : !i.skip?.includes(me))).length : 0;
  const add = () => {
    const name = draft.trim();
    if (!name) return;
    update((d) => void d.packing.push({ id: uid('pk'), cat, name, done: [], ...(isGroup ? { group: true } : {}) }));
    setDraft('');
  };
  return (
    <section className={'card pack-cat' + (isGroup ? ' pack-group' : '')}>
      <h2 className="pack-cat-head">
        <Icon name={CAT_ICON[cat]} /> {t(('pack.cat.' + cat) as 'pack.cat.docs')}
        {mineTotal > 0 && (
          <span className={'chip chip-small' + (mineDone === mineTotal ? ' chip-green' : '')}>
            {mineDone}/{mineTotal}
          </span>
        )}
      </h2>
      {isGroup && <p className="small muted">{t('pack.groupHint')}</p>}
      <ul className="pack-items">
        {items.map((it) => (it.group ? <GroupRow key={it.id} it={it} /> : <ItemRow key={it.id} it={it} />))}
      </ul>
      <form
        className="pack-add"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t('pack.addPh')} aria-label={t('pack.add')} />
        <button type="submit" className="icon-btn icon-btn-small" disabled={!draft.trim()} aria-label={t('pack.add')} title={t('pack.add')}>
          <Icon name="plus" size={15} stroke={2.6} />
        </button>
      </form>
    </section>
  );
}

function useItemEdit(id: string) {
  const { update } = useStore();
  return (fn: (x: PackItem) => void) =>
    update((d) => {
      const x = d.packing.find((y) => y.id === id);
      if (x) fn(x);
    });
}

const toggleIn = (list: string[] | undefined, id: string) => (list?.includes(id) ? list.filter((v) => v !== id) : [...(list ?? []), id]);

function ItemRow({ it }: { it: PackItem }) {
  const { trip, update, me, t, tx, rn } = useStore();
  const edit = useItemEdit(it.id);
  const done = !!me && it.done.includes(me);
  const skipped = !!me && !!it.skip?.includes(me);
  const others = it.done.map((id) => rn(trip.riders.find((r) => r.id === id))).join(', ');
  return (
    <li className={'pack-item' + (done ? ' done' : '') + (skipped ? ' skipped' : '')}>
      <label>
        <input type="checkbox" checked={done} disabled={!me || skipped} onChange={() => me && edit((x) => void (x.done = toggleIn(x.done, me)))} />
        <span className="pack-text">
          <span className="pack-name">{tx(it.name)}</span>
          {it.note && <span className="pack-note">{tx(it.note)}</span>}
        </span>
      </label>
      <span className="pack-count small" title={others || t('pack.nobodyYet')}>
        {it.done.length}/{trip.riders.length}
      </span>
      <span className="pack-tools">
        <button
          type="button"
          className={'link-btn small' + (skipped ? ' on' : '')}
          onClick={() =>
            me &&
            edit((x) => {
              x.skip = toggleIn(x.skip, me);
              if (!x.skip.length) delete x.skip;
              x.done = x.done.filter((v) => v !== me);
            })
          }
          disabled={!me}
          title={t('pack.skipHint')}
        >
          {skipped ? t('pack.needIt') : t('pack.skip')}
        </button>
        <button
          type="button"
          className="icon-btn icon-btn-small pack-del"
          onClick={() => update((d) => void (d.packing = d.packing.filter((x) => x.id !== it.id)), t('undo.deleted', { name: tx(it.name) }))}
          aria-label={t('delete')}
          title={t('delete')}
        >
          <Icon name="x" size={13} stroke={2.6} />
        </button>
      </span>
    </li>
  );
}

function GroupRow({ it }: { it: PackItem }) {
  const { trip, update, me, t, tx, rn } = useStore();
  const edit = useItemEdit(it.id);
  const bringer = trip.riders.find((r) => r.id === it.bringer);
  const mine = !!me && it.bringer === me;
  const packed = !!it.bringer && it.done.includes(it.bringer);
  return (
    <li className={'pack-item pack-group-item' + (packed ? ' done' : '')}>
      <label>
        <input type="checkbox" checked={packed} disabled={!mine} onChange={() => me && edit((x) => void (x.done = toggleIn(x.done, me)))} title={mine ? '' : t('pack.onlyBringer')} />
        <span className="pack-text">
          <span className="pack-name">{tx(it.name)}</span>
          {it.note && <span className="pack-note">{tx(it.note)}</span>}
        </span>
      </label>
      <span className="pack-bringer">
        {bringer && <RiderToken rider={bringer} size={18} />}
        <select
          value={it.bringer ?? ''}
          onChange={(e) =>
            edit((x) => {
              x.bringer = e.target.value || undefined;
              x.done = [];
            })
          }
          aria-label={t('pack.who')}
          className={bringer ? '' : 'todo'}
        >
          <option value="">{t('pack.who')}</option>
          {trip.riders.map((r) => (
            <option key={r.id} value={r.id}>
              {rn(r)}
            </option>
          ))}
        </select>
        {!bringer && me && (
          <button type="button" className="link-btn small" onClick={() => edit((x) => void (x.bringer = me))}>
            {t('pack.iBring')}
          </button>
        )}
      </span>
      <button
        type="button"
        className="icon-btn icon-btn-small pack-del"
        onClick={() => update((d) => void (d.packing = d.packing.filter((x) => x.id !== it.id)), t('undo.deleted', { name: tx(it.name) }))}
        aria-label={t('delete')}
        title={t('delete')}
      >
        <Icon name="x" size={13} stroke={2.6} />
      </button>
    </li>
  );
}
