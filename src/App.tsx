import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Variant } from './types';
import { leadingVariant, pollDecided, sharedDays, variantDays } from './lib/plan';
import { useStore } from './store';
import { CrewView, JoinScreen } from './components/CrewView';
import { Guide, guideSeen } from './components/Guide';
import { FlagDE, FlagUK, Icon, Thistle, type IconName } from './components/Icons';
import { QuestsView } from './components/QuestsView';
import { ChallengesView } from './components/ChallengesView';
import { PackingView } from './components/PackingView';
import { StartView, type Tab } from './components/StartView';
import { TripView } from './components/TripView';
import { WalletView } from './components/WalletView';
import { StaysView } from './components/StaysView';
import { nights } from './lib/stays';
import { RiderToken } from './components/ui';
import { SyncBadge, SyncGate } from './components/Share';

/** In planning order. Crew lives in the helmet menu at the top right. */
const TABS: { id: Tab; icon: IconName; more?: boolean }[] = [
  { id: 'start', icon: 'compass' },
  { id: 'route', icon: 'map' },
  { id: 'stays', icon: 'bed' },
  { id: 'quests', icon: 'quest' },
  // On a phone these sit behind "More", with Crew: five buttons fit the bottom bar.
  { id: 'challenges', icon: 'trophy', more: true },
  { id: 'wallet', icon: 'wallet', more: true },
  { id: 'packing', icon: 'bag', more: true },
];
const MORE: { id: Tab; icon: IconName }[] = [...TABS.filter((x) => x.more), { id: 'crew', icon: 'crew' }];
const ALL_TABS: Tab[] = [...TABS.map((x) => x.id), 'crew'];

function tabFromHash(): Tab {
  const h = location.hash.replace('#', '');
  if (h === 'trip') return 'route';
  return ALL_TABS.find((x) => x === h) ?? 'start';
}

export default function App() {
  const { trip, me, setMe, lang, setLang, t, rn, undo, doUndo, clearUndo, sync } = useStore();
  const [tab, setTabState] = useState<Tab>(tabFromHash);
  const leading = leadingVariant(trip);
  const [variant, setVariant] = useState<Variant>(leading);
  const [menu, setMenu] = useState(false);
  const [more, setMore] = useState(false);
  const [help, setHelp] = useState(false);

  // Follow the crew's vote when it changes.
  useEffect(() => setVariant(leading), [leading]);

  // Show the guide once, right after joining.
  useEffect(() => {
    if (me && !guideSeen()) setHelp(true);
  }, [me]);

  const [selectedDayId, setSelectedDayId] = useState<string>(() => {
    const saved = sessionStorage.getItem('highland-run.day');
    // '' is the whole trip (no day open).
    if (saved !== null && (saved === '' || trip.days.some((d) => d.id === saved))) return saved;
    const days = sharedDays(trip);
    return (days.find((d) => d.chapterId === trip.chapters[1]?.id) ?? days[0])?.id ?? '';
  });
  useEffect(() => sessionStorage.setItem('highland-run.day', selectedDayId), [selectedDayId]);

  useEffect(() => {
    const on = () => setTabState(tabFromHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const setTab = (x: Tab) => {
    history.replaceState(null, '', '#' + x);
    setTabState(x);
  };
  // Every tab opens at its top (the page scrolls inside <main>).
  const mainRef = useRef<HTMLElement>(null);
  const anchor = useRef<string | null>(null);
  useLayoutEffect(() => {
    const el = anchor.current ? document.getElementById(anchor.current) : null;
    anchor.current = null;
    if (el) el.scrollIntoView({ block: 'start' });
    else mainRef.current?.scrollTo(0, 0);
  }, [tab]);
  /** Opens a page at one of its sections (the vote on where we sleep, the travel info, sharing). */
  const goTo = (to: Tab, at: string) => {
    anchor.current = at;
    if (to === tab) document.getElementById(at)?.scrollIntoView({ block: 'start' });
    else setTab(to);
  };
  const goStart = (at: string) => goTo('start', at);

  // The undo bar disappears after a while.
  useEffect(() => {
    if (!undo) return;
    const id = setTimeout(clearUndo, 8000);
    return () => clearTimeout(id);
  }, [undo, clearUndo]);

  const changeVariant = (v: Variant) => {
    setVariant(v);
    const cur = trip.days.find((d) => d.id === selectedDayId);
    if (cur?.variant && cur.variant !== v) setSelectedDayId(variantDays(trip, v)[0]?.id ?? selectedDayId);
  };

  const showDay = (dayId: string) => {
    const d = trip.days.find((x) => x.id === dayId);
    if (d?.variant && d.variant !== variant) setVariant(d.variant);
    setSelectedDayId(dayId);
    setTab('route');
  };

  const openPolls = me ? trip.polls.filter((p) => !p.closed && !pollDecided(p, trip.riders.length) && !p.options.some((o) => o.votes.includes(me))).length : 0;
  const openNights = nights(trip, variant).filter((n) => n.kind === 'open').length;
  const meRider = trip.riders.find((r) => r.id === me);
  // A shared trip that is loading or cannot be opened shows its own screen instead.
  const blocked = sync.mode === 'shared' && ['loading', 'unreachable', 'newer', 'gone'].includes(sync.state);

  return (
    <div className={'app tab-' + tab}>
      <header className="topbar">
        <button type="button" className="brand" onClick={() => setTab('start')} aria-label={t('tab.start')}>
          <Thistle size={30} />
          <span className="brand-title">{trip.title}</span>
        </button>

        <nav className="tabs" aria-label={t('nav')}>
          {TABS.map((x) => (
            <button key={x.id} type="button" className={'tab' + (x.more ? ' tab-extra' : '') + (tab === x.id ? ' on' : '')} onClick={() => setTab(x.id)} aria-current={tab === x.id ? 'page' : undefined} title={t(('tab.' + x.id + '.hint') as 'tab.start.hint')}>
              <Icon name={x.icon} />
              <span>{t(('tab.' + x.id) as 'tab.start')}</span>
              {x.id === 'start' && openPolls > 0 && <span className="badge">{openPolls}</span>}
              {x.id === 'stays' && openNights > 0 && (
                <span className="badge" title={t('stay.chipOpen', { n: openNights })}>
                  {openNights}
                </span>
              )}
            </button>
          ))}
          <button type="button" className={'tab tab-more' + (MORE.some((x) => x.id === tab) ? ' on' : '')} onClick={() => setMore((m) => !m)} aria-expanded={more} aria-haspopup="menu">
            <Icon name="more" stroke={3} />
            <span>{t('tab.more')}</span>
          </button>
        </nav>
        {more && (
          <div className="more-back" onClick={() => setMore(false)}>
            <div className="more-menu card" role="menu" onClick={(e) => e.stopPropagation()}>
              {MORE.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  role="menuitem"
                  className={'me-item' + (tab === x.id ? ' on' : '')}
                  onClick={() => {
                    setTab(x.id);
                    setMore(false);
                  }}
                >
                  <Icon name={x.icon} size={18} /> {x.id === 'crew' ? t('me.crew') : t(('tab.' + x.id) as 'tab.start')}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="topbar-right">
          <SyncBadge onClick={() => goTo('crew', 'share')} />
          <button type="button" className="help-btn" onClick={() => setHelp(true)} aria-label={t('help.open')} title={t('help.open')}>
            <Icon name="help" size={20} />
          </button>
          <div className="flags" role="group" aria-label={t('language')}>
            <button type="button" className={'flag' + (lang === 'en' ? ' on' : '')} onClick={() => setLang('en')} aria-pressed={lang === 'en'} aria-label="English">
              <FlagUK size={24} />
            </button>
            <button type="button" className={'flag' + (lang === 'de' ? ' on' : '')} onClick={() => setLang('de')} aria-pressed={lang === 'de'} aria-label="Deutsch">
              <FlagDE size={24} />
            </button>
          </div>
          <div className="me-wrap">
            <button type="button" className="me-btn" onClick={() => setMenu((m) => !m)} aria-expanded={menu} title={t('me.switch')}>
              <RiderToken rider={meRider} size={26} />
              <span className="me-name">{meRider ? rn(meRider) : ''}</span>
            </button>
            {menu && (
              <div className="me-menu card" onMouseLeave={() => setMenu(false)}>
                <button
                  type="button"
                  className={'me-item me-crew' + (tab === 'crew' ? ' on' : '')}
                  onClick={() => {
                    setTab('crew');
                    setMenu(false);
                  }}
                >
                  <Icon name="crew" size={18} /> {t('me.crew')}
                </button>
                <div className="me-phone">
                  <div className="flags" role="group" aria-label={t('language')}>
                    <button type="button" className={'flag' + (lang === 'en' ? ' on' : '')} onClick={() => setLang('en')} aria-pressed={lang === 'en'} aria-label="English">
                      <FlagUK size={24} /> English
                    </button>
                    <button type="button" className={'flag' + (lang === 'de' ? ' on' : '')} onClick={() => setLang('de')} aria-pressed={lang === 'de'} aria-label="Deutsch">
                      <FlagDE size={24} /> Deutsch
                    </button>
                  </div>
                  <button
                    type="button"
                    className="me-item"
                    onClick={() => {
                      setHelp(true);
                      setMenu(false);
                    }}
                  >
                    <Icon name="help" size={18} /> {t('help.open')}
                  </button>
                </div>
                <div className="small muted pad-s">{t('me.switchHint')}</div>
                {trip.riders.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className={'me-item' + (r.id === me ? ' on' : '')}
                    onClick={() => {
                      setMe(r.id);
                      setMenu(false);
                    }}
                  >
                    <RiderToken rider={r} size={22} /> {rn(r)}
                    {r.id === me && <Icon name="check" size={16} />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="main" ref={mainRef}>
        {tab === 'start' && <StartView variant={variant} onVariant={changeVariant} onGo={setTab} onHelp={() => setHelp(true)} onShare={() => goTo('crew', 'share')} />}
        {tab === 'route' && <TripView variant={variant} onVariant={changeVariant} selectedDayId={selectedDayId} onSelectDay={setSelectedDayId} onGo={setTab} />}
        {tab === 'quests' && <QuestsView onShowDay={showDay} variant={variant} />}
        {tab === 'challenges' && <ChallengesView onShowDay={showDay} variant={variant} />}
        {tab === 'packing' && <PackingView onVote={() => goStart('poll-sleep')} onTravel={() => goStart('travel')} />}
        {tab === 'stays' && <StaysView variant={variant} onVariant={changeVariant} onShowDay={showDay} onGo={setTab} />}
        {tab === 'wallet' && <WalletView onGo={setTab} />}
        {tab === 'crew' && <CrewView />}
      </main>

      {undo && (
        <div className="toast" role="status">
          <span>{undo.label}</span>
          <button type="button" className="btn btn-small" onClick={doUndo}>
            <Icon name="undo" size={15} /> {t('undo')}
          </button>
          <button type="button" className="icon-btn icon-btn-small" onClick={clearUndo} aria-label={t('close')}>
            <Icon name="x" size={14} />
          </button>
        </div>
      )}
      {sync.notice && (
        <div className="toast toast-notice" role="status">
          <span>{t(sync.notice === 'dropped' ? 'sync.dropped' : 'sync.offlineLost')}</span>
          <button type="button" className="icon-btn icon-btn-small" onClick={sync.clearNotice} aria-label={t('close')}>
            <Icon name="x" size={14} />
          </button>
        </div>
      )}
      <SyncGate />
      {!me && !blocked && <JoinScreen />}
      {me && !blocked && help && <Guide onClose={() => setHelp(false)} />}
    </div>
  );
}
