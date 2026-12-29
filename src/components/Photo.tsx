import { useState } from 'react';
import type { QuestTag } from '../types';
import { photoCreditUrl, photoRef, useWiki } from '../lib/wiki';
import { useStore } from '../store';
import { Icon, QuestArt, type IconName } from './Icons';

const TAG_ICON: Record<QuestTag, IconName> = { fun: 'smile', ride: 'route', food: 'food', nature: 'mountain', culture: 'castle' };
const TAG_COLOR: Record<QuestTag, [string, string]> = {
  fun: ['#F5C542', '#E3A21A'],
  ride: ['#5B8FC7', '#0065BD'],
  food: ['#E9A178', '#B85C0E'],
  nature: ['#8DB580', '#2F7D4F'],
  culture: ['#C9B1DE', '#7B4FA0'],
};

const DRAWN = new Set(['skye', 'glenfinnan', 'lochness']);

/** Drawn stand-in while there is no photo (offline, still loading, or no article). */
export function PlaceArt({ tag, mainId }: { tag?: QuestTag; mainId?: string }) {
  // Drawings exist for the three first main quests; any other place gets the drawing of its kind.
  if (mainId && DRAWN.has(mainId)) return <QuestArt id={mainId} />;
  const [a, b] = TAG_COLOR[tag ?? 'nature'];
  return (
    <span className="place-art" style={{ background: `linear-gradient(135deg, ${a}, ${b})` }}>
      <svg viewBox="0 0 120 70" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 52 26 34l14 9 22-17 20 16 14-8 24 14v22H0Z" fill="rgba(20,33,61,.18)" />
        <path d="M0 60c14-4 26-4 40 0s26 4 40 0 26-4 40 0v10H0Z" fill="rgba(255,255,255,.22)" />
      </svg>
      <Icon name={TAG_ICON[tag ?? 'nature']} size={30} stroke={1.8} />
    </span>
  );
}

/** A place's photo from Wikipedia, with a credit link to the file page (author and licence). */
export function PlacePhoto({ wiki, alt, tag, mainId, className, credit = true }: { wiki?: string; alt: string; tag?: QuestTag; mainId?: string; className?: string; credit?: boolean }) {
  const { t } = useStore();
  const info = useWiki(photoRef(wiki));
  const [broken, setBroken] = useState(false);
  const cls = 'photo' + (className ? ' ' + className : '');
  if (info?.thumb && !broken) {
    const creditUrl = photoCreditUrl(info);
    return (
      <figure className={cls}>
        <img src={info.thumb} alt={alt} loading="lazy" decoding="async" onError={() => setBroken(true)} />
        {credit && creditUrl && (
          <a className="photo-credit" href={creditUrl} target="_blank" rel="noreferrer" title={t('photo.credit')}>
            <Icon name="photo" size={11} /> Wikimedia
          </a>
        )}
      </figure>
    );
  }
  return (
    <div className={cls + ' photo-art' + (wiki && info === undefined ? ' photo-loading' : '')} aria-hidden="true">
      <PlaceArt tag={tag} mainId={mainId} />
    </div>
  );
}
