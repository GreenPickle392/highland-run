import { useMemo, useState, type CSSProperties } from 'react';
import type { Booking, Currency, Variant } from '../types';
import { bookingEur, toEur } from '../lib/money';
import { planDays, setDayChapter, variantPoll } from '../lib/plan';
import { addOption, bookOption, chapterStayMismatches, daysFromStay, deleteStay, leadingOption, nightPlace, nights, removeOption, setNightStay, setSpot, sightsOf, stayChapter, stayRuns, stays, voteOption, type Night, type Spot } from '../lib/stays';
import { useRideTimes } from '../lib/useRideTimes';
import { googleMapsNavigate } from '../lib/links';
import { fmtDate, fmtDuration, fmtMoney } from '../i18n';
import { useStore } from '../store';
import { Icon } from './Icons';
import { Empty, Popover, Stamp, TokenRow, safeUrl } from './ui';
import { NightSelect } from './NightSelect';
import { ChapterEditor, roman } from './Chapters';
import { SpotField } from './SpotField';
import { hasFork, wayName } from './WayHome';
import { BookingEditor } from './WalletView';
import type { Tab } from './StartView';
import { StaysMap } from './StaysMap';
import { StayOptionsMap, type Candidate } from './StayOptionsMap';

interface Props {
  variant: Variant;
  onVariant: (v: Variant) => void;
  onShowDay: (dayId: string) => void;
  onGo: (tab: Tab) => void;
}

const COLORS = ['#2F7D4F', '#7B4FA0', '#0065BD', '#B85C0E', '#0E7C7C', '#AD1457', '#5D4037', '#B22234'];

/** Where we sleep: every night of the plan, the stays with their booking, and the places the crew votes on. */
export function StaysView({ variant, onVariant, onShowDay, onGo }: Props) {
  const { trip, update, t, tx, lang, rn } = useStore();
  const [editing, setEditing] = useState<Booking | null>(null);
  const [nightEdit, setNightEdit] = useState<{ n: Night; el: HTMLElement } | null>(null);
  const [chEdit, setChEdit] = useState<{ id: string; el: HTMLElement } | null>(null);
  const list = nights(trip, variant);
  const real = list.filter((n) => n.kind !== 'home');
  const all = stays(trip);
  const riders = trip.riders.length || 1;
  const eur = (x: number) => fmtMoney(x, 'EUR', lang);
  const ferryBooked = (n: Night) => trip.bookings.some((b) => b.type === 'ferry' && (b.status === 'booked' || b.status === 'deposit') && b.dayIds?.includes(n.day.id));
  const isBooked = (n: Night) => (n.kind === 'stay' ? n.stay!.status === 'booked' || n.stay!.status === 'deposit' : n.kind === 'ferry' && ferryBooked(n));
  const booked = real.filter(isBooked).length;
  const empty = real.filter((n) => n.kind === 'open');
  // A stay has the colour of its chapter (the one with most of its nights), as in the day strip on Route.
  const color = (b: Booking) => trip.chapters.find((c) => c.id === stayChapter(trip, b, variant))?.color ?? COLORS[all.indexOf(b) % COLORS.length];
  const mismatches = chapterStayMismatches(trip, variant);
  const chapterName = (id: string) => {
    const i = trip.chapters.findIndex((c) => c.id === id);
    return i < 0 ? '' : `${roman(i)} · ${tx(trip.chapters[i].name)}`;
  };
  const inPlan = all.filter((b) => stayRuns(trip, b, variant).length > 0).sort((a, b) => stayRuns(trip, a, variant)[0].date.localeCompare(stayRuns(trip, b, variant)[0].date));
  const others = all.filter((b) => !inPlan.includes(b));
  /** Price of a stay (or of the option in the lead while it is open), in euro for the whole group. */
  const cost = (b: Booking) => {
    if (b.price) return { eur: bookingEur(b, trip.gbpToEur), estimate: !!b.estimate || b.status === 'open' };
    const lead = leadingOption(b) ?? (b.options?.length === 1 ? b.options[0] : undefined);
    return lead?.price ? { eur: toEur(lead.price, lead.currency, trip.gbpToEur), estimate: true } : null;
  };
  const perRider = inPlan.reduce((a, b) => a + (cost(b)?.eur ?? 0), 0) / riders;
  const poll = variantPoll(trip);

  // The chapters above the nights, as in the day strip on Route.
  const chapterRuns: { id: string; start: number; len: number }[] = [];
  list.forEach((n, i) => {
    const last = chapterRuns[chapterRuns.length - 1];
    if (last && last.id === n.day.chapterId) last.len++;
    else chapterRuns.push({ id: n.day.chapterId, start: i, len: 1 });
  });

  // Consecutive nights at the same stay form one block of the strip; every other night is a block of its own.
  const blocks: { start: number; len: number; n: Night; key: string }[] = [];
  list.forEach((n, i) => {
    const key = n.kind === 'stay' ? n.stay!.id : n.kind + i;
    const last = blocks[blocks.length - 1];
    if (last && last.key === key) last.len++;
    else blocks.push({ start: i, len: 1, n, key });
  });

  const nightsText = (b: Booking) =>
    stayRuns(trip, b, variant)
      .map((r) => `${fmtDate(r.date, lang, 'long')} → ${fmtDate(r.until, lang, 'long')} · ${r.nights === 1 ? t('booking.night') : t('booking.nights', { n: r.nights })}`)
      .join(' · ');

  /** One night more after the stay's last night, or one less. */
  const extend = (b: Booking, dir: 1 | -1) => {
    const days = planDays(trip, variant);
    const runs = stayRuns(trip, b, variant);
    const last = runs[runs.length - 1];
    if (!last) return;
    const lastIdx = days.findIndex((d) => d.id === last.dayId) + last.nights - 1;
    if (dir > 0 && days[lastIdx + 1] && lastIdx + 1 < days.length - 1) update((d) => setNightStay(d, days[lastIdx + 1].id, b.id), t('undo.nightSet'));
    if (dir < 0 && (b.dayIds?.length ?? 0) > 1) update((d) => setNightStay(d, days[lastIdx].id, null), t('undo.nightSet'));
  };

  const card = (b: Booking) => {
    const c = cost(b);
    const by = trip.riders.find((r) => r.id === b.bookedBy);
    const opts = b.options ?? [];
    const where = b.lat !== undefined && b.lon !== undefined ? googleMapsNavigate({ lat: b.lat, lon: b.lon }) : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(tx(b.title))}`;
    const optionList = <Options b={b} variant={variant} color={color(b)} withMap={b.status !== 'booked'} />;
    return (
      <article key={b.id} id={'stay-' + b.id} className={'stay card stay-' + b.status} style={{ '--c': color(b) } as CSSProperties}>
        <header className="stay-head">
          <div className="stay-title">
            <div className="stay-when">
              <Icon name="calendar" size={14} /> {nightsText(b) || t('stay.noNights')}
            </div>
            <h3>{tx(b.title)}</h3>
            {b.detail && <div className="small muted">{tx(b.detail)}</div>}
            <SpotField
              address={b.address}
              hint={t('stay.spotHint')}
              onPick={(sp) => update((d) => setSpot(d, b.id, null, sp))}
              onClear={() => update((d) => setSpot(d, b.id, null, null))}
            />
          </div>
          <div className="stay-stamp">
            <Stamp status={b.status} />
            {by && <span className="small muted">{t('stay.bookedBy', { name: rn(by) })}</span>}
          </div>
        </header>
        <div className="stay-facts">
          <span>
            <Icon name="coin" size={15} />{' '}
            {c ? (
              <>
                <b>
                  {c.estimate ? '≈ ' : ''}
                  {b.price ? fmtMoney(b.price, b.currency, lang) : eur(c.eur)}
                </b>{' '}
                · ≈ {eur(c.eur / riders)} {t('stay.each')}
              </>
            ) : (
              <span className="muted">{t('stay.noPrice')}</span>
            )}
          </span>
          {b.ref && (
            <span>
              {t('booking.ref')}: <b>{b.ref}</b>
            </span>
          )}
          {b.note && <span className="stay-note">{tx(b.note)}</span>}
        </div>
        <div className="stay-actions">
          <a className="btn btn-small" href={where} target="_blank" rel="noreferrer">
            <Icon name="nav" size={14} /> {t('stay.directions')}
          </a>
          {safeUrl(b.link) && (
            <a className="btn btn-small" href={safeUrl(b.link)} target="_blank" rel="noreferrer">
              <Icon name="link" size={14} /> {t('booking.open')}
            </a>
          )}
          <button type="button" className="btn btn-small" onClick={() => setEditing(b)}>
            <Icon name="edit" size={14} /> {t('edit')}
          </button>
          <span className="stay-nights" role="group" aria-label={t('stay.nightsLabel')}>
            <button type="button" className="icon-btn icon-btn-small" onClick={() => extend(b, -1)} disabled={(b.dayIds?.length ?? 0) < 2} aria-label={t('stay.lessNight')} title={t('stay.lessNight')}>
              <Icon name="minus" size={13} stroke={2.6} />
            </button>
            <span className="small">{t('stay.nightsLabel')}</span>
            <button type="button" className="icon-btn icon-btn-small" onClick={() => extend(b, 1)} aria-label={t('stay.moreNight')} title={t('stay.moreNight')}>
              <Icon name="plus" size={13} stroke={2.6} />
            </button>
          </span>
          {(b.status === 'booked' || b.status === 'deposit') && (
            <button type="button" className="link-btn small" onClick={() => onGo('wallet')}>
              {t('stay.logPaid')}
            </button>
          )}
        </div>
        {b.status === 'booked' ? (
          opts.length > 0 && (
            <details className="stay-more">
              <summary className="small">{t('stay.otherOptions', { n: opts.length })}</summary>
              {optionList}
            </details>
          )
        ) : (
          <div className="stay-options">
            <div className="small muted">{opts.length ? t('stay.optionsVote') : t('stay.optionsNone')}</div>
            {optionList}
            <AddOption stayId={b.id} currency={b.currency} />
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="page stays-page">
      <header className="page-head">
        <div>
          <h1>{t('stay.title')}</h1>
          <p className="muted">{t('stay.intro')}</p>
        </div>
        <div className="stays-chips">
          <span className="chip">{t('stay.chipBooked', { n: booked, total: real.length })}</span>
          {empty.length > 0 && <span className="chip chip-warn">{t('stay.chipOpen', { n: empty.length })}</span>}
          <span className="chip chip-dark">{t('stay.chipCost', { x: eur(perRider) })}</span>
          {hasFork(trip) && (
            <span className="seg seg-mini" role="group" aria-label={t('tl.wayHome')}>
              {(['A', 'B'] as Variant[]).map((v) => (
                <button key={v} type="button" className={v === variant ? 'on' : ''} aria-pressed={v === variant} onClick={() => onVariant(v)} title={`${v} · ${wayName(trip, v, tx)}`}>
                  {v}
                  <span className="seg-votes">{poll?.options.find((o) => o.id === v)?.votes.length ?? 0}</span>
                </button>
              ))}
            </span>
          )}
        </div>
      </header>

      <section className="card nights-card" aria-label={t('stay.nightsTitle')}>
        <div className="nights-grid" style={{ gridTemplateColumns: `repeat(${list.length}, minmax(70px, 1fr))` }}>
          {chapterRuns.map((r) => {
            const ch = trip.chapters.find((c) => c.id === r.id);
            return (
              <button
                key={r.id + r.start}
                type="button"
                className={'ngrid-ch' + (ch?.stay ? '' : ' road')}
                style={{ gridColumn: `${r.start + 1} / span ${r.len}`, '--c': ch?.color } as CSSProperties}
                onClick={(e) => setChEdit({ id: r.id, el: e.currentTarget })}
                title={t('chapter.edit')}
              >
                <span className="ellipsis">{chapterName(r.id)}</span>
              </button>
            );
          })}
          {list.map((n) => {
            const off = mismatches.some((m) => m.day.id === n.day.id);
            return (
              <button key={n.day.id} type="button" className={'ngrid-date' + (off ? ' warn' : '')} onClick={() => onShowDay(n.day.id)} title={`${t('day')} ${n.num} · ${tx(n.day.title)}`}>
                <span>{fmtDate(n.date, lang, 'dow')}</span>
                <b>{fmtDate(n.date, lang, 'dm')}</b>
              </button>
            );
          })}
          {blocks.map((bl) => {
            const n = bl.n;
            const style = { gridColumn: `${bl.start + 1} / span ${bl.len}`, ...(n.stay ? { '--c': color(n.stay) } : {}) } as CSSProperties;
            const label = n.kind === 'stay' ? tx(n.stay!.title) : t(('night.' + n.kind) as 'night.open');
            const ok = n.kind === 'stay' ? n.stay!.status === 'booked' || n.stay!.status === 'deposit' : n.kind === 'ferry' ? ferryBooked(n) : false;
            return (
              <button
                key={bl.key + bl.start}
                type="button"
                className={'nblock nblock-' + n.kind + (ok ? ' ok' : '')}
                style={style}
                title={label}
                aria-haspopup={n.kind === 'stay' ? undefined : 'dialog'}
                onClick={(e) =>
                  n.kind === 'stay' ? document.getElementById('stay-' + n.stay!.id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }) : setNightEdit({ n, el: e.currentTarget })
                }
              >
                {ok && <Icon name="check" size={13} stroke={3} />}
                <span className="ellipsis">{label}</span>
                {n.kind === 'stay' && bl.len > 1 && <span className="nblock-n">{bl.len}</span>}
              </button>
            );
          })}
        </div>
        {mismatches.map((m) => (
          // A night that does not match its chapter (as the day strip on Route shows it), with both ways to fix it.
          <div key={m.day.id} className="note note-warn nights-off">
            <Icon name="warn" size={16} />
            <span>
              {t('stay.offChapter', {
                day: `${t('day')} ${m.num} (${fmtDate(list[m.num - 1]?.date ?? '', lang, 'long')})`,
                chapter: chapterName(m.day.chapterId),
                has: tx(m.has.title),
              })}
            </span>
            <button type="button" className="btn btn-small" onClick={() => update((d) => setNightStay(d, m.day.id, m.want.id), t('undo.nightSet'))}>
              {t('stay.offSleep', { stay: tx(m.want.title) })}
            </button>
            {m.moveTo && (
              <button type="button" className="btn btn-small" onClick={() => update((d) => setDayChapter(d, m.day.id, m.moveTo!), t('undo.dayChapter', { n: m.num }))}>
                {t('stay.offMove', { n: m.num, chapter: chapterName(m.moveTo) })}
              </button>
            )}
          </div>
        ))}
        <p className="small muted nights-hint">{t('stay.linked')}</p>
      </section>
      {nightEdit && (
        <Popover anchor={nightEdit.el} onClose={() => setNightEdit(null)} label={t('night.label')} width={290}>
          <div className="chx">
            <div className="chx-head">
              <b>{fmtDate(nightEdit.n.date, lang, 'long')}</b>
              <span className="small muted ellipsis">
                {t('day')} {nightEdit.n.num} · {tx(nightEdit.n.day.title)}
              </span>
              <button type="button" className="icon-btn icon-btn-small" onClick={() => setNightEdit(null)} aria-label={t('close')}>
                <Icon name="x" size={14} />
              </button>
            </div>
            <label className="field">
              <span>{t('night.label')}</span>
              <NightSelect day={nightEdit.n.day} />
            </label>
            <button type="button" className="link-btn small" onClick={() => onShowDay(nightEdit.n.day.id)}>
              {t('stay.openDay', { n: nightEdit.n.num })} <Icon name="right" size={13} />
            </button>
          </div>
        </Popover>
      )}
      {chEdit && <ChapterEditor key={chEdit.id} chapterId={chEdit.id} anchor={chEdit.el} onClose={() => setChEdit(null)} onGo={onGo} />}

      <div className="stays-cols">
        <details className="card stays-map-card" open>
          <summary>
            <Icon name="map" size={16} /> {t('stay.mapTitle')}
          </summary>
          <StaysMap variant={variant} onPick={(id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' })} />
        </details>
        <div className="stays-list">
          {empty.length > 0 && (
            <section id="stays-open" className="card stays-open">
              <h2 className="card-title">
                <Icon name="warn" size={18} /> {t('stay.nothingYet', { n: empty.length })}
              </h2>
              <ul>
                {empty.map((n) => (
                  <li key={n.day.id}>
                    <b>{fmtDate(n.date, lang, 'long')}</b>
                    <span className="small muted">
                      {t('day')} {n.num} · {tx(n.day.title)}
                      {nightPlace(n.day) && <> · {t('stay.endsAt', { place: tx(nightPlace(n.day)!.name) })}</>}
                    </span>
                    <NightSelect day={n.day} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          {inPlan.map(card)}
          {inPlan.length === 0 && empty.length === 0 && <Empty>{t('stay.none')}</Empty>}
          {others.length > 0 && (
            <section className="stays-others">
              <h2 className="sub-title">{t('stay.others')}</h2>
              {others.map((b) => (
                <div key={b.id} className="stays-other">
                  <span>
                    <b>{tx(b.title)}</b> <Stamp status={b.status} />
                    <span className="small muted"> · {stayRuns(trip, b, variant === 'A' ? 'B' : 'A').length ? t('stay.otherPlan', { v: variant === 'A' ? 'B' : 'A' }) : t('stay.noNights')}</span>
                  </span>
                  {!stayRuns(trip, b, variant === 'A' ? 'B' : 'A').length && (
                    <button type="button" className="icon-btn icon-btn-small danger" onClick={() => update((d) => deleteStay(d, b.id), t('undo.removed', { name: tx(b.title) }))} aria-label={t('delete')}>
                      <Icon name="trash" size={14} />
                    </button>
                  )}
                </div>
              ))}
            </section>
          )}
        </div>

        <aside className="card stays-costs">
          <h2 className="card-title">
            <Icon name="coin" size={18} /> {t('stay.costs')}
          </h2>
          <table>
            <tbody>
              {inPlan.map((b) => {
                const c = cost(b);
                return (
                  <tr key={b.id}>
                    <td>
                      <span className="cost-dot" style={{ background: color(b) }} /> {tx(b.title)}
                    </td>
                    <td className="right">{c ? `${c.estimate ? '≈ ' : ''}${eur(c.eur / riders)}` : '–'}</td>
                  </tr>
                );
              })}
              {real.some((n) => n.kind === 'ferry') && (
                <tr>
                  <td>
                    <Icon name="ferry" size={14} /> {t('night.ferry')}
                  </td>
                  <td className="right small muted">{t('stay.inFerry')}</td>
                </tr>
              )}
              <tr className="total">
                <td>{t('stay.together')}</td>
                <td className="right">≈ {eur(perRider)}</td>
              </tr>
            </tbody>
          </table>
          <p className="small muted">{t('stay.costsHint')}</p>
        </aside>
      </div>

      {editing && <BookingEditor booking={editing} stay onClose={() => setEditing(null)} />}
    </div>
  );
}

const letterOf = (i: number) => String.fromCharCode(65 + (i % 26));

/** "3–6" for days in a row, "3, 5" otherwise. */
const rangeText = (nums: number[]) => (nums.every((n, i) => i === 0 || n === nums[i - 1] + 1) && nums.length > 1 ? `${nums[0]}–${nums[nums.length - 1]}` : nums.join(', '));

/** Scrolls to an option of the list and lights it up for a moment. */
function showOption(id: string) {
  const el = document.getElementById('opt-' + id);
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.remove('flash');
  void el.offsetWidth;
  el.classList.add('flash');
}

/**
 * The places the crew is choosing between for one stay: votes, where each one is, how long the rides from there are
 * to the stops of the days that start at the stay, and a map with all of it.
 */
function Options({ b, variant, color, withMap }: { b: Booking; variant: Variant; color: string; withMap: boolean }) {
  const { trip, update, me, t, tx, lang } = useStore();
  const riders = trip.riders.length || 1;
  const eur = (x: number) => fmtMoney(x, 'EUR', lang);
  const lead = leadingOption(b);
  const opts = useMemo(() => b.options ?? [], [b.options]);
  const planned = useMemo(() => planDays(trip, variant), [trip, variant]);
  const from = useMemo(() => daysFromStay(trip, b, variant), [trip, b, variant]);
  const sights = useMemo(() => sightsOf(from).slice(0, 40), [from]);
  const mainIds = useMemo(() => new Set(trip.quests.filter((q) => q.kind === 'main').map((q) => q.id)), [trip.quests]);
  const candidates = useMemo<Candidate[]>(
    () => opts.flatMap((o, i) => (o.lat !== undefined && o.lon !== undefined ? [{ id: o.id, letter: letterOf(i), name: o.name, lat: o.lat, lon: o.lon }] : [])),
    [opts],
  );
  const times = useRideTimes(candidates, sights);
  const nums = from.map((d) => planned.indexOf(d) + 1).filter((n) => n > 0);
  const daysText = nums.length === 1 ? t('stay.dayOne', { n: nums[0] }) : t('stay.dayMany', { range: rangeText(nums) });

  // Average and longest ride from each option to the stops of those days.
  const stats = new Map<string, { avg: number; far: number; place: string; n: number }>();
  candidates.forEach((c, i) => {
    let sum = 0;
    let n = 0;
    let far = -1;
    let place = '';
    (times?.[i] ?? []).forEach((v, k) => {
      if (v === null) return;
      sum += v;
      n++;
      if (v > far) {
        far = v;
        place = tx(sights[k].name);
      }
    });
    if (n) stats.set(c.id, { avg: sum / n, far, place, n });
  });
  const best = stats.size > 1 ? [...stats].sort((x, y) => x[1].avg - y[1].avg)[0][0] : null;

  if (!opts.length) return null;
  return (
    <>
      {withMap && candidates.length > 0 && (
        <div className="so-wrap">
          <div className="small so-cap">{sights.length ? t('stay.optionsMap', { days: daysText }) : null}</div>
          <StayOptionsMap stay={b} color={color} candidates={candidates} sights={sights} mainIds={mainIds} onPick={showOption} />
        </div>
      )}
      {withMap && candidates.length === 0 && sights.length > 0 && <div className="small muted">{t('stay.ridesNone', { days: daysText })}</div>}
      <ul className="sopts" style={{ '--c': color } as CSSProperties}>
        {opts.map((o, i) => {
          const mine = !!me && o.votes.includes(me);
          const each = o.price ? toEur(o.price, o.currency, trip.gbpToEur) / riders : 0;
          const placed = o.lat !== undefined && o.lon !== undefined;
          const st = stats.get(o.id);
          return (
            <li key={o.id} id={'opt-' + o.id} className={'sopt' + (lead?.id === o.id ? ' lead' : '')}>
              <div className="sopt-main">
                <span className={'sopt-letter' + (placed ? ' on' : '')}>{letterOf(i)}</span>
                <b>{safeUrl(o.link) ? <a href={safeUrl(o.link)} target="_blank" rel="noreferrer">{o.name}</a> : o.name}</b>
                {lead?.id === o.id && <span className="move-tag">{t('stay.leading')}</span>}
                <span className="small muted">
                  {o.price ? `${fmtMoney(o.price, o.currency, lang)} · ≈ ${eur(each)} ${t('stay.each')}` : t('stay.noPrice')}
                  {o.note ? ` · ${o.note}` : ''}
                </span>
                <SpotField address={o.address} onPick={(sp) => update((d) => setSpot(d, b.id, o.id, sp))} onClear={() => update((d) => setSpot(d, b.id, o.id, null))} />
                {placed && sights.length > 0 && withMap && (
                  <span className="sopt-rides small">
                    {st ? (
                      <>
                        {best === o.id && <span className="move-tag">{t('stay.closest')}</span>}{' '}
                        {t('stay.rides', { avg: fmtDuration(st.avg, lang), n: st.n, days: daysText, place: st.place, far: fmtDuration(st.far, lang) })}
                      </>
                    ) : (
                      !times && <span className="muted">{t('stay.ridesLoading')}</span>
                    )}
                  </span>
                )}
              </div>
              <div className="sopt-votes">
                <TokenRow riders={trip.riders} ids={o.votes} size={20} max={5} />
                <span className="small">{t('stay.votes', { n: o.votes.length })}</span>
              </div>
              <div className="sopt-actions">
                {me && (
                  <button type="button" className={'btn btn-small' + (mine ? ' btn-on' : '')} aria-pressed={mine} onClick={() => update((d) => voteOption(d, b.id, o.id, me))}>
                    <Icon name={mine ? 'check' : 'heart'} size={14} /> {mine ? t('stay.myVote') : t('stay.vote')}
                  </button>
                )}
                {b.status !== 'booked' && (
                  <button type="button" className="btn btn-small" onClick={() => update((d) => bookOption(d, b.id, o.id, me), t('undo.stayBooked', { name: o.name }))}>
                    <Icon name="check" size={14} /> {t('stay.iBooked')}
                  </button>
                )}
                <button type="button" className="icon-btn icon-btn-small danger" onClick={() => update((d) => removeOption(d, b.id, o.id), t('undo.removed', { name: o.name }))} aria-label={t('edit.remove', { name: o.name })}>
                  <Icon name="x" size={13} stroke={2.6} />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** "+ Add an option": a name, a link and a price is all it needs. */
function AddOption({ stayId, currency }: { stayId: string; currency: Currency }) {
  const { update, me, t } = useStore();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [link, setLink] = useState('');
  const [price, setPrice] = useState('');
  const [cur, setCur] = useState<Currency>(currency);
  const [spot, setSpotHere] = useState<Spot | null>(null);
  if (!open)
    return (
      <button type="button" className="link-btn small" onClick={() => setOpen(true)}>
        <Icon name="plus" size={13} stroke={2.6} /> {t('stay.addOption')}
      </button>
    );
  const value = parseFloat(price.replace(',', '.'));
  // A pasted link gives a first name, the website's name, until someone types their own.
  const hostOf = (x: string) => {
    try {
      return new URL(x.trim()).hostname.replace(/^www\./, '');
    } catch {
      return '';
    }
  };
  const auto = !name.trim() || name === hostOf(link);
  return (
    <form
      className="sopt-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        const at = spot ? { lat: +spot.lat.toFixed(5), lon: +spot.lon.toFixed(5), address: spot.address } : {};
        update((d) => void addOption(d, stayId, { name: name.trim(), currency: cur, ...(safeUrl(link) ? { link: link.trim() } : {}), ...(value > 0 ? { price: Math.round(value * 100) / 100 } : {}), ...at }, me), t('undo.optionAdded', { name: name.trim() }));
        setOpen(false);
        setName('');
        setLink('');
        setPrice('');
        setSpotHere(null);
      }}
    >
      <input
        value={link}
        onChange={(e) => {
          if (auto) setName(hostOf(e.target.value));
          setLink(e.target.value);
        }}
        placeholder={t('stay.optLink')}
        aria-label={t('stay.optLink')}
      />
      <input value={name} onChange={(e) => setName(e.target.value)} onFocus={(e) => auto && name && e.target.select()} placeholder={t('stay.optName')} aria-label={t('stay.optName')} />
      <SpotField
        address={spot?.address}
        onPick={(at, placeName) => {
          setSpotHere(at);
          // Found the place itself: its name is a better first name than the website's.
          if (auto && placeName) setName(placeName);
        }}
        onClear={() => setSpotHere(null)}
      />
      <div className="field-row">
        <input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder={t('stay.optPrice')} aria-label={t('stay.optPrice')} />
        <div className="seg">
          {(['GBP', 'EUR'] as Currency[]).map((c) => (
            <button key={c} type="button" className={cur === c ? 'on' : ''} onClick={() => setCur(c)} aria-pressed={cur === c}>
              {c === 'GBP' ? '£' : '€'}
            </button>
          ))}
        </div>
        <button type="submit" className="btn btn-small btn-primary" disabled={!name.trim()}>
          {t('save')}
        </button>
        <button type="button" className="btn btn-small" onClick={() => setOpen(false)}>
          {t('cancel')}
        </button>
      </div>
    </form>
  );
}
