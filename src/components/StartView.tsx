import { useMemo, useState } from 'react';
import type { Variant } from '../types';
import {
  addChapterDay,
  chapterDays,
  dayDates,
  daysUntil,
  endDate,
  ferryHomeDay,
  isOverLimit,
  kmLimit,
  leaderboard,
  packProgress,
  planDays,
  pollDecided,
  questState,
  readiness,
  removeChapterDay,
  setEndDate,
} from '../lib/plan';
import { useDayRoutes } from '../lib/useRoutes';
import { FACTS } from '../data/facts';
import { TravelInfo } from './TravelInfo';
import { Notices } from './Share';
import { fmtDate, fmtDuration, fmtKm } from '../i18n';
import { useStore } from '../store';
import { Icon, Nessie, type IconName } from './Icons';
import { AddPoll, DeadlineChip, PollCard } from './Polls';
import { RiderToken } from './ui';

export type Tab = 'start' | 'route' | 'stays' | 'quests' | 'challenges' | 'wallet' | 'packing' | 'crew';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

interface Props {
  variant: Variant;
  onVariant: (v: Variant) => void;
  onGo: (tab: Tab) => void;
  onHelp: () => void;
  /** Opens the sharing section (Crew page) */
  onShare: () => void;
}

export function StartView({ variant, onVariant, onGo, onHelp, onShare }: Props) {
  const { trip, update, me, t, tx, lang, rn } = useStore();
  const [addingPoll, setAddingPoll] = useState(false);
  const days = useMemo(() => planDays(trip, variant), [trip, variant]);
  const routes = useDayRoutes(days);
  const dates = dayDates(trip);
  const n = trip.riders.length;
  const km = days.reduce((a, d) => a + (routes[d.id]?.km ?? 0), 0);
  const min = days.reduce((a, d) => a + (routes[d.id]?.min ?? 0), 0);
  const ready = Math.round(readiness(trip) * 100);
  const toGo = daysUntil(trip.startDate);
  const meRider = trip.riders.find((r) => r.id === me);
  const range = days.length ? `${fmtDate(dates[days[0].id], lang, 'dm')} – ${fmtDate(dates[days[days.length - 1].id], lang, 'dmy')}` : '';

  const sideQuests = trip.quests.filter((q) => q.kind === 'side' && questState(trip, q) !== 'skipped');
  const myPicks = me ? sideQuests.filter((q) => q.votes.includes(me)).length : 0;
  const openPolls = trip.polls.filter((p) => !p.closed && !pollDecided(p, n));
  const myOpen = me ? openPolls.filter((p) => !p.options.some((o) => o.votes.includes(me))).length : 0;
  const needed = trip.bookings.filter((b) => b.status !== 'optional');
  const booked = needed.filter((b) => b.status === 'booked').length;
  const nextBooking = needed.find((b) => b.status === 'open');
  const pack = packProgress(trip, me);
  const limit = kmLimit(trip);
  const longDays = days.filter((d) => !d.noRiding && !routes[d.id]?.pending && isOverLimit(trip, routes[d.id]?.km)).length;

  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const steps: { icon: IconName; title: string; text: string; status: string; done: boolean; go: () => void; cta: string; down?: boolean; warn?: boolean }[] = [
    {
      icon: 'calendar',
      title: t('stepDates.title'),
      text: t('stepDates.text'),
      status: trip.datesFixed ? t('stepDates.done', { range }) : t('stepDates.status', { range, n: days.length }),
      done: !!trip.datesFixed,
      go: () => scrollTo('dates'),
      cta: t('stepDates.cta'),
      down: true,
    },
    {
      icon: 'quest',
      title: t('step1.title'),
      text: t('step1.text'),
      status: myPicks ? t('step1.status', { n: myPicks, total: sideQuests.length }) : t('step1.none'),
      done: myPicks > 0,
      go: () => onGo('quests'),
      cta: t('step1.cta'),
    },
    {
      icon: 'vote',
      title: t('step2.title'),
      text: t('step2.text'),
      status: myOpen ? t('step2.status', { n: myOpen }) : t('step2.done'),
      done: myOpen === 0,
      go: () => scrollTo('decisions'),
      cta: t('step2.cta'),
      down: true,
    },
    {
      icon: 'route',
      title: t('step3.title'),
      text: t('step3.text'),
      status:
        t('step3.status', { days: days.length, km: fmtKm(km, lang, true) }) +
        (longDays ? ' · ' + (longDays === 1 ? t('limit.oneDay', { limit }) : t('limit.days', { n: longDays, limit })) : ''),
      warn: longDays > 0,
      done: false,
      go: () => onGo('route'),
      cta: t('step3.cta'),
    },
    {
      icon: 'ticket',
      title: t('step4.title'),
      text: t('step4.text'),
      status: nextBooking ? t('step4.status', { done: booked, n: needed.length, next: tx(nextBooking.title) }) : t('step4.done'),
      done: booked === needed.length && needed.length > 0,
      go: () => onGo(nextBooking?.type === 'bed' ? 'stays' : 'wallet'),
      cta: t('step4.cta'),
    },
    {
      icon: 'bag',
      title: t('stepPack.title'),
      text: t('stepPack.text'),
      status: pack.total && pack.done === pack.total ? t('stepPack.done') : t('stepPack.status', { n: pack.done, total: pack.total }),
      done: pack.total > 0 && pack.done === pack.total,
      go: () => onGo('packing'),
      cta: t('stepPack.cta'),
    },
  ];
  const current = steps.findIndex((s) => !s.done);
  const next = current >= 0 ? steps[current] : null;

  return (
    <div className="page start">
      <Notices onShare={onShare} />
      <section className="hero card">
        <div className="hero-main">
          <div className="kicker">{meRider ? t('start.hello', { name: rn(meRider) }) : t('start.helloAll')}</div>
          <h1>{trip.title}</h1>
          <p className="hero-sub">
            {range} ·{' '}
            <button type="button" className="link-btn hero-crew" onClick={() => onGo('crew')} title={t('tab.crew.hint')}>
              {t('riders', { n })}
            </button>
          </p>
          <div className="hero-facts">
            <span>
              <b>{toGo > 0 ? toGo : 0}</b> {t('start.toGo')}
            </span>
            <span>
              <b>{days.length}</b> {t('start.days')}
            </span>
            <span>
              <b>{fmtKm(km, lang)}</b> {t('start.km')}
            </span>
            <span>
              <b>{fmtDuration(min, lang, 'hours')}</b> {t('start.riding')}
            </span>
          </div>
          <button type="button" className="link-btn" onClick={onHelp}>
            <Icon name="help" size={16} /> {t('help.open')}
          </button>
        </div>
        <div className="hero-ready">
          <div className="ready-label">
            <b>{t('ready', { n: ready })}</b>
          </div>
          <div className="ready-bar" role="progressbar" aria-valuenow={ready} aria-valuemin={0} aria-valuemax={100} aria-label={t('ready', { n: ready })}>
            <span className="ready-fill" style={{ width: ready + '%' }} />
            <span className="ready-nessie" style={{ left: `clamp(-6px, calc(${ready}% - 22px), calc(100% - 38px))` }}>
              <Nessie size={44} />
            </span>
          </div>
          <p className="small muted">{t('ready.hint')}</p>
          {trip.deadline ? (
            <DeadlineChip iso={trip.deadline} />
          ) : (
            <label className="deadline-set">
              <span className="small">
                <Icon name="calendar" size={14} /> {t('start.setDeadline')}
              </span>
              <input type="date" value="" onChange={(e) => e.target.value && update((d) => void (d.deadline = e.target.value))} aria-label={t('settings.deadline')} />
            </label>
          )}
        </div>
      </section>

      <section>
        <h2 className="section-title">{t('start.next')}</h2>
        {/* The next step in full, every step as a short checklist next to it. */}
        <div className={'next-wrap' + (next ? '' : ' all-done')}>
          {next && (
            <div className="step-next card">
              <span className="step-num">{current + 1}</span>
              <div className="step-body">
                <h3>
                  <Icon name={next.icon} size={18} /> {next.title}
                </h3>
                <p className="step-text">{next.text}</p>
                <p className={'step-status small' + (next.warn ? ' warn' : '')}>{next.status}</p>
                <button type="button" className="btn btn-primary step-cta" onClick={next.go}>
                  {next.cta} <Icon name={next.down ? 'down' : 'right'} size={14} />
                </button>
              </div>
            </div>
          )}
          <ol className="step-list card">
            {steps.map((s, i) => (
              <li key={i}>
                <button type="button" className={'step-row' + (s.done ? ' done' : '') + (i === current ? ' current' : '')} onClick={s.go}>
                  <span className="step-dot">{s.done ? <Icon name="check" size={13} stroke={3} /> : i + 1}</span>
                  <span className="step-row-text">
                    <b>{s.title}</b>
                    <span className={'small ellipsis' + (s.warn ? ' warn' : '') + (s.done ? ' ok' : '')}>{s.status}</span>
                  </span>
                  <Icon name={s.down ? 'down' : 'right'} size={14} />
                </button>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <div className="start-cols">
        <DatesCard variant={variant} onVariant={onVariant} />
        <div className="start-side">
          <FactCard />
          <ChallengeTeaser onGo={() => onGo('challenges')} />
        </div>
      </div>

      <TravelInfo onPacking={() => onGo('packing')} />

      <section id="decisions">
        <div className="section-head">
          <h2>
            <Icon name="vote" /> {t('polls.title')}
          </h2>
          <button type="button" className="btn btn-small" onClick={() => setAddingPoll(true)}>
            <Icon name="plus" /> {t('polls.add')}
          </button>
        </div>
        <div className="poll-grid">
          {trip.polls.map((p) => (
            <PollCard key={p.id} poll={p} />
          ))}
        </div>
      </section>
      {addingPoll && <AddPoll onClose={() => setAddingPoll(false)} />}
    </div>
  );
}

/** Start date, end date and the length of each part of the trip. Everything else follows from these. */
function DatesCard({ variant, onVariant }: { variant: Variant; onVariant: (v: Variant) => void }) {
  const { trip, update, t, tx, lang } = useStore();
  const dates = dayDates(trip);
  const days = planDays(trip, variant);
  const end = endDate(trip, variant);
  const ferry = ferryHomeDay(trip, variant);
  const fd = (iso: string, style: 'dm' | 'long' = 'dm') => fmtDate(iso, lang, style);
  const freeTitle = t('day.freeTitle');

  const changeEnd = (iso: string) => {
    if (!iso || iso === end) return;
    update((d) => void setEndDate(d, variant, iso, freeTitle), t('undo.length'));
  };
  const add = (chapterId: string) => update((d) => void addChapterDay(d, chapterId, variant, freeTitle), t('undo.dayAdded'));
  const remove = (chapterId: string) => {
    const probe = structuredClone(trip);
    const gone = removeChapterDay(probe, chapterId, variant);
    if (gone) update((d) => void removeChapterDay(d, chapterId, variant), t('undo.dayDeleted', { name: tx(gone.title) }));
  };

  return (
    <section className="card dates-card" id="dates">
      <div className="section-head">
        <h2>
          <Icon name="calendar" /> {t('dates.title')}
        </h2>
        <label className="check dates-fixed">
          <input type="checkbox" checked={!!trip.datesFixed} onChange={(e) => update((d) => void (d.datesFixed = e.target.checked || undefined))} />
          {t('dates.fixed')}
        </label>
      </div>

      <div className="dates-row">
        <label className="field">
          <span>{t('dates.start')}</span>
          <input type="date" value={trip.startDate} onChange={(e) => e.target.value && update((d) => void (d.startDate = e.target.value), t('undo.dates'))} />
        </label>
        <div className="field">
          <span>{t('tl.wayHome')}</span>
          <div className="seg" role="group" aria-label={t('tl.wayHome')}>
            {(['A', 'B'] as Variant[]).map((v) => (
              <button key={v} type="button" className={variant === v ? 'on' : ''} aria-pressed={variant === v} onClick={() => onVariant(v)}>
                {v} · {fd(endDate(trip, v))}
              </button>
            ))}
          </div>
        </div>
        <label className="field">
          <span>{t('dates.end', { v: variant })}</span>
          <input type="date" value={end} min={trip.startDate} onChange={(e) => changeEnd(e.target.value)} />
        </label>
      </div>
      <p className="small dates-summary">
        {t('dates.summary', { days: days.length, nights: Math.max(0, days.length - 1), out: fd(trip.startDate, 'long'), home: ferry ? fd(dates[ferry.id], 'long') : '–' })}
      </p>

      <div className="shape" aria-label={t('dates.shape')}>
        {trip.chapters.map((c, i) => {
          const cd = chapterDays(trip, c.id, variant);
          if (!cd.length) return null;
          return (
            <div key={c.id} className={'shape-seg' + (c.stay ? ' stay' : '')} style={{ flexGrow: cd.length, ['--c' as string]: c.color }}>
              <span className="shape-bar" />
              <span className="shape-name ellipsis" title={tx(c.base)}>
                {ROMAN[i]} · {tx(c.name)}
              </span>
              <span className="shape-dates">
                {fd(dates[cd[0].id])}
                {cd.length > 1 && <> – {fd(dates[cd[cd.length - 1].id])}</>}
              </span>
              <span className="shape-count">
                {c.stay && (
                  <button type="button" className="icon-btn icon-btn-small" onClick={() => remove(c.id)} disabled={cd.length <= 1} aria-label={t('dates.less', { name: tx(c.name) })} title={t('dates.less', { name: tx(c.name) })}>
                    <Icon name="minus" size={14} stroke={2.6} />
                  </button>
                )}
                <b>{t('dates.days', { n: cd.length })}</b>
                {c.stay && (
                  <button type="button" className="icon-btn icon-btn-small" onClick={() => add(c.id)} aria-label={t('dates.more', { name: tx(c.name) })} title={t('dates.more', { name: tx(c.name) })}>
                    <Icon name="plus" size={14} stroke={2.6} />
                  </button>
                )}
              </span>
            </div>
          );
        })}
      </div>
      <p className="small muted dates-hint">{t('dates.hint')}</p>
    </section>
  );
}

function FactCard() {
  const { t, tx } = useStore();
  const [i, setI] = useState(() => Math.floor(Math.random() * FACTS.length));
  const f = FACTS[i];
  return (
    <section className="card fact-card">
      <div className="fact-head">
        <h3>
          <Icon name="info" size={17} /> {t('fact.title')}
        </h3>
        <span className={'chip chip-small fact-' + f.kind}>{f.kind === 'useful' ? t('fact.useful') : t('fact.fun')}</span>
      </div>
      <p className="fact-text">{tx(f.text)}</p>
      <div className="fact-foot">
        <span className="small muted">
          {i + 1} / {FACTS.length}
        </span>
        <button type="button" className="btn btn-small" onClick={() => setI((i + 1) % FACTS.length)}>
          <Icon name="shuffle" size={14} /> {t('fact.next')}
        </button>
      </div>
    </section>
  );
}

function ChallengeTeaser({ onGo }: { onGo: () => void }) {
  const { trip, me, t, rn } = useStore();
  const board = leaderboard(trip).filter((x) => x.points > 0);
  const lead = board[0];
  const leader = lead && trip.riders.find((r) => r.id === lead.riderId);
  const mineIn = me ? trip.challenges.filter((c) => c.in.includes(me)).length : 0;
  return (
    <section className="card teaser">
      <div className="teaser-icon">
        <Icon name="trophy" size={26} />
      </div>
      <div className="teaser-body">
        <h3>{t('teaser.title')}</h3>
        <p className="small">
          {t('teaser.text', { n: trip.challenges.length })}{' '}
          {mineIn > 0 && <b>{t('teaser.mine', { n: mineIn })}</b>}
        </p>
        {leader && (
          <p className="small teaser-lead">
            <RiderToken rider={leader} size={18} /> {t('teaser.lead', { name: rn(leader), n: lead.points })}
          </p>
        )}
      </div>
      <button type="button" className="btn btn-small" onClick={onGo}>
        {t('teaser.cta')} <Icon name="right" size={14} />
      </button>
    </section>
  );
}
