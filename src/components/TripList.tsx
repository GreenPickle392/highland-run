import { Fragment, type CSSProperties } from 'react';
import type { Day, Variant } from '../types';
import type { DayRoute } from '../lib/useRoutes';
import { dayDates, sharedDays, variantPoll } from '../lib/plan';
import { nightKind, stayOfNight } from '../lib/stays';
import { fmtDate, fmtDuration, fmtKm } from '../i18n';
import { useStore } from '../store';
import { Icon } from './Icons';

/**
 * The panel when no day is open: the whole trip, one row per day (date, km, riding time, where we sleep).
 * Click a day to plan it; clicking the open day in the strip again comes back here.
 */
export function TripList({ days, routes, variant, over, onOpen }: { days: Day[]; routes: Record<string, DayRoute>; variant: Variant; over: Set<string>; onOpen: (id: string) => void }) {
  const { trip, t, tx, lang } = useStore();
  const dates = dayDates(trip);
  const shared = sharedDays(trip).length;
  const way = variantPoll(trip)?.options.find((o) => o.id === variant);
  let km = 0;
  let min = 0;
  for (const d of days) {
    const r = routes[d.id];
    if (!d.noRiding && r) {
      km += r.km;
      min += r.min;
    }
  }
  const night = (d: Day) => {
    const s = stayOfNight(trip, d.id);
    return s ? tx(s.title) : t(('night.' + nightKind(trip, d)) as 'night.open');
  };

  return (
    <section className="day-panel trip-panel" aria-label={t('trip.whole')}>
      <header className="day-head trip-head">
        <h2>{t('trip.whole')}</h2>
        <div className="small">
          {t('summary.days', { n: days.length })} · {fmtKm(km, lang, true)} · {t('summary.riding', { time: fmtDuration(min, lang, 'hours') })}
        </div>
        <div className="small muted">{t('trip.pick')}</div>
      </header>
      <div className="day-scroll">
        <ol className="trip-days">
          {days.map((d, i) => {
            const r = routes[d.id];
            const color = trip.chapters.find((c) => c.id === d.chapterId)?.color ?? '#14213D';
            return (
              <Fragment key={d.id}>
                {i === shared && shared < days.length && (
                  <li className="trip-way small">
                    {t('tl.wayHome')} {variant}
                    {way ? ` · ${tx(way.label)}` : ''}
                  </li>
                )}
                <li>
                  <button type="button" className={'trip-day' + (over.has(d.id) ? ' over' : '')} style={{ '--c': color } as CSSProperties} onClick={() => onOpen(d.id)}>
                    <span className="trip-num">{i + 1}</span>
                    <span className="trip-main">
                      <b className="ellipsis">{tx(d.title)}</b>
                      <span className="small muted ellipsis">
                        {fmtDate(dates[d.id], lang, 'long')} · {d.noRiding ? t('day.rest') : r ? `${fmtKm(r.km, lang, !!r.approx || r.pending)} · ${fmtDuration(r.min, lang)}` : '–'}
                      </span>
                      <span className="small muted ellipsis">
                        <Icon name="bed" size={12} /> {night(d)}
                      </span>
                    </span>
                    {over.has(d.id) && <Icon name="warn" size={15} />}
                    <Icon name="right" size={15} />
                  </button>
                </li>
              </Fragment>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
