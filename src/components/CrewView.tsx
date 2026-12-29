import { useRef, useState } from 'react';
import type { Rider, Trip } from '../types';
import { RIDER_COLORS, createSeed } from '../data/seed';
import { uid } from '../lib/plan';
import { download } from '../lib/links';
import { migrate, useStore } from '../store';
import { FlagDE, FlagUK, Icon, Nessie } from './Icons';
import { ShareCard } from './Share';
import { KmLimitField, RiderToken } from './ui';

function nextColor(riders: Rider[]): string {
  return RIDER_COLORS.find((c) => !riders.some((r) => r.color === c)) ?? RIDER_COLORS[riders.length % RIDER_COLORS.length];
}

export function addRider(trip: Trip, name?: string): Rider {
  return { id: uid('r'), name: name?.trim() || `Rider ${trip.riders.length + 1}`, color: nextColor(trip.riders) };
}

function riderInUse(trip: Trip, id: string): boolean {
  return trip.expenses.some((e) => e.paidBy === id || e.split.includes(id));
}

export function CrewView() {
  const { trip, update, replace, me, setMe, t, sync } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const [colorFor, setColorFor] = useState<string | null>(null);

  const removeRider = (r: Rider) => {
    if (riderInUse(trip, r.id)) {
      alert(t('crew.inUse', { name: r.name }));
      return;
    }
    if (!confirm(t('crew.removeConfirm', { name: r.name }))) return;
    update((d) => {
      d.riders = d.riders.filter((x) => x.id !== r.id);
      d.polls.forEach((p) => p.options.forEach((o) => (o.votes = o.votes.filter((v) => v !== r.id))));
      d.quests.forEach((q) => (q.votes = q.votes.filter((v) => v !== r.id)));
    });
    if (me === r.id) setMe(null);
  };

  const importFile = async (f: File) => {
    try {
      const parsed = migrate(JSON.parse(await f.text()));
      if (!parsed) throw new Error('not a trip');
      if (!confirm(t(sync.mode === 'shared' ? 'data.importConfirmShared' : 'data.importConfirm'))) return;
      replace(parsed, t('data.importLabel'));
      setMsg(t('data.imported'));
    } catch {
      setMsg(t('data.importFailed'));
    }
  };

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{t('crew.title')}</h1>
          <p className="muted">{t('crew.intro', { n: trip.riders.length })}</p>
        </div>
      </header>

      <ShareCard />

      <section className="card pad-l">
        <div className="section-head">
          <h2 className="card-title">
            <Icon name="crew" /> {t('crew.riders', { n: trip.riders.length })}
          </h2>
          <button type="button" className="btn btn-small" onClick={() => update((d) => void d.riders.push(addRider(d)))}>
            <Icon name="plus" /> {t('crew.add')}
          </button>
        </div>
        <ul className="rider-list">
          {trip.riders.map((r) => (
            <li key={r.id} className={me === r.id ? 'me' : ''}>
              <RiderToken rider={r} size={40} onClick={() => setColorFor(colorFor === r.id ? null : r.id)} title={t('crew.color')} />
              <input
                className="grow"
                value={r.name}
                aria-label={t('crew.name')}
                onChange={(e) => update((d) => void (d.riders.find((x) => x.id === r.id)!.name = e.target.value))}
                onBlur={(e) => !e.target.value.trim() && update((d) => void (d.riders.find((x) => x.id === r.id)!.name = 'Rider'))}
              />
              {me === r.id ? (
                <span className="chip chip-dark">{t('crew.thatsYou')}</span>
              ) : (
                <button type="button" className="btn btn-small" onClick={() => setMe(r.id)}>
                  {t('crew.beThis')}
                </button>
              )}
              <button type="button" className="icon-btn icon-btn-small danger" onClick={() => removeRider(r)} aria-label={t('crew.remove', { name: r.name })} title={t('crew.remove', { name: r.name })}>
                <Icon name="trash" size={15} />
              </button>
              {colorFor === r.id && (
                <div className="swatches">
                  {RIDER_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={'swatch' + (r.color === c ? ' on' : '')}
                      style={{ background: c }}
                      aria-label={c}
                      aria-pressed={r.color === c}
                      onClick={() => {
                        update((d) => void (d.riders.find((x) => x.id === r.id)!.color = c));
                        setColorFor(null);
                      }}
                    />
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
        <p className="small muted">{t('crew.testHint')}</p>
      </section>

      <div className="wallet-cols">
        <section className="card pad-l">
          <h2 className="card-title">
            <Icon name="calendar" /> {t('settings.title')}
          </h2>
          <div className="form">
            <label className="field">
              <span>{t('settings.name')}</span>
              <input value={trip.title} onChange={(e) => update((d) => void (d.title = e.target.value))} />
            </label>
            <label className="field">
              <span>{t('settings.deadline')}</span>
              <input type="date" value={trip.deadline ?? ''} onChange={(e) => update((d) => void (d.deadline = e.target.value || undefined))} />
              <span className="small muted">{t('settings.deadlineHint')}</span>
            </label>
            <label className="field">
              <span>{t('settings.rate')}</span>
              <input
                type="number"
                step="0.01"
                min="0.5"
                max="3"
                value={trip.gbpToEur}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (v > 0) update((d) => void (d.gbpToEur = v));
                }}
              />
            </label>
            <div className="field">
              <span>{t('limit.field')}</span>
              <KmLimitField />
              <span className="small muted">{t('limit.hint')}</span>
            </div>
          </div>
        </section>

        <section className="card pad-l">
          <h2 className="card-title">
            <Icon name="lock" /> {t('data.title')}
          </h2>
          <p className="small">{t(sync.mode === 'shared' ? 'data.shared' : 'data.local')}</p>
          <div className="btn-col">
            <button type="button" className="btn" onClick={() => download(`highland-run-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(trip, null, 2), 'application/json')}>
              <Icon name="download" /> {t('data.export')}
            </button>
            <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
              <Icon name="upload" /> {t('data.import')}
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])} />
            <button
              type="button"
              className="btn danger-btn"
              onClick={() => {
                if (!confirm(t(sync.mode === 'shared' ? 'data.resetConfirmShared' : 'data.resetConfirm'))) return;
                replace(createSeed(), t('data.resetLabel'));
                setMe(null);
              }}
            >
              <Icon name="trash" /> {t('data.reset')}
            </button>
          </div>
          {msg && <p className="small">{msg}</p>}
        </section>
      </div>
    </div>
  );
}

/** First visit: pick (or add) yourself. No account, no password. */
export function JoinScreen() {
  const { trip, update, setMe, t, rn, lang, setLang } = useStore();
  const [pick, setPick] = useState<string | null>(null);
  const [name, setName] = useState('');
  const chosen = trip.riders.find((r) => r.id === pick);

  return (
    <div className="join-back">
      <div className="join card">
        <div className="join-head">
          <Nessie size={72} />
          <div className="grow">
            <h1>{t('join.title', { title: trip.title })}</h1>
            <p className="muted">{t('join.sub', { n: trip.riders.length })}</p>
          </div>
          <div className="flags join-lang" role="group" aria-label={t('language')}>
            <button type="button" className={'flag' + (lang === 'en' ? ' on' : '')} onClick={() => setLang('en')} aria-pressed={lang === 'en'} aria-label="English">
              <FlagUK size={24} />
            </button>
            <button type="button" className={'flag' + (lang === 'de' ? ' on' : '')} onClick={() => setLang('de')} aria-pressed={lang === 'de'} aria-label="Deutsch">
              <FlagDE size={24} />
            </button>
          </div>
        </div>
        <h2 className="sub-title">{t('join.who')}</h2>
        <div className="join-grid">
          {trip.riders.map((r) => (
            <button
              key={r.id}
              type="button"
              className={'join-rider' + (pick === r.id ? ' on' : '')}
              onClick={() => {
                setPick(r.id);
                setName(/^rider \d+$/i.test(r.name) ? '' : r.name);
              }}
              aria-pressed={pick === r.id}
            >
              <RiderToken rider={r} size={44} />
              <span>{rn(r)}</span>
            </button>
          ))}
          <button
            type="button"
            className="join-rider join-add"
            onClick={() => {
              const r = addRider(trip);
              update((d) => void d.riders.push(r));
              setPick(r.id);
              setName('');
            }}
          >
            <RiderToken size={44} />
            <span>{t('join.add')}</span>
          </button>
        </div>
        <label className="field">
          <span>{t('join.name')}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder={chosen ? rn(chosen) : t('join.namePh')} disabled={!chosen} />
        </label>
        <div className="tip">
          <Icon name="info" size={18} />
          <span>{t('join.noAccount')}</span>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-big"
          disabled={!chosen}
          onClick={() => {
            if (!chosen) return;
            if (name.trim()) update((d) => void (d.riders.find((x) => x.id === chosen.id)!.name = name.trim()));
            setMe(chosen.id);
          }}
        >
          <Icon name="bike" /> {t('join.go')}
        </button>
      </div>
    </div>
  );
}
