import type { Booking, Currency, Expense, Trip } from '../types';

export function toEur(amount: number, currency: Currency, gbpToEur: number): number {
  return currency === 'GBP' ? amount * gbpToEur : amount;
}

const cents = (x: number) => Math.round(x * 100) / 100;

/**
 * Who is up or down, in EUR. Positive: the rider paid more than their share and gets money back.
 * A transfer (category 'transfer') moves money from the payer to the single rider in split.
 */
export function balances(trip: Trip): Record<string, number> {
  const bal: Record<string, number> = {};
  for (const r of trip.riders) bal[r.id] = 0;
  for (const e of trip.expenses) {
    const eur = toEur(e.amount, e.currency, trip.gbpToEur);
    const split = e.split.filter((id) => id in bal);
    if (!(e.paidBy in bal) || !split.length) continue;
    bal[e.paidBy] += eur;
    const share = eur / split.length;
    for (const id of split) bal[id] -= share;
  }
  for (const id in bal) bal[id] = cents(bal[id]);
  return bal;
}

export interface Payment {
  from: string;
  to: string;
  amount: number;
}

/** Greedy settle-up: the biggest debtor pays the biggest creditor until everyone is even (at most n-1 payments). */
export function settleUp(bal: Record<string, number>): Payment[] {
  const debtors = Object.entries(bal).filter(([, v]) => v < -0.005).map(([id, v]) => ({ id, v: -v }));
  const creditors = Object.entries(bal).filter(([, v]) => v > 0.005).map(([id, v]) => ({ id, v }));
  const out: Payment[] = [];
  debtors.sort((a, b) => b.v - a.v);
  creditors.sort((a, b) => b.v - a.v);
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const pay = cents(Math.min(debtors[i].v, creditors[j].v));
    if (pay >= 0.01) out.push({ from: debtors[i].id, to: creditors[j].id, amount: pay });
    debtors[i].v = cents(debtors[i].v - pay);
    creditors[j].v = cents(creditors[j].v - pay);
    if (debtors[i].v < 0.01) i++;
    if (creditors[j].v < 0.01) j++;
  }
  return out;
}

/** Everything the crew spent (transfers between riders are not spending). */
export function spentEur(trip: Trip): number {
  return cents(
    trip.expenses.filter((e) => e.category !== 'transfer').reduce((s, e) => s + toEur(e.amount, e.currency, trip.gbpToEur), 0),
  );
}

export function riderShareEur(trip: Trip, riderId: string): number {
  return cents(
    trip.expenses
      .filter((e) => e.category !== 'transfer' && e.split.includes(riderId))
      .reduce((s, e) => s + toEur(e.amount, e.currency, trip.gbpToEur) / e.split.length, 0),
  );
}

export function bookingEur(b: Booking, gbpToEur: number): number {
  return b.price ? toEur(b.price, b.currency, gbpToEur) : 0;
}

/** Planned costs from the bookings: fixed (booked or deposit), still open (estimates), optional. */
export function bookingTotals(trip: Trip) {
  let fixed = 0;
  let open = 0;
  let optional = 0;
  for (const b of trip.bookings) {
    const eur = bookingEur(b, trip.gbpToEur);
    if (b.status === 'optional') optional += eur;
    else if (b.status === 'open') open += eur;
    else fixed += eur;
  }
  const n = trip.riders.length || 1;
  return { fixed: cents(fixed), open: cents(open), optional: cents(optional), total: cents(fixed + open), perRider: cents((fixed + open) / n) };
}

export function expensesForBooking(trip: Trip, bookingId: string): Expense[] {
  return trip.expenses.filter((e) => e.bookingId === bookingId);
}
