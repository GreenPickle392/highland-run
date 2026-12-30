import { useEffect, useState } from 'react';
import type { HistoryEntry } from '../lib/sync';
import { HttpError } from '../lib/sync';
import { BACKUP_DAYS, backupState, downloadBackup } from '../lib/backup';
import { useStore } from '../store';
import { Icon, Nessie } from './Icons';

/** Small status in the top bar while the plan is shared: live, saving, offline. */
export function SyncBadge({ onClick }: { onClick: () => void }) {
  const { sync, t } = useStore();
  if (sync.mode !== 'shared') return null;
  const s = sync.state === 'saving' ? 'saving' : sync.state === 'saved' && sync.live ? 'live' : sync.state === 'saved' ? 'connecting' : 'offline';
  return (
    <button type="button" className={'sync-badge sync-' + s} onClick={onClick} title={t(('sync.' + s + 'Hint') as 'sync.liveHint')}>
      <span className="sync-dot" />
      <span className="sync-label">{t(('sync.' + s) as 'sync.live')}</span>
    </button>
  );
}

/** Full-screen states of a shared trip before the plan can be shown. Null when everything is fine. */
export function SyncGate() {
  const { sync, t } = useStore();
  if (sync.mode !== 'shared') return null;
  const st = sync.state;
  if (st !== 'loading' && st !== 'unreachable' && st !== 'newer' && st !== 'gone') return null;
  return (
    <div className="join-back">
      <div className="join card sync-gate">
        <div className="join-head">
          <Nessie size={64} />
          <div className="grow">
            <h1>{t(('gate.' + st) as 'gate.loading')}</h1>
            <p className="muted">{t(('gate.' + st + 'Text') as 'gate.loadingText')}</p>
          </div>
        </div>
        {st !== 'loading' && (
          <div className="form-actions">
            {st === 'newer' ? (
              <button type="button" className="btn btn-primary" onClick={() => location.reload()}>
                <Icon name="restore" /> {t('gate.reload')}
              </button>
            ) : (
              <>
                <button type="button" className="btn" onClick={sync.leave}>
                  {t('gate.ownPlan')}
                </button>
                {st === 'unreachable' && (
                  <button type="button" className="btn btn-primary" onClick={sync.retry}>
                    <Icon name="restore" /> {t('gate.retry')}
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Start page, local plan only: a hint that the plan is not shared yet. */
/**
 * The start page's reminders in one slim card: putting the plan online (while only this browser has it),
 * and a backup when this device has none, or none for two weeks while the plan changed.
 */
export function Notices({ onShare }: { onShare: () => void }) {
  const { sync, trip, t } = useStore();
  const [, setTick] = useState(0);
  const local = sync.mode === 'local';
  const b = backupState(trip);
  const backup = b.days === null || (b.days >= BACKUP_DAYS && b.changed);
  if (!local && !backup) return null;
  return (
    <div className="card notices">
      {local && (
        <div className="notice">
          <Icon name="share" size={17} />
          <span className="grow">{t('share.nudgeShort')}</span>
          <button type="button" className="btn btn-small btn-primary" onClick={onShare}>
            {t('share.nudgeBtn')} <Icon name="right" size={13} />
          </button>
        </div>
      )}
      {backup && (
        <div className="notice">
          <Icon name="download" size={17} />
          <span className="grow">{b.days === null ? t('backup.neverShort') : t('backup.oldShort', { n: b.days })}</span>
          <button
            type="button"
            className="btn btn-small"
            onClick={() => {
              downloadBackup(trip);
              setTick((x) => x + 1);
            }}
          >
            <Icon name="download" size={13} /> {t('backup.btn')}
          </button>
        </div>
      )}
    </div>
  );
}

/** Crew page: put the plan online, or the link, history and new link of the shared plan. */
export function ShareCard() {
  const { sync, t } = useStore();
  return (
    <section className="card pad-l share-card" id="share">
      <h2 className="card-title">
        <Icon name="share" /> {sync.mode === 'shared' ? t('share.titleShared') : t('share.titleLocal')}
      </h2>
      {sync.mode === 'shared' ? <SharedPanel /> : <GoOnline />}
    </section>
  );
}

function GoOnline() {
  const { sync, t } = useStore();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await sync.goOnline(code.trim());
    } catch (e) {
      setError(e instanceof HttpError && e.status === 403 ? t('share.wrongCode') : e instanceof HttpError && e.status === 0 ? t('share.offline') : t('share.failed'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        if (code.trim() && !busy) void submit();
      }}
    >
      <p className="small">{t('share.localText')}</p>
      <label className="field">
        <span>{t('share.code')}</span>
        <input value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" spellCheck={false} />
        <span className="small muted">{t('share.codeHint')}</span>
      </label>
      {error && <p className="small share-error">{error}</p>}
      <div>
        <button type="submit" className="btn btn-primary" disabled={!code.trim() || busy}>
          <Icon name="upload" /> {busy ? t('share.creating') : t('share.create')}
        </button>
      </div>
    </form>
  );
}

function SharedPanel() {
  const { sync, t } = useStore();
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const link = sync.link ?? '';
  const masked = link.replace(/(#trip=[A-Za-z0-9]{4})[A-Za-z0-9.]+/, '$1••••••••••••');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setShow(true);
    }
  };
  const newLink = async () => {
    if (!confirm(t('share.newLinkConfirm'))) return;
    setBusy(true);
    setError('');
    try {
      await sync.newLink();
      setShow(true);
    } catch {
      setError(t('share.failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="form">
      <p className="small">{t('share.sharedText')}</p>
      <div className="share-link">
        <input readOnly value={show ? link : masked} aria-label={t('share.link')} onFocus={(e) => show && e.target.select()} />
        <button type="button" className="btn btn-small" onClick={() => setShow((s) => !s)}>
          {show ? t('share.hide') : t('share.show')}
        </button>
        <button type="button" className="btn btn-small btn-primary" onClick={copy}>
          <Icon name={copied ? 'check' : 'link'} size={15} /> {copied ? t('share.copied') : t('share.copy')}
        </button>
        {typeof navigator.share === 'function' && (
          <button type="button" className="btn btn-small" onClick={() => navigator.share({ title: 'Highland Run', url: link }).catch(() => undefined)}>
            <Icon name="share" size={15} /> {t('share.send')}
          </button>
        )}
      </div>
      <p className="small muted">{t('share.linkHint')}</p>
      {error && <p className="small share-error">{error}</p>}
      <div className="share-actions">
        <button type="button" className={'btn btn-small' + (history ? ' btn-on' : '')} onClick={() => setHistory((h) => !h)} aria-expanded={history}>
          <Icon name="clock" size={15} /> {t('share.history')}
        </button>
        <button type="button" className="btn btn-small" onClick={newLink} disabled={busy || sync.state !== 'saved'}>
          <Icon name="lock" size={15} /> {t('share.newLink')}
        </button>
        <button
          type="button"
          className="link-btn small"
          onClick={() => {
            if (confirm(t('share.leaveConfirm'))) sync.leave();
          }}
        >
          {t('share.leave')}
        </button>
      </div>
      {history && <History />}
    </div>
  );
}

function History() {
  const { sync, trip, t, rn, lang } = useStore();
  const [list, setList] = useState<HistoryEntry[] | null>(null);
  const [error, setError] = useState(false);
  const [restoring, setRestoring] = useState<number | null>(null);
  const load = () => {
    setError(false);
    sync.history().then(setList, () => setError(true));
  };
  useEffect(load, [sync.state === 'saved']); // eslint-disable-line react-hooks/exhaustive-deps

  const fmt = (ts: number) => new Date(ts).toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const label = (l: string | null) => {
    if (!l) return t('share.hChanges');
    if (l === 'created') return t('share.hCreated');
    const m = /^restore:(\d+)$/.exec(l);
    return m ? t('share.hRestored', { n: m[1] }) : l;
  };
  const restore = async (rev: number, when: string) => {
    if (!confirm(t('share.restoreConfirm', { when }))) return;
    setRestoring(rev);
    try {
      await sync.restore(rev);
      load();
    } catch {
      setError(true);
    } finally {
      setRestoring(null);
    }
  };

  if (error) return <p className="small share-error">{t('share.historyError')}</p>;
  if (!list) return <p className="small muted">{t('search.loading')}</p>;
  return (
    <div className="history">
      <p className="small muted">{t('share.historyHint')}</p>
      <ol className="history-list">
        {list.map((h, i) => (
          <li key={h.rev} className={i === 0 ? 'now' : ''}>
            <span className="history-when">{fmt(h.ts)}</span>
            <span className="history-who">{rn(trip.riders.find((r) => r.id === h.by)) === '?' ? '–' : rn(trip.riders.find((r) => r.id === h.by))}</span>
            <span className="history-what">{label(h.label)}</span>
            {i === 0 ? (
              <span className="chip chip-small chip-dark">{t('share.current')}</span>
            ) : h.restorable ? (
              <button type="button" className="btn btn-small" disabled={restoring !== null} onClick={() => restore(h.rev, fmt(h.ts))}>
                <Icon name="restore" size={14} /> {restoring === h.rev ? '…' : t('share.restore')}
              </button>
            ) : (
              <span />
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
