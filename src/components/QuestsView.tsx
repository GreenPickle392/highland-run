import { useEffect, useMemo, useState } from 'react';
import type { Lang, Quest, Text, Variant } from '../types';
import {
  addIdea,
  dayDates,
  dayNumber,
  favouriteThreshold,
  inScotlandArea,
  nearestDay,
  planDays,
  planQuest,
  questDay,
  questState,
  restoreQuest,
  setQuestKind,
  skipQuest,
  unplanQuest,
  type QuestState,
} from '../lib/plan';
import { haversineKm } from '../lib/routing';
import { articleUrl, searchWiki, useWiki, type SearchArea, type WikiHit } from '../lib/wiki';
import { fmtDate } from '../i18n';
import { useStore } from '../store';
import { Icon } from './Icons';
import { PlacePhoto } from './Photo';
import { Modal, PlaceSearch, TokenRow, safeUrl, type Place } from './ui';

type Filter = 'all' | 'planned' | 'idea' | 'fun' | 'ride' | 'fav' | 'mine' | 'skipped';
const FILTERS: Filter[] = ['all', 'planned', 'idea', 'fun', 'ride', 'fav', 'mine', 'skipped'];

/** One-tap searches. German Wikipedia names most Scottish castles "… Castle", so that word works in both languages. */
const QUICK: { key: string; en: string; de: string }[] = [
  { key: 'castle', en: 'castle', de: 'Castle' },
  { key: 'waterfall', en: 'waterfall', de: 'Wasserfall' },
  { key: 'mountain', en: 'mountain', de: 'Berg' },
  { key: 'distillery', en: 'distillery', de: 'Whisky Brennerei' },
  { key: 'beach', en: 'beach', de: 'Strand' },
  { key: 'island', en: 'island', de: 'Insel' },
  { key: 'film', en: 'filming location', de: 'Drehort' },
];

const SCOTLAND: SearchArea = { lat: 56.9, lon: -4.6, km: 260 };

export function QuestsView({ onShowDay, variant }: { onShowDay: (dayId: string) => void; variant: Variant }) {
  const { trip, update, me, t, tx, lang } = useStore();
  const [filter, setFilter] = useState<Filter>('all');
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const [areaId, setAreaId] = useState('all');
  const n = trip.riders.length;
  const fav = favouriteThreshold(n);
  const query = q.trim().toLowerCase();

  // Search areas: all of Scotland, or around one day's stops.
  const areas = useMemo(() => {
    const out: { id: string; label: string; area: SearchArea }[] = [{ id: 'all', label: t('places.areaAll'), area: SCOTLAND }];
    planDays(trip, variant).forEach((d, i) => {
      const pts = d.stops.filter(inScotlandArea);
      if (!pts.length) return;
      const lat = pts.reduce((a, s) => a + s.lat, 0) / pts.length;
      const lon = pts.reduce((a, s) => a + s.lon, 0) / pts.length;
      const far = Math.max(...pts.map((s) => haversineKm(s, { lat, lon })));
      out.push({ id: d.id, label: `${t('day')} ${i + 1} · ${tx(d.title)}`, area: { lat, lon, km: Math.min(120, Math.max(20, far + 15)) } });
    });
    return out;
  }, [trip, variant, t, tx]);
  const area = (areas.find((a) => a.id === areaId) ?? areas[0]).area;

  const main = trip.quests.filter((x) => x.kind === 'main');
  const side = trip.quests.filter((x) => x.kind === 'side');
  const st = (x: Quest) => questState(trip, x);
  const test: Record<Filter, (x: Quest) => boolean> = {
    all: (x) => st(x) !== 'skipped',
    planned: (x) => st(x) === 'planned',
    idea: (x) => st(x) === 'idea',
    fun: (x) => x.tag === 'fun' && st(x) !== 'skipped',
    ride: (x) => x.tag === 'ride' && st(x) !== 'skipped',
    fav: (x) => x.votes.length >= fav && st(x) !== 'skipped',
    mine: (x) => !!me && x.votes.includes(me),
    skipped: (x) => st(x) === 'skipped',
  };
  const shown = side.filter(test[filter]);
  // On the route first (in day order), then ideas by popularity.
  const order = planDays(trip, variant).map((d) => d.id);
  const rank = (x: Quest) => {
    const d = questDay(trip, x.id);
    return d ? order.indexOf(d.id) + (order.includes(d.id) ? 0 : 50) : 100 - x.votes.length / 100;
  };
  shown.sort((a, b) => rank(a) - rank(b));
  // Main quests: on the route first, skipped ones last.
  const mainSorted = [...main].sort((a, b) => (st(a) === 'skipped' ? 1000 : 0) + rank(a) - ((st(b) === 'skipped' ? 1000 : 0) + rank(b)));

  const matches = query
    ? trip.quests.filter((x) => (tx(x.name) + ' ' + tx(x.desc)).toLowerCase().includes(query)).sort((a, b) => rank(a) - rank(b))
    : [];

  const toggleVote = (id: string) => {
    if (!me) return;
    update((draft) => {
      const x = draft.quests.find((y) => y.id === id);
      if (x) x.votes = x.votes.includes(me) ? x.votes.filter((v) => v !== me) : [...x.votes, me];
    });
  };

  const card = (x: Quest) =>
    x.kind === 'main' ? (
      <MainCard key={x.id} q={x} onShowDay={onShowDay} variant={variant} />
    ) : (
      <QuestCard key={x.id} q={x} fav={fav} onShowDay={onShowDay} onVote={() => toggleVote(x.id)} variant={variant} />
    );

  return (
    <div className="page places">
      <header className="page-head">
        <div>
          <h1>{t('quests.title')}</h1>
          <p className="muted intro">{t('quests.intro', { fav, n })}</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
          <Icon name="plus" /> {t('quest.add')}
        </button>
      </header>

      <div className="finder card">
        <div className="finder-row">
          <label className="search-field finder-input">
            <Icon name="search" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('places.searchPh')} aria-label={t('places.searchPh')} />
            {q && (
              <button type="button" className="icon-btn icon-btn-small" onClick={() => setQ('')} aria-label={t('places.clear')}>
                <Icon name="x" size={14} />
              </button>
            )}
          </label>
          <label className="finder-area">
            <span className="small muted">{t('places.near')}</span>
            <select value={areaId} onChange={(e) => setAreaId(e.target.value)}>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="quick-chips">
          <span className="small muted">{t('places.quick')}</span>
          {QUICK.map((k) => (
            <button key={k.key} type="button" className={'chip chip-btn chip-small' + (q === k[lang] ? ' on' : '')} onClick={() => setQ(q === k[lang] ? '' : k[lang])}>
              {t(('quick.' + k.key) as 'quick.castle')}
            </button>
          ))}
        </div>
      </div>

      {query ? (
        <>
          <section>
            <div className="section-head">
              <h2>
                <Icon name="list" /> {t('places.inList', { n: matches.length })}
              </h2>
            </div>
            <div className="quest-grid">
              {matches.map(card)}
              {!matches.length && <div className="empty">{t('places.noneInList')}</div>}
            </div>
          </section>
          <WikiResults query={q} area={area} variant={variant} lang={lang} />
        </>
      ) : (
        <>
          <section>
            <div className="section-head">
              <h2>
                <Icon name="quest" fill="#E3A21A" /> {t('quest.mainTitle')}
              </h2>
              <span className="muted small">{t('quest.mainHint')}</span>
            </div>
            <div className="main-quests">
              {mainSorted.map(card)}
              {!main.length && <div className="empty">{t('quest.mainNone')}</div>}
            </div>
          </section>

          <section>
            <div className="section-head">
              <h2>
                <Icon name="quest" fill="#C9B1DE" /> {t('quest.sideTitle')}
              </h2>
            </div>
            <div className="filters" role="group" aria-label={t('filter')}>
              {FILTERS.map((f) => (
                <button key={f} type="button" className={'chip chip-btn' + (filter === f ? ' on' : '') + (f === 'fun' || f === 'ride' ? ' chip-tag' : '')} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                  {t(('filter.' + f) as 'filter.all')} <span className="chip-count">{side.filter(test[f]).length}</span>
                </button>
              ))}
            </div>
            <div className="quest-grid">
              {shown.map(card)}
              {!shown.length && <div className="empty">{t('quest.none')}</div>}
            </div>
          </section>
        </>
      )}
      {adding && <AddQuest onClose={() => setAdding(false)} variant={variant} />}
    </div>
  );
}

function MainCard({ q, onShowDay, variant }: { q: Quest; onShowDay: (id: string) => void; variant: Variant }) {
  const { trip, t, tx } = useStore();
  const d = questDay(trip, q.id);
  const st = questState(trip, q);
  return (
    <article className={'card main-quest qs-' + st}>
      <PlacePhoto wiki={q.wiki} alt={tx(q.name)} mainId={q.id} tag={q.tag} className="mq-photo" />
      <div className="mq-body">
        <div className="mq-kicker">
          <Icon name="quest" size={14} fill="currentColor" stroke={1.5} /> {t('quest.main')}
        </div>
        <h3>{tx(q.name)}</h3>
        {q.desc && <p>{tx(q.desc)}</p>}
        <div className="mq-meta">
          {d ? (
            <button type="button" className="chip chip-btn" onClick={() => onShowDay(d.id)}>
              <Icon name="map" size={14} /> {t('quest.onDay', { n: dayNumber(trip, d.id) })}
            </button>
          ) : (
            <StateChip st={st} dayNum={0} />
          )}
          {q.cost && <span className="chip">{tx(q.cost)}</span>}
          <WikiLink wiki={q.wiki} />
        </div>
        <QuestActions q={q} st={st} onShowDay={onShowDay} variant={variant} />
      </div>
    </article>
  );
}

/** What can be done with a place: put it on a day, take it off, skip, restore, and switch main/side. */
function QuestActions({ q, st, onShowDay, variant }: { q: Quest; st: QuestState; onShowDay: (id: string) => void; variant: Variant }) {
  const { trip, update, t, tx } = useStore();
  const d = questDay(trip, q.id);
  const name = tx(q.name);
  const toMain = q.kind !== 'main';
  return (
    <div className="qc-actions">
      {st === 'planned' && d && (
        <>
          <button type="button" className="btn btn-small" onClick={() => onShowDay(d.id)}>
            <Icon name="map" size={14} /> {t('quest.showOnMap')}
          </button>
          <button type="button" className="btn btn-small" onClick={() => update((x) => unplanQuest(x, q.id), t('undo.toIdeas', { name }))}>
            <Icon name="x" size={14} /> {t('quest.unplan')}
          </button>
        </>
      )}
      {st === 'idea' && (
        <>
          <DaySelect variant={variant} suggested={q.dayId} onPick={(dayId) => update((x) => planQuest(x, q.id, dayId), t('undo.added', { name }))} />
          <button type="button" className="btn btn-small" onClick={() => update((x) => skipQuest(x, q.id), t('undo.skipped', { name }))}>
            <Icon name="skip" size={14} /> {t('quest.skip')}
          </button>
        </>
      )}
      {st === 'skipped' && (
        <>
          <button type="button" className="btn btn-small" onClick={() => update((x) => restoreQuest(x, q.id))}>
            <Icon name="restore" size={14} /> {t('quest.restore')}
          </button>
          <button type="button" className="link-btn small danger" onClick={() => update((x) => void (x.quests = x.quests.filter((y) => y.id !== q.id)), t('undo.deleted', { name }))}>
            {t('quest.deleteForGood')}
          </button>
        </>
      )}
      <button
        type="button"
        className={'kind-btn' + (toMain ? '' : ' is-main')}
        title={toMain ? t('kind.mainHint') : t('kind.sideHint')}
        onClick={() => update((x) => setQuestKind(x, q.id, toMain ? 'main' : 'side'), t(toMain ? 'undo.toMain' : 'undo.toSide', { name }))}
      >
        <Icon name="quest" size={14} fill={toMain ? '#E3A21A' : '#C9B1DE'} stroke={1.6} /> {toMain ? t('kind.toMain') : t('kind.toSide')}
      </button>
    </div>
  );
}

function WikiLink({ wiki }: { wiki?: string }) {
  const { lang } = useStore();
  const info = useWiki(wiki);
  if (!info) return null;
  return (
    <a className="small quest-link" href={articleUrl(info, lang)} target="_blank" rel="noreferrer">
      <Icon name="link" size={13} /> Wikipedia
    </a>
  );
}

function QuestCard({ q, fav, onShowDay, onVote, variant }: { q: Quest; fav: number; onShowDay: (id: string) => void; onVote: () => void; variant: Variant }) {
  const { trip, me, t, tx } = useStore();
  const st: QuestState = questState(trip, q);
  const d = questDay(trip, q.id);
  const mine = !!me && q.votes.includes(me);
  const isFav = q.votes.length >= fav;
  return (
    <article className={'card quest-card qs-' + st}>
      <div className="qc-media">
        <PlacePhoto wiki={q.wiki} alt={tx(q.name)} tag={q.tag} className="qc-photo" />
        <div className="qc-badges">
          <StateChip st={st} dayNum={d ? dayNumber(trip, d.id) : 0} />
          {isFav && (
            <span className="chip chip-fav">
              <Icon name="sparkle" size={13} /> {t('quest.favourite')}
            </span>
          )}
          {(q.tag === 'fun' || q.tag === 'ride') && <span className={'chip chip-small tag-' + q.tag}>{t(('filter.' + q.tag) as 'filter.fun')}</span>}
        </div>
      </div>
      <div className="qc-body">
        <h3>{tx(q.name)}</h3>
        {q.desc && <p className="small qc-desc">{tx(q.desc)}</p>}
        <div className="qc-meta">
          {q.cost && <span className="chip chip-small">{tx(q.cost)}</span>}
          {q.detour && <span className="chip chip-small">{tx(q.detour)}</span>}
          {safeUrl(q.link) && (
            <a className="small quest-link" href={safeUrl(q.link)} target="_blank" rel="noreferrer">
              <Icon name="link" size={13} /> {t('quest.link')}
            </a>
          )}
          <WikiLink wiki={q.wiki} />
        </div>
        <div className="qc-votes">
          <button type="button" className={'want-btn' + (mine ? ' on' : '')} onClick={onVote} disabled={!me} aria-pressed={mine}>
            <Icon name="heart" size={16} fill={mine ? 'currentColor' : 'none'} /> {mine ? t('quest.youWant') : t('quest.iWant')}
          </button>
          <TokenRow riders={trip.riders} ids={q.votes} max={4} size={18} />
          <span className="small muted">{q.votes.length ? t('quest.wantsOf', { n: q.votes.length, of: trip.riders.length }) : t('quest.noVotes')}</span>
        </div>
        <QuestActions q={q} st={st} onShowDay={onShowDay} variant={variant} />
      </div>
    </article>
  );
}

function StateChip({ st, dayNum }: { st: QuestState; dayNum: number }) {
  const { t } = useStore();
  if (st === 'planned') return <span className="status status-in">{t('quest.onDay', { n: dayNum })}</span>;
  if (st === 'idea') return <span className="status status-maybe">{t('legend.idea')}</span>;
  return <span className="status status-needs">{t('filter.skipped')}</span>;
}

/** "Add to day…" picker: choosing a day puts the place there right away. */
function DaySelect({ variant, suggested, onPick, label }: { variant: Variant; suggested?: string; onPick: (dayId: string) => void; label?: string }) {
  const { trip, t, tx, lang } = useStore();
  const dates = dayDates(trip);
  const days = planDays(trip, variant);
  return (
    <select className="day-select" value="" onChange={(e) => e.target.value && onPick(e.target.value)} aria-label={label ?? t('quest.addToDay')}>
      <option value="">{label ?? t('quest.addToDay')}</option>
      {days.map((d, i) => (
        <option key={d.id} value={d.id}>
          {d.id === suggested ? '★ ' : ''}
          {t('day')} {i + 1} · {fmtDate(dates[d.id], lang, 'dm')} · {tx(d.title)}
        </option>
      ))}
    </select>
  );
}

/** Live results from Wikipedia: sights with photos that can be saved as ideas or put on a day. */
function WikiResults({ query, area, variant, lang }: { query: string; area: SearchArea; variant: Variant; lang: Lang }) {
  const { t } = useStore();
  const [hits, setHits] = useState<WikiHit[]>([]);
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  const words = query.trim();

  useEffect(() => {
    if (words.length < 3) {
      setHits([]);
      setState('idle');
      return;
    }
    const ctl = new AbortController();
    setState('loading');
    const timer = setTimeout(async () => {
      try {
        setHits(await searchWiki(words, lang, area, ctl.signal));
        setState('idle');
      } catch {
        if (!ctl.signal.aborted) setState('error');
      }
    }, 450);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words, lang, area.lat, area.lon, area.km]);

  return (
    <section>
      <div className="section-head">
        <h2>
          <Icon name="photo" /> {t('places.wiki')}
        </h2>
        <span className="muted small">{t('places.wikiHint')}</span>
      </div>
      {words.length < 3 && <div className="empty">{t('places.typeMore')}</div>}
      {state === 'loading' && <div className="empty">{t('search.loading')}</div>}
      {state === 'error' && <div className="empty">{t('places.wikiError')}</div>}
      {state === 'idle' && words.length >= 3 && !hits.length && <div className="empty">{t('places.wikiNone')}</div>}
      <div className={'quest-grid' + (state === 'loading' ? ' stale' : '')}>
        {state !== 'error' && hits.map((h) => <HitCard key={h.ref} hit={h} variant={variant} />)}
      </div>
    </section>
  );
}

function HitCard({ hit, variant }: { hit: WikiHit; variant: Variant }) {
  const { trip, update, me, t, tx, lang } = useStore();
  const existing = trip.quests.find((q) => q.wiki === hit.ref || (q.wiki && hit.other && q.wiki.endsWith(':' + hit.other)) || haversineKm(q, hit) < 0.3);
  const near = nearestDay(trip, variant, hit);
  const desc: Text | undefined = hit.desc ? hit.desc.charAt(0).toUpperCase() + hit.desc.slice(1) : undefined;
  const place = { name: hit.title.replace(/\s*\([^)]*\)$/, ''), lat: hit.lat, lon: hit.lon, wiki: hit.ref, desc: desc ?? hit.extract?.split('. ')[0] };
  return (
    <article className={'card quest-card hit-card' + (existing ? ' qs-planned' : '')}>
      <div className="qc-media">
        <PlacePhoto wiki={hit.ref} alt={hit.title} className="qc-photo" />
        {near && (
          <div className="qc-badges">
            <span className="chip chip-small chip-dark">{t('places.nearDay', { n: dayNumber(trip, near.day.id), km: Math.round(near.km) })}</span>
          </div>
        )}
      </div>
      <div className="qc-body">
        <h3>{place.name}</h3>
        {desc && <p className="small qc-sub">{tx(desc)}</p>}
        {hit.extract && <p className="small qc-desc muted">{hit.extract}</p>}
        <div className="qc-meta">
          <a className="small quest-link" href={articleUrl(hit, lang)} target="_blank" rel="noreferrer">
            <Icon name="link" size={13} /> Wikipedia
          </a>
        </div>
        <div className="qc-actions">
          {existing ? (
            <span className="chip chip-green">
              <Icon name="check" size={14} /> {t('places.inListAlready', { name: tx(existing.name) })}
            </span>
          ) : (
            <>
              <button type="button" className="btn btn-small btn-primary" onClick={() => update((d) => void addIdea(d, { ...place, dayId: near?.day.id }, me), t('undo.idea', { name: place.name }))}>
                <Icon name="heart" size={14} /> {t('places.save')}
              </button>
              <DaySelect
                variant={variant}
                suggested={near?.day.id}
                onPick={(dayId) =>
                  update((d) => {
                    const id = addIdea(d, { ...place, dayId }, me);
                    planQuest(d, id, dayId);
                  }, t('undo.added', { name: place.name }))
                }
              />
            </>
          )}
        </div>
      </div>
    </article>
  );
}

function AddQuest({ onClose, variant }: { onClose: () => void; variant: Variant }) {
  const { trip, update, me, t, tx, lang } = useStore();
  const [name, setName] = useState('');
  const [place, setPlace] = useState<Place | null>(null);
  const [dayId, setDayId] = useState('');
  const [desc, setDesc] = useState('');
  const [cost, setCost] = useState('');
  const [kind, setKind] = useState<Quest['kind']>('side');
  const dates = dayDates(trip);
  const valid = name.trim() && place;
  return (
    <Modal title={t('quest.add')} onClose={onClose}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid || !place) return;
          update((d) => {
            const txt = (s: string): Text | undefined => s.trim() || undefined;
            const id = addIdea(d, { name: name.trim(), lat: place.lat, lon: place.lon, dayId: dayId || undefined, desc: txt(desc) }, me);
            const x = d.quests.find((y) => y.id === id)!;
            if (cost.trim()) x.cost = cost.trim();
            x.kind = kind;
            if (dayId) planQuest(d, id, dayId);
          }, t('undo.added', { name: name.trim() }));
          onClose();
        }}
      >
        <p className="small muted">{t('quest.addHint')}</p>
        <div className="field">
          <span>{t('quest.where')}</span>
          {place ? (
            <div className="picked">
              <Icon name="stop" size={16} /> <b>{place.name}</b> <span className="muted small">{place.sub}</span>
              <button type="button" className="link-btn" onClick={() => setPlace(null)}>
                {t('change')}
              </button>
            </div>
          ) : (
            <PlaceSearch
              autoFocus
              onPick={(p) => {
                setPlace(p);
                if (!name) setName(p.name);
              }}
            />
          )}
        </div>
        <label className="field">
          <span>{t('quest.name')}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="field">
          <span>{t('kind.label')}</span>
          <div className="kind-pick">
            <div className="seg" role="group" aria-label={t('kind.label')}>
              {(['main', 'side'] as const).map((k) => (
                <button key={k} type="button" className={kind === k ? 'on' : ''} aria-pressed={kind === k} onClick={() => setKind(k)}>
                  {t(k === 'main' ? 'quest.main' : 'quest.side')}
                </button>
              ))}
            </div>
            <span className="small muted">{t(kind === 'main' ? 'kind.mainHint' : 'kind.sideHint')}</span>
          </div>
        </div>
        <label className="field">
          <span>{t('quest.when')}</span>
          <select value={dayId} onChange={(e) => setDayId(e.target.value)}>
            <option value="">{t('quest.justIdea')}</option>
            {planDays(trip, variant).map((d, i) => (
              <option key={d.id} value={d.id}>
                {t('day')} {i + 1} · {fmtDate(dates[d.id], lang, 'dm')} · {tx(d.title)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{t('quest.desc')}</span>
          <input value={desc} onChange={(e) => setDesc(e.target.value)} />
        </label>
        <label className="field">
          <span>{t('quest.cost')}</span>
          <input value={cost} onChange={(e) => setCost(e.target.value)} placeholder="£10" />
        </label>
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>
            {t('cancel')}
          </button>
          <button type="submit" className="btn btn-primary" disabled={!valid}>
            {dayId ? t('quest.createOnDay') : t('quest.create')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
