import { TRAVEL_CHECKED, TRAVEL_GROUPS, TRAVEL_MUSTS, TRAVEL_SOURCES, type TravelItem } from '../data/travel';
import { useStore } from '../store';
import { Icon } from './Icons';

/** What riders with a German passport need for Scotland: the three must-haves, then the rules worth knowing. */
export function TravelInfo({ onPacking }: { onPacking: () => void }) {
  const { t, lang } = useStore();
  const l = lang === 'de' ? 1 : 0;
  const link = (it: TravelItem) =>
    it.link && (
      <a className="small quest-link" href={it.link.url} target="_blank" rel="noreferrer">
        <Icon name="link" size={13} /> {it.link.label[l]}
      </a>
    );
  return (
    <section className="card travel-card" id="travel">
      <div className="travel-head">
        <h2>
          <Icon name="compass" /> {t('travel.title')}
        </h2>
        <span className="small muted">{t('travel.checked', { when: TRAVEL_CHECKED[l] })}</span>
      </div>
      <div className="travel-musts">
        {TRAVEL_MUSTS.map((it, i) => (
          <article key={i} className="travel-must">
            <div className="travel-must-head">
              <span className="travel-must-icon">
                <Icon name={it.icon} size={18} />
              </span>
              <span className="travel-badge">{t('travel.must')}</span>
            </div>
            <h3>{it.title[l]}</h3>
            <p className="small">{it.text[l]}</p>
            {link(it)}
          </article>
        ))}
      </div>
      <p className="travel-pack small">
        <Icon name="check" size={15} stroke={2.6} /> {t('travel.packHint')}{' '}
        <button type="button" className="link-btn small" onClick={onPacking}>
          {t('travel.toPacking')}
        </button>
      </p>
      <div className="travel-groups">
        {TRAVEL_GROUPS.map((g) => (
          <details key={g.id} className="travel-group" open>
            <summary>
              <Icon name={g.icon} size={17} /> <b>{g.title[l]}</b> <span className="chip chip-small">{g.items.length}</span>
            </summary>
            <ul>
              {g.items.map((it, i) => (
                <li key={i}>
                  <Icon name={it.icon} size={15} />
                  <div>
                    <b>{it.title[l]}</b>
                    <p className="small">{it.text[l]}</p>
                    {link(it)}
                  </div>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
      <div className="travel-sources small">
        <span className="muted">{t('travel.sources')}</span>
        {TRAVEL_SOURCES.map((s) => (
          <a key={s.url} href={s.url} target="_blank" rel="noreferrer">
            {s.label[l]}
          </a>
        ))}
      </div>
    </section>
  );
}
