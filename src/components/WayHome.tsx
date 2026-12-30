import { useState } from 'react';
import type { Text, Trip, Variant } from '../types';
import { addWayDay, chooseWay, endDate, removeWayDay, setWayLabel, splitWay, variantDays, variantPoll } from '../lib/plan';
import { both, fmtDate } from '../i18n';
import { useStore } from '../store';
import { Icon } from './Icons';
import { Popover } from './ui';

const WAYS: Variant[] = ['A', 'B'];

/** The name of one way home without its letter ("A · Home via Belgium" → "Home via Belgium"). */
export function wayName(trip: Trip, v: Variant, tx: (x: Text) => string): string {
  const o = variantPoll(trip)?.options.find((x) => x.id === v);
  return o ? tx(o.label).replace(/^[AB]\s*·\s*/, '') : v;
}

/** Are two ways home planned (days that belong to A or B)? */
export const hasFork = (trip: Trip) => trip.days.some((d) => d.variant);

/**
 * Edit the end of the trip in place: name each way home, give it more or fewer days, look at it, or take one way
 * for everyone once the crew decided. Without two ways home: plan a second one.
 */
export function WayEditor({ anchor, onClose, variant, onVariant }: { anchor: HTMLElement | null; onClose: () => void; variant: Variant; onVariant: (v: Variant) => void }) {
  const { trip, update, t, tx, lang } = useStore();
  const [taking, setTaking] = useState<Variant | null>(null);
  const poll = variantPoll(trip);

  if (!hasFork(trip))
    return (
      <Popover anchor={anchor} onClose={onClose} label={t('tl.wayHome')}>
        <div className="chx way">
          <div className="chx-head">
            <b>{t('tl.wayHome')}</b>
            <button type="button" className="icon-btn icon-btn-small" onClick={onClose} aria-label={t('close')}>
              <Icon name="x" size={14} />
            </button>
          </div>
          <p className="small muted">{t('way.oneHint')}</p>
          <button
            type="button"
            className="btn btn-small btn-primary"
            onClick={() => {
              update((d) => splitWay(d, { A: both('way.newA'), B: both('way.newB'), question: both('way.question') }), t('undo.waySplit'));
              onVariant('A');
            }}
          >
            <Icon name="split" size={15} /> {t('way.split')}
          </button>
        </div>
      </Popover>
    );

  return (
    <Popover anchor={anchor} onClose={onClose} label={t('tl.wayHome')} width={360}>
      <div className="chx way">
        <div className="chx-head">
          <b>{t('tl.wayHome')}</b>
          <span className="small muted">{t('way.hint')}</span>
          <button type="button" className="icon-btn icon-btn-small" onClick={onClose} aria-label={t('close')}>
            <Icon name="x" size={14} />
          </button>
        </div>
        {WAYS.map((v) => {
          const days = variantDays(trip, v);
          const votes = poll?.options.find((o) => o.id === v)?.votes.length ?? 0;
          const other: Variant = v === 'A' ? 'B' : 'A';
          const canRemove = !!removeWayDay(structuredClone(trip), v);
          return (
            <div key={v} className={'way-card' + (v === variant ? ' on' : '')}>
              <div className="way-top">
                <span className="way-letter">{v}</span>
                <input value={wayName(trip, v, tx)} aria-label={t('way.name', { v })} onChange={(e) => update((d) => setWayLabel(d, v, `${v} · ${e.target.value}`))} />
              </div>
              <div className="way-row small muted">
                {t('tl.homeOn', { date: fmtDate(endDate(trip, v), lang, 'long') })} · {votes === 1 ? t('way.oneVote') : t('way.votes', { n: votes })}
              </div>
              <div className="way-row">
                <span className="small">{t('way.days')}</span>
                <span className="stepper">
                  <button type="button" className="icon-btn icon-btn-small" disabled={!canRemove} aria-label={t('way.less', { v })} onClick={() => update((d) => void removeWayDay(d, v), t('undo.wayLess', { v }))}>
                    <Icon name="minus" size={14} />
                  </button>
                  <b>{days.length}</b>
                  <button type="button" className="icon-btn icon-btn-small" aria-label={t('way.more', { v })} onClick={() => update((d) => void addWayDay(d, v, both('day.freeTitle')), t('undo.wayMore', { v }))}>
                    <Icon name="plus" size={14} />
                  </button>
                </span>
                {v !== variant ? (
                  <button type="button" className="btn btn-small" onClick={() => onVariant(v)}>
                    <Icon name="map" size={14} /> {t('way.show')}
                  </button>
                ) : (
                  <span className="small way-shown">
                    <Icon name="check" size={13} /> {t('way.shown')}
                  </span>
                )}
              </div>
              {taking === v ? (
                <div className="way-confirm">
                  <p className="small">{t('way.takeSure', { v, other, n: variantDays(trip, other).length })}</p>
                  <button
                    type="button"
                    className="btn btn-small btn-primary"
                    onClick={() => {
                      update((d) => chooseWay(d, v), t('undo.wayTaken', { v }));
                      setTaking(null);
                      onClose();
                    }}
                  >
                    <Icon name="check" size={14} /> {t('way.takeYes')}
                  </button>
                  <button type="button" className="btn btn-small" onClick={() => setTaking(null)}>
                    {t('cancel')}
                  </button>
                </div>
              ) : (
                <button type="button" className="link-btn small" onClick={() => setTaking(v)}>
                  {t('way.take', { v })}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </Popover>
  );
}
