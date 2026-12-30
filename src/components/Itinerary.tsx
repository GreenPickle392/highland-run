import { Fragment, useMemo } from 'react';
import type { Booking, Day, Variant } from '../types';
import { bookingDates, dayDates, isOverLimit, kmLimit, planDays } from '../lib/plan';
import { nightKind, stayOfNight } from '../lib/stays';
import { roman } from './Chapters';
import { useDayRoutes } from '../lib/useRoutes';
import { fmtDate, fmtDuration, fmtKm } from '../i18n';
import { useStore } from '../store';
import { Icon, kindIcon } from './Icons';
import { PlacePhoto } from './Photo';
import { KmLimitField, Stamp } from './ui';


/** The whole plan on one page: every day with its stops, sights, riding and bed, plus the bookings that belong to it. */
export function Itinerary({ variant, onOpenDay }: { variant: Variant; onOpenDay: (id: string) => void }) {
  const { trip, t, tx, lang } = useStore();
  const days = useMemo(() => planDays(trip, variant), [trip, variant]);
  const routes = useDayRoutes(days);
  const dates = dayDates(trip);

  // Which bookings belong to which day: beds cover every night of the stay, the rest their own day.
  const byDay = useMemo(() => {
    const m: Record<string, { b: Booking; bed: boolean }[]> = {};
    for (const b of trip.bookings) {
      for (const x of bookingDates(trip, b)) {
        if (x.variant && x.variant !== variant) continue;
        if (b.type === 'bed' && x.until) {
          for (const d of days) if (dates[d.id] >= x.date && dates[d.id] < x.until) (m[d.id] ??= []).push({ b, bed: true });
        } else (m[x.dayId] ??= []).push({ b, bed: false });
      }
    }
    return m;
  }, [trip, days, dates, variant]);

  const totals = days.reduce((a, d) => ({ km: a.km + (routes[d.id]?.km ?? 0), min: a.min + (routes[d.id]?.min ?? 0) }), { km: 0, min: 0 });
  let lastChapter = '';

  const row = (d: Day, i: number) => {
    const r = routes[d.id];
    const tooLong = !d.noRiding && !!r && !r.pending && isOverLimit(trip, r.km);
    const sights = d.stops.filter((s) => s.questId || s.kind === 'sight');
    const path = d.stops.filter((s) => !s.questId && s.kind !== 'sight');
    const books = byDay[d.id] ?? [];
    return (
      <tr key={d.id} className="itin-day" onClick={() => onOpenDay(d.id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onOpenDay(d.id)}>
        <td className="itin-num">
          <b>{i + 1}</b>
          <span>{fmtDate(dates[d.id], lang, 'long')}</span>
        </td>
        <td className="itin-plan">
          <span className="itin-date-m">{fmtDate(dates[d.id], lang, 'long')}</span>
          <b>{tx(d.title)}</b>
          {d.variant && <span className="chip chip-small">{t('variant')} {d.variant}</span>}
          <span className="itin-path">
            {path.map((s, j) => (
              <span key={s.id}>
                {j > 0 && <span className="itin-arrow">→</span>}
                <Icon name={kindIcon[s.kind]} size={12} /> {tx(s.name)}
              </span>
            ))}
          </span>
          {books
            .filter((x) => !x.bed)
            .map(({ b }) => (
              <span key={b.id} className="itin-booking">
                <Icon name={b.type === 'ferry' ? 'ferry' : 'ticket'} size={13} /> {tx(b.title)} <Stamp status={b.status} />
              </span>
            ))}
        </td>
        <td className="itin-sights">
          {sights.length === 0 && <span className="muted small">–</span>}
          {sights.map((s) => {
            const q = s.questId ? trip.quests.find((x) => x.id === s.questId) : undefined;
            return (
              <span key={s.id} className={'itin-sight' + (q?.kind === 'main' ? ' itin-mainq' : '')}>
                <PlacePhoto wiki={q?.wiki} alt="" tag={q?.tag} mainId={q?.kind === 'main' ? q.id : undefined} className="thumb" credit={false} />
                {tx(s.name)}
              </span>
            );
          })}
        </td>
        <td className={'itin-ride' + (tooLong ? ' over' : '')}>
          {d.noRiding ? (
            <span className="muted">{t('day.rest')}</span>
          ) : r ? (
            <>
              <b>
                {tooLong && <Icon name="warn" size={14} />} {fmtKm(r.km, lang, !!r.approx || r.pending)}
              </b>
              <span>{fmtDuration(r.min, lang)}</span>
              {tooLong && <em>{t('limit.overShort', { km: fmtKm(r.km - kmLimit(trip), lang) })}</em>}
            </>
          ) : (
            '–'
          )}
        </td>
        <td className="itin-sleep">
          <span>{nightKind(trip, d) === 'stay' ? tx(stayOfNight(trip, d.id)!.title) : t(('night.' + nightKind(trip, d)) as 'night.open')}</span>
          {books
            .filter((x) => x.bed)
            .map(({ b }) => (
              <Stamp key={b.id} status={b.status} />
            ))}
        </td>
      </tr>
    );
  };

  return (
    <div className="itinerary">
      <div className="itin-head">
        <div>
          <h2>{t('itin.title', { v: variant })}</h2>
          <p className="small muted">
            {t('summary.days', { n: days.length })} · {fmtKm(totals.km, lang, true)} · {t('summary.riding', { time: fmtDuration(totals.min, lang, 'hours') })} · {t('itin.hint')}
          </p>
        </div>
        <div className="itin-tools">
          <KmLimitField compact />
          <button type="button" className="btn btn-small" onClick={() => window.print()}>
            <Icon name="print" size={15} /> {t('itin.print')}
          </button>
        </div>
      </div>
      <div className="itin-scroll">
        <table className="itin-table">
          <thead>
            <tr>
              <th>{t('day')}</th>
              <th>{t('itin.plan')}</th>
              <th>{t('itin.sights')}</th>
              <th>{t('itin.ride')}</th>
              <th>{t('night.label')}</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d, i) => {
              const head = d.chapterId !== lastChapter;
              lastChapter = d.chapterId;
              const ci = trip.chapters.findIndex((c) => c.id === d.chapterId);
              const ch = trip.chapters[ci];
              return (
                <Fragment key={d.id}>
                  {head && ch && (
                    <tr className="itin-chapter" style={{ ['--c' as string]: ch.color }}>
                      <td colSpan={5}>
                        <span className="itin-ch-dot" /> {roman(ci)} · {tx(ch.name)} {ch.base && <span className="muted">· {tx(ch.base)}</span>}
                      </td>
                    </tr>
                  )}
                  {row(d, i)}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
