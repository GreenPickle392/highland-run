import { useState } from 'react';
import type { Booking, BookingStatus, BookingType, Currency, Expense, ExpenseCategory } from '../types';
import { balances, bookingTotals, expensesForBooking, riderShareEur, settleUp, spentEur, toEur } from '../lib/money';
import { bookingDates, dayDates, sharedDays, uid, variantDays } from '../lib/plan';
import { fmtDate, fmtMoney, fmtNumber } from '../i18n';
import { useStore } from '../store';
import { Icon, type IconName } from './Icons';
import { Empty, Modal, RiderToken, Stamp, safeUrl } from './ui';
import type { Tab } from './StartView';

const TYPE_ICON: Record<BookingType, IconName> = { ferry: 'ferry', bed: 'bed', ticket: 'ticket', other: 'coin' };
const CATS: ExpenseCategory[] = ['ferry', 'bed', 'fuel', 'food', 'tickets', 'other'];
const today = () => new Date().toISOString().slice(0, 10);

/** "Sun 15 Aug → 19 Aug · 4 nights", worked out from the days a booking is linked to, plus its extra text. */
function useBookingWhen() {
  const { trip, t, tx, lang } = useStore();
  return (b: Booking): string => {
    const parts = bookingDates(trip, b).map((x) => {
      const v = x.variant ? `${x.variant}: ` : '';
      const d = fmtDate(x.date, lang, 'long');
      if (x.nights === undefined || !x.until) return v + d;
      return `${v}${d} → ${fmtDate(x.until, lang, 'dm')} · ${x.nights === 1 ? t('booking.night') : t('booking.nights', { n: x.nights })}`;
    });
    if (b.when) parts.push(tx(b.when));
    return parts.join(' · ');
  };
}

export function WalletView({ onGo }: { onGo: (tab: Tab) => void }) {
  const { trip, update, me, t, tx, lang, rn } = useStore();
  const [editing, setEditing] = useState<Booking | 'new' | null>(null);
  const [prefill, setPrefill] = useState<Partial<Expense> | null>(null);
  const bal = balances(trip);
  const pays = settleUp(bal);
  const spent = spentEur(trip);
  const totals = bookingTotals(trip);
  const n = trip.riders.length || 1;
  const rider = (id: string) => trip.riders.find((r) => r.id === id);
  const myBal = me ? bal[me] ?? 0 : 0;
  const needed = trip.bookings.filter((b) => b.status !== 'optional');
  const done = needed.filter((b) => b.status === 'booked').length;
  const maxAbs = Math.max(1, ...Object.values(bal).map(Math.abs));
  const whenOf = useBookingWhen();
  const eur = (x: number) => fmtMoney(x, 'EUR', lang);
  // Beds live on the Stays page now; here they are one line with their total.
  const beds = trip.bookings.filter((b) => b.type === 'bed');
  const bedsDone = beds.filter((b) => b.status === 'booked' || b.status === 'deposit').length;
  const bedsEur = beds.filter((b) => b.status !== 'optional').reduce((a, b) => a + (b.price ? toEur(b.price, b.currency, trip.gbpToEur) : 0), 0);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{t('wallet.title')}</h1>
          <p className="muted">{t('wallet.intro', { rate: fmtNumber(trip.gbpToEur, lang) })}</p>
        </div>
      </header>

      <div className="tiles">
        <div className={'tile card ' + (myBal > 0.005 ? 'tile-green' : myBal < -0.005 ? 'tile-red' : '')}>
          <span className="tile-label">{me ? rn(rider(me)) : t('wallet.you')}</span>
          <span className="tile-value">{!me ? '–' : Math.abs(myBal) < 0.01 ? t('wallet.square') : eur(Math.abs(myBal))}</span>
          <span className="tile-sub">{!me ? t('wallet.pickYou') : myBal > 0.005 ? t('wallet.owed') : myBal < -0.005 ? t('wallet.owe') : t('wallet.squareSub')}</span>
        </div>
        <div className="tile card">
          <span className="tile-label">{t('wallet.spent')}</span>
          <span className="tile-value">{eur(spent)}</span>
          <span className="tile-sub">{t('wallet.perRider', { x: eur(spent / n) })}</span>
        </div>
        <div className="tile card">
          <span className="tile-label">{t('wallet.planned')}</span>
          <span className="tile-value">≈ {eur(totals.perRider)}</span>
          <span className="tile-sub">{t('wallet.plannedSub')}</span>
        </div>
        <div className="tile card">
          <span className="tile-label">{t('wallet.booked')}</span>
          <span className="tile-value">
            {done}/{needed.length}
          </span>
          <span className="tile-sub">{t('wallet.bookedSub', { n: needed.length - done })}</span>
        </div>
      </div>

      <section>
        <div className="section-head">
          <h2>
            <Icon name="ticket" /> {t('wallet.tickets')}
          </h2>
          <span className="muted small">{t('wallet.ticketsTotal', { fixed: eur(totals.fixed), open: eur(totals.open) })}</span>
          <button type="button" className="btn btn-small" onClick={() => setEditing('new')}>
            <Icon name="plus" /> {t('booking.add')}
          </button>
        </div>
        <div className="tickets">
          {beds.length > 0 && (
            <article className="ticket ticket-stays">
              <div className="ticket-main">
                <div className="ticket-type">
                  <Icon name="bed" size={16} /> {t('tab.stays')}
                </div>
                <h3>{t('wallet.staysLine', { done: bedsDone, n: beds.length })}</h3>
                <div className="small muted">{t('wallet.staysSub')}</div>
              </div>
              <div className="ticket-stub">
                <div className="ticket-price">{bedsEur ? '≈ ' + eur(bedsEur) : '–'}</div>
                <button type="button" className="btn btn-small" onClick={() => onGo('stays')}>
                  {t('wallet.staysOpen')} <Icon name="right" size={14} />
                </button>
              </div>
            </article>
          )}
          {trip.bookings.filter((b) => b.type !== 'bed').map((b) => {
            const paid = expensesForBooking(trip, b.id).reduce((s, e) => s + toEur(e.amount, e.currency, trip.gbpToEur), 0);
            return (
              <article key={b.id} className={'ticket ticket-' + b.status}>
                <div className="ticket-main">
                  <div className="ticket-type">
                    <Icon name={TYPE_ICON[b.type]} size={16} /> {t(('btype.' + b.type) as 'btype.ferry')}
                  </div>
                  <h3>{tx(b.title)}</h3>
                  {b.detail && <div className="small muted">{tx(b.detail)}</div>}
                  {whenOf(b) && (
                    <div className="ticket-when">
                      <Icon name="calendar" size={14} /> {whenOf(b)}
                    </div>
                  )}
                  {b.note && <div className="ticket-note">{tx(b.note)}</div>}
                  {b.ref && (
                    <div className="small">
                      {t('booking.ref')}: <b>{b.ref}</b>
                    </div>
                  )}
                </div>
                <div className="ticket-stub">
                  <Stamp status={b.status} />
                  <div className="ticket-price">{b.price ? (b.estimate ? '≈ ' : '') + fmtMoney(b.price, b.currency, lang) : '–'}</div>
                  {paid > 0 && <div className="small muted">{t('booking.paid', { x: eur(paid) })}</div>}
                  <div className="ticket-actions">
                    <button type="button" className="icon-btn icon-btn-small" onClick={() => setEditing(b)} aria-label={t('edit')} title={t('edit')}>
                      <Icon name="edit" size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn-small"
                      onClick={() => setPrefill({ what: tx(b.title), amount: b.price, currency: b.currency, bookingId: b.id, category: b.type === 'bed' ? 'bed' : b.type === 'ferry' ? 'ferry' : 'tickets' })}
                      aria-label={t('booking.logPayment')}
                      title={t('booking.logPayment')}
                    >
                      <Icon name="coin" size={15} />
                    </button>
                    {safeUrl(b.link) && (
                      <a className="icon-btn icon-btn-small" href={safeUrl(b.link)} target="_blank" rel="noreferrer" aria-label={t('booking.open')} title={t('booking.open')}>
                        <Icon name="link" size={15} />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <div className="wallet-cols">
        <section className="card pad-l">
          <h2 className="card-title">
            <Icon name="coin" /> {t('exp.log')}
          </h2>
          <ExpenseForm key={JSON.stringify(prefill)} prefill={prefill ?? undefined} onDone={() => setPrefill(null)} />
        </section>

        <section className="card pad-l">
          <h2 className="card-title">
            <Icon name="crew" /> {t('kitty.title')}
          </h2>
          {trip.expenses.length === 0 ? (
            <Empty>{t('kitty.empty')}</Empty>
          ) : (
            <>
              <ul className="bal-list">
                {trip.riders.map((r) => {
                  const v = bal[r.id] ?? 0;
                  const w = (Math.abs(v) / maxAbs) * 50;
                  return (
                    <li key={r.id} className={me === r.id ? 'me' : ''}>
                      <RiderToken rider={r} size={24} />
                      <span className="bal-name">{rn(r)}</span>
                      <span className="bal-bar">
                        <span className="bal-axis" />
                        <span className={'bal-fill ' + (v >= 0 ? 'pos' : 'neg')} style={v >= 0 ? { left: '50%', width: w + '%' } : { right: '50%', width: w + '%' }} />
                      </span>
                      <span className={'bal-amt ' + (v > 0.005 ? 'pos' : v < -0.005 ? 'neg' : '')}>
                        {v > 0.005 ? '+' : v < -0.005 ? '−' : ''}
                        {eur(Math.abs(v))}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <h3 className="sub-title">{t('kitty.settle', { n: pays.length })}</h3>
              {pays.length === 0 ? (
                <Empty>{t('kitty.even')}</Empty>
              ) : (
                <ul className="pay-list">
                  {pays.map((p, i) => (
                    <li key={i}>
                      <RiderToken rider={rider(p.from)} size={24} />
                      <span className="small">
                        <b>{rn(rider(p.from))}</b> {t('kitty.pays')} <b>{rn(rider(p.to))}</b>
                      </span>
                      <span className="pay-amt">{eur(p.amount)}</span>
                      <button
                        type="button"
                        className="btn btn-small"
                        onClick={() =>
                          update((d) =>
                            d.expenses.push({ id: uid('e'), date: today(), what: t('kitty.settleUp'), amount: p.amount, currency: 'EUR', paidBy: p.from, split: [p.to], category: 'transfer' }),
                          )
                        }
                      >
                        <Icon name="check" size={14} /> {t('kitty.markPaid')}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>
      </div>

      <section>
        <div className="section-head">
          <h2>
            <Icon name="menu" /> {t('exp.all', { n: trip.expenses.length })}
          </h2>
          {me && <span className="muted small">{t('exp.myShare', { x: eur(riderShareEur(trip, me)) })}</span>}
        </div>
        {trip.expenses.length === 0 ? (
          <Empty>{t('exp.none')}</Empty>
        ) : (
          <div className="card table-card">
            <table className="exp-table">
              <thead>
                <tr>
                  <th scope="col" style={{ width: '12%' }}>
                    {t('exp.date')}
                  </th>
                  <th scope="col" style={{ width: '30%' }}>
                    {t('exp.what')}
                  </th>
                  <th scope="col" style={{ width: '18%' }}>
                    {t('exp.paidBy')}
                  </th>
                  <th scope="col" style={{ width: '22%' }}>
                    {t('exp.split')}
                  </th>
                  <th scope="col" className="right" style={{ width: '13%' }}>
                    {t('exp.amount')}
                  </th>
                  <th scope="col" style={{ width: '5%' }}>
                    <span className="sr-only">{t('delete')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {[...trip.expenses].reverse().map((e) => (
                  <tr key={e.id} className={e.category === 'transfer' ? 'transfer' : ''}>
                    <td className="small">{fmtDate(e.date, lang, 'dm')}</td>
                    <td>
                      <b>{e.what}</b>
                      <div className="small muted">{t(('cat.' + e.category) as 'cat.fuel')}</div>
                    </td>
                    <td>
                      <span className="inline-token">
                        <RiderToken rider={rider(e.paidBy)} size={20} /> {rn(rider(e.paidBy))}
                      </span>
                    </td>
                    <td className="small">
                      {e.category === 'transfer' ? (
                        <span className="inline-token">
                          <Icon name="right" size={14} /> {rn(rider(e.split[0]))}
                        </span>
                      ) : e.split.length === trip.riders.length ? (
                        t('exp.everyone')
                      ) : (
                        <span className="token-row">
                          {e.split.map((id) => (
                            <RiderToken key={id} rider={rider(id)} size={18} />
                          ))}
                        </span>
                      )}
                    </td>
                    <td className="right">
                      <b>{fmtMoney(e.amount, e.currency, lang)}</b>
                      {e.currency === 'GBP' && <div className="small muted">{eur(toEur(e.amount, 'GBP', trip.gbpToEur))}</div>}
                    </td>
                    <td className="right">
                      <button
                        type="button"
                        className="icon-btn icon-btn-small danger"
                        onClick={() => confirm(t('exp.deleteConfirm')) && update((d) => void (d.expenses = d.expenses.filter((x) => x.id !== e.id)))}
                        aria-label={t('delete')}
                      >
                        <Icon name="trash" size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editing && <BookingEditor booking={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function ExpenseForm({ prefill, onDone }: { prefill?: Partial<Expense>; onDone: () => void }) {
  const { trip, update, me, t, tx, lang } = useStore();
  const all = trip.riders.map((r) => r.id);
  const [what, setWhat] = useState(prefill?.what ?? '');
  const [amount, setAmount] = useState(prefill?.amount ? String(prefill.amount) : '');
  const [currency, setCurrency] = useState<Currency>(prefill?.currency ?? 'GBP');
  const [paidBy, setPaidBy] = useState(me ?? all[0] ?? '');
  const [split, setSplit] = useState<string[]>(all);
  const [category, setCategory] = useState<ExpenseCategory>(prefill?.category ?? 'fuel');
  const [date, setDate] = useState(today());
  const [bookingId, setBookingId] = useState(prefill?.bookingId ?? '');
  const value = parseFloat(amount.replace(',', '.'));
  const valid = what.trim() && value > 0 && paidBy && split.length > 0;

  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        update((d) =>
          d.expenses.push({ id: uid('e'), date, what: what.trim(), amount: Math.round(value * 100) / 100, currency, paidBy, split, category, ...(bookingId ? { bookingId } : {}) }),
        );
        setWhat('');
        setAmount('');
        setBookingId('');
        onDone();
      }}
    >
      <div className="field-row">
        <label className="field grow">
          <span>{t('exp.what')}</span>
          <input value={what} onChange={(e) => setWhat(e.target.value)} placeholder={t('exp.whatPh')} />
        </label>
        <label className="field" style={{ width: 110 }}>
          <span>{t('exp.amount')}</span>
          <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
        </label>
        <div className="field">
          <span>{t('exp.currency')}</span>
          <div className="seg">
            {(['GBP', 'EUR'] as Currency[]).map((c) => (
              <button key={c} type="button" className={currency === c ? 'on' : ''} onClick={() => setCurrency(c)} aria-pressed={currency === c}>
                {c === 'GBP' ? '£' : '€'}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="field">
        <span>{t('exp.paidBy')}</span>
        <div className="token-picker">
          {trip.riders.map((r) => (
            <RiderToken key={r.id} rider={r} size={32} ring={paidBy === r.id} onClick={() => setPaidBy(r.id)} />
          ))}
        </div>
      </div>
      <div className="field">
        <span>
          {t('exp.split')}{' '}
          <button type="button" className="link-btn small" onClick={() => setSplit(split.length === all.length ? [] : all)}>
            {split.length === all.length ? t('exp.nobody') : t('exp.everyone')}
          </button>
        </span>
        <div className="token-picker">
          {trip.riders.map((r) => (
            <RiderToken key={r.id} rider={r} size={28} ring={split.includes(r.id)} faded={!split.includes(r.id)} onClick={() => setSplit(split.includes(r.id) ? split.filter((x) => x !== r.id) : [...split, r.id])} />
          ))}
        </div>
        {valid && <span className="small muted">{t('exp.each', { x: fmtMoney(value / split.length, currency, lang) })}</span>}
      </div>
      <div className="field-row">
        <label className="field">
          <span>{t('exp.category')}</span>
          <select value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)}>
            {CATS.map((c) => (
              <option key={c} value={c}>
                {t(('cat.' + c) as 'cat.fuel')}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{t('exp.date')}</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="field grow">
          <span>{t('exp.forBooking')}</span>
          <select value={bookingId} onChange={(e) => setBookingId(e.target.value)}>
            <option value="">–</option>
            {trip.bookings.map((b) => (
              <option key={b.id} value={b.id}>
                {tx(b.title)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={!valid}>
          <Icon name="plus" /> {t('exp.add')}
        </button>
      </div>
    </form>
  );
}

/** Edits a booking; with `stay` it is a bed on the Stays page (its nights are set there, plus who booked it). */
export function BookingEditor({ booking, onClose, stay }: { booking: Booking | null; onClose: () => void; stay?: boolean }) {
  const { trip, update, t, tx, lang, rn } = useStore();
  const dates = dayDates(trip);
  const shared = sharedDays(trip);
  const dayOptions = [
    ...shared.map((d, i) => ({ d, label: `${t('day')} ${i + 1}` })),
    ...(['A', 'B'] as const).flatMap((v) => variantDays(trip, v).map((d, i) => ({ d, label: `${t('day')} ${shared.length + i + 1} (${v})` }))),
  ];
  const [b, setB] = useState<Booking>(
    booking ? { ...booking, title: tx(booking.title), detail: tx(booking.detail), when: tx(booking.when), note: tx(booking.note) } : { id: uid('b'), type: 'ferry', status: 'open', currency: 'GBP', title: '' },
  );
  const set = <K extends keyof Booking>(k: K, v: Booking[K]) => setB((x) => ({ ...x, [k]: v }));
  // Keep the original bilingual text when a field was not touched.
  const keep = (k: 'title' | 'detail' | 'when' | 'note') => (booking && tx(booking[k]) === b[k] ? booking[k] : (b[k] as string) || undefined);
  return (
    <Modal title={stay ? t('stay.edit') : booking ? t('booking.edit') : t('booking.add')} onClose={onClose}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!String(b.title).trim()) return;
          const next: Booking = { ...b, title: keep('title') ?? '', detail: keep('detail'), when: keep('when'), note: keep('note') };
          update((d) => {
            const i = d.bookings.findIndex((x) => x.id === next.id);
            if (i >= 0) d.bookings[i] = next;
            else d.bookings.push(next);
          });
          onClose();
        }}
      >
        <div className="field-row">
          {!stay && (
          <label className="field">
            <span>{t('booking.type')}</span>
            <select value={b.type} onChange={(e) => set('type', e.target.value as BookingType)}>
              {((b.type === 'bed' ? ['ferry', 'bed', 'ticket', 'other'] : ['ferry', 'ticket', 'other']) as BookingType[]).map((x) => (
                <option key={x} value={x}>
                  {t(('btype.' + x) as 'btype.ferry')}
                </option>
              ))}
            </select>
          </label>
          )}
          <label className="field grow">
            <span>{t('booking.status')}</span>
            <div className="seg">
              {(['open', 'deposit', 'booked', 'optional'] as BookingStatus[]).map((x) => (
                <button key={x} type="button" className={b.status === x ? 'on' : ''} onClick={() => set('status', x)} aria-pressed={b.status === x}>
                  {t(('status.' + x) as 'status.open')}
                </button>
              ))}
            </div>
          </label>
        </div>
        <label className="field">
          <span>{t('booking.title')}</span>
          <input value={b.title as string} onChange={(e) => set('title', e.target.value)} />
        </label>
        <label className="field">
          <span>{t('booking.detail')}</span>
          <input value={(b.detail as string) ?? ''} onChange={(e) => set('detail', e.target.value)} />
        </label>
        {stay ? (
          <label className="field">
            <span>{t('stay.bookedByLabel')}</span>
            <select value={b.bookedBy ?? ''} onChange={(e) => set('bookedBy', e.target.value || undefined)}>
              <option value="">–</option>
              {trip.riders.map((r) => (
                <option key={r.id} value={r.id}>
                  {rn(r)}
                </option>
              ))}
            </select>
          </label>
        ) : (
        <div className="field-row">
          <label className="field grow">
            <span>{t('booking.day')}</span>
            <select value={b.dayIds?.[0] ?? ''} onChange={(e) => set('dayIds', e.target.value ? [e.target.value, ...(b.dayIds ?? []).slice(1).filter((x) => x !== e.target.value)] : undefined)}>
              <option value="">{t('booking.noDay')}</option>
              {dayOptions.map(({ d, label }) => (
                <option key={d.id} value={d.id}>
                  {label} · {fmtDate(dates[d.id], lang, 'long')} · {tx(d.title)}
                </option>
              ))}
            </select>
          </label>
          <label className="field grow">
            <span>{t('booking.whenExtra')}</span>
            <input value={(b.when as string) ?? ''} onChange={(e) => set('when', e.target.value)} />
          </label>
        </div>
        )}
        <div className="field-row">
          <label className="field">
            <span>{t('booking.price')}</span>
            <input inputMode="decimal" value={b.price ?? ''} onChange={(e) => set('price', e.target.value ? parseFloat(e.target.value.replace(',', '.')) || undefined : undefined)} />
          </label>
          <div className="field">
            <span>{t('exp.currency')}</span>
            <div className="seg">
              {(['GBP', 'EUR'] as Currency[]).map((c) => (
                <button key={c} type="button" className={b.currency === c ? 'on' : ''} onClick={() => set('currency', c)} aria-pressed={b.currency === c}>
                  {c === 'GBP' ? '£' : '€'}
                </button>
              ))}
            </div>
          </div>
          <label className="check" style={{ alignSelf: 'end' }}>
            <input type="checkbox" checked={!!b.estimate} onChange={(e) => set('estimate', e.target.checked || undefined)} /> {t('booking.estimate')}
          </label>
        </div>
        <div className="field-row">
          <label className="field grow">
            <span>{t('booking.ref')}</span>
            <input value={b.ref ?? ''} onChange={(e) => set('ref', e.target.value || undefined)} />
          </label>
          <label className="field grow">
            <span>{t('booking.link')}</span>
            <input value={b.link ?? ''} onChange={(e) => set('link', e.target.value || undefined)} placeholder="https://" />
          </label>
        </div>
        <label className="field">
          <span>{t('booking.note')}</span>
          <input value={(b.note as string) ?? ''} onChange={(e) => set('note', e.target.value)} />
        </label>
        <div className="form-actions">
          {booking && (
            <button
              type="button"
              className="btn danger-btn"
              onClick={() => {
                if (!confirm(t('booking.deleteConfirm'))) return;
                update((d) => {
                  d.bookings = d.bookings.filter((x) => x.id !== booking.id);
                  d.expenses.forEach((x) => x.bookingId === booking.id && delete x.bookingId);
                });
                onClose();
              }}
            >
              <Icon name="trash" /> {t('delete')}
            </button>
          )}
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>
            {t('cancel')}
          </button>
          <button type="submit" className="btn btn-primary">
            {t('save')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
