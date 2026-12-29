import { useState } from 'react';
import type { Poll, Variant } from '../types';
import { dayDates, dayNumber, endDate, ferryHomeDay, pollDecided, pollLeader, uid } from '../lib/plan';
import { fmtDate } from '../i18n';
import { useStore } from '../store';
import { Icon } from './Icons';
import { Modal, TokenRow } from './ui';

export function usePollVote() {
  const { update, me } = useStore();
  return (pollId: string, optionId: string) => {
    if (!me) return;
    update((draft) => {
      const p = draft.polls.find((x) => x.id === pollId);
      if (!p || p.closed) return;
      const had = p.options.find((o) => o.id === optionId)?.votes.includes(me);
      p.options.forEach((o) => (o.votes = o.votes.filter((v) => v !== me)));
      if (!had) p.options.find((o) => o.id === optionId)?.votes.push(me);
    });
  };
}

export function PollCard({ poll }: { poll: Poll }) {
  const { trip, update, me, t, tx, lang } = useStore();
  const dates = dayDates(trip);
  const variantDates = (v: string) => {
    if (poll.kind !== 'variant' || (v !== 'A' && v !== 'B')) return null;
    const ferry = ferryHomeDay(trip, v as Variant);
    return t('poll.ferryHome', { ferry: ferry ? fmtDate(dates[ferry.id], lang, 'long') : '–', home: fmtDate(endDate(trip, v as Variant), lang, 'long') });
  };
  const aboutDay = poll.dayId && dates[poll.dayId] ? t('poll.aboutDay', { n: dayNumber(trip, poll.dayId), date: fmtDate(dates[poll.dayId], lang, 'long') }) : null;
  const vote = usePollVote();
  const n = trip.riders.length;
  const voters = new Set(poll.options.flatMap((o) => o.votes));
  const decided = pollDecided(poll, n);
  const lead = pollLeader(poll);
  const isBuiltIn = poll.id === 'return' || poll.id === 'freeday';
  const myVote = poll.options.find((o) => !!me && o.votes.includes(me));
  return (
    <article className={'card poll' + (decided ? ' decided' : '')} id={'poll-' + poll.id}>
      <div className="poll-head">
        <h3>{tx(poll.question)}</h3>
        <span className={'chip ' + (decided ? 'chip-green' : myVote ? '' : 'chip-todo')}>
          {decided ? t('poll.decided') : poll.closed ? t('poll.closed') : myVote ? t('poll.open', { v: voters.size, n }) : t('poll.yourTurn')}
        </span>
      </div>
      {aboutDay && (
        <span className="chip chip-small poll-day">
          <Icon name="calendar" size={13} /> {aboutDay}
        </span>
      )}
      {poll.note && <p className="small muted">{tx(poll.note)}</p>}
      <div className="poll-options">
        {poll.options.map((o) => {
          const mine = !!me && o.votes.includes(me);
          const pct = n ? Math.round((o.votes.length / n) * 100) : 0;
          return (
            <button key={o.id} type="button" className={'poll-opt' + (mine ? ' mine' : '') + (lead?.id === o.id ? ' lead' : '')} onClick={() => vote(poll.id, o.id)} disabled={!me || poll.closed} aria-pressed={mine}>
              <span className="poll-fill" style={{ width: pct + '%' }} />
              <span className="poll-check">{mine && <Icon name="check" size={14} stroke={3} />}</span>
              <span className="poll-label">
                <b>{tx(o.label)}</b>
                {variantDates(o.id) && <span className="small poll-dates">{variantDates(o.id)}</span>}
                {o.sub && <span className="small muted">{tx(o.sub)}</span>}
              </span>
              <TokenRow riders={trip.riders} ids={o.votes} max={4} size={18} />
              <span className="poll-count">{o.votes.length}</span>
            </button>
          );
        })}
      </div>
      {poll.kind === 'variant' && <p className="small poll-foot">{lead ? t('poll.variantShows', { v: lead.id }) : t('poll.variantTie')}</p>}
      <div className="poll-actions">
        <button type="button" className="link-btn small" onClick={() => update((d) => void (d.polls.find((x) => x.id === poll.id)!.closed = !poll.closed || undefined))}>
          {poll.closed ? t('poll.reopen') : t('poll.close')}
        </button>
        {!isBuiltIn && (
          <button type="button" className="link-btn small danger" onClick={() => update((d) => void (d.polls = d.polls.filter((x) => x.id !== poll.id)), t('undo.pollDeleted'))}>
            {t('delete')}
          </button>
        )}
      </div>
    </article>
  );
}

export function AddPoll({ onClose }: { onClose: () => void }) {
  const { update, t } = useStore();
  const [q, setQ] = useState('');
  const [opts, setOpts] = useState(['', '']);
  const valid = q.trim() && opts.filter((o) => o.trim()).length >= 2;
  return (
    <Modal title={t('polls.add')} onClose={onClose}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          update((d) =>
            d.polls.push({
              id: uid('p'),
              question: q.trim(),
              kind: 'normal',
              options: opts.filter((o) => o.trim()).map((o) => ({ id: uid('o'), label: o.trim(), votes: [] })),
            }),
          );
          onClose();
        }}
      >
        <label className="field">
          <span>{t('poll.question')}</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('poll.questionPh')} />
        </label>
        {opts.map((o, i) => (
          <label className="field" key={i}>
            <span>
              {t('poll.option')} {i + 1}
            </span>
            <input value={o} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? e.target.value : x)))} />
          </label>
        ))}
        {opts.length < 6 && (
          <button type="button" className="link-btn" onClick={() => setOpts([...opts, ''])}>
            <Icon name="plus" size={14} /> {t('poll.addOption')}
          </button>
        )}
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>
            {t('cancel')}
          </button>
          <button type="submit" className="btn btn-primary" disabled={!valid}>
            {t('poll.create')}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function DeadlineChip({ iso }: { iso: string }) {
  const { t, lang } = useStore();
  const [y, m, d] = iso.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const left = Math.round((target.getTime() - today.getTime()) / 86400000);
  return (
    <span className={'chip chip-deadline' + (left < 0 ? ' late' : left <= 14 ? ' soon' : '')}>
      <Icon name="calendar" size={14} /> {t('deadline.by', { date: fmtDate(iso, lang, 'dm') })} ·{' '}
      {left < 0 ? t('deadline.over') : left === 0 ? t('deadline.today') : t('deadline.left', { n: left })}
    </span>
  );
}
