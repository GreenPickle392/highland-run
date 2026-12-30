import { useMemo } from 'react';
import type { Variant } from '../types';
import { addCostKm, dayDates, isOverLimit, kmLimit, moveStopToDay, planDays, planQuest, removeSaveKm, removeStop } from '../lib/plan';
import { useDayRoutes } from '../lib/useRoutes';
import { fmtDate, fmtKm } from '../i18n';
import { useStore } from '../store';
import { Icon } from './Icons';
import { Modal } from './ui';

export type MoveWhat = { kind: 'stop'; dayId: string; stopId: string } | { kind: 'idea'; questId: string };

/**
 * Pick the day for a stop or an idea. Every day shows how long it gets (rough estimate until the route is
 * recalculated), the best fit is marked, days over the limit are red.
 */
export function MoveSheet({ what, variant, onClose, onMoved }: { what: MoveWhat; variant: Variant; onClose: () => void; onMoved?: (dayId: string) => void }) {
  const { trip, update, t, tx, lang } = useStore();
  const days = useMemo(() => planDays(trip, variant), [trip, variant]);
  const routes = useDayRoutes(days);
  const dates = dayDates(trip);
  const from = what.kind === 'stop' ? trip.days.find((d) => d.id === what.dayId) : undefined;
  const stopIdx = from && what.kind === 'stop' ? from.stops.findIndex((s) => s.id === what.stopId) : -1;
  const stop = from?.stops[stopIdx];
  const quest = what.kind === 'idea' ? trip.quests.find((q) => q.id === what.questId) : undefined;
  const point = stop ?? quest;
  const name = stop ? tx(stop.name) : quest ? tx(quest.name) : '';
  if (!point) return null;

  const rows = days
    .filter((d) => d.id !== from?.id)
    .map((d) => {
      const before = d.noRiding ? 0 : (routes[d.id]?.km ?? 0);
      const cost = addCostKm(d.stops, point);
      const after = before + cost;
      return { d, num: planDays(trip, variant).indexOf(d) + 1, before, after, cost, over: isOverLimit(trip, after) };
    });
  const best = rows.filter((r) => !r.over).sort((a, b) => a.cost - b.cost)[0];
  const saves = from && stopIdx >= 0 ? removeSaveKm(from.stops, stopIdx) : 0;

  const pick = (dayId: string, num: number) => {
    if (what.kind === 'stop') update((d) => moveStopToDay(d, what.dayId, what.stopId, dayId), t('undo.movedTo', { name, n: num }));
    else update((d) => planQuest(d, what.questId, dayId), t('undo.added', { name }));
    onMoved?.(dayId);
    onClose();
  };

  return (
    <Modal title={what.kind === 'stop' ? t('move.title', { name }) : t('move.addTitle', { name })} onClose={onClose} className="sheet">
      {from && saves >= 1 && <p className="small muted move-sub">{t('move.shorter', { n: planDays(trip, variant).indexOf(from) + 1, km: Math.round(saves) })}</p>}
      <ul className="move-list">
        {rows.map((r) => (
          <li key={r.d.id}>
            <button type="button" className={'move-row' + (r === best ? ' best' : '') + (r.over ? ' over' : '')} onClick={() => pick(r.d.id, r.num)}>
              <span className="move-num">{r.num}</span>
              <span className="move-day">
                <b>
                  {fmtDate(dates[r.d.id], lang, 'long')} · {tx(r.d.title)}
                </b>
                <span className="small">
                  {r.d.noRiding && r.before === 0 ? t('move.plusKm', { km: Math.round(r.cost) }) : `${fmtKm(r.before, lang)} → ${fmtKm(r.after, lang, true)}`}
                  {r === best && <span className="move-tag">{t('move.best')}</span>}
                  {r.over && <span className="move-tag move-tag-over">{t('move.over', { limit: kmLimit(trip) })}</span>}
                </span>
              </span>
              <Icon name="right" size={16} />
            </button>
          </li>
        ))}
      </ul>
      <div className="form-actions">
        {what.kind === 'stop' && stop && (
          <button
            type="button"
            className="btn"
            onClick={() => {
              update((d) => void removeStop(d, what.dayId, what.stopId), t('undo.toIdeas', { name }));
              onClose();
            }}
          >
            <Icon name="undo" size={15} /> {t('move.toIdeas')}
          </button>
        )}
        <span className="grow" />
        <button type="button" className="btn" onClick={onClose}>
          {t('cancel')}
        </button>
      </div>
      <p className="small muted">{t('move.estimate')}</p>
    </Modal>
  );
}
