import { useState } from 'react';
import type { Spot } from '../lib/stays';
import { useStore } from '../store';
import { Icon } from './Icons';
import { PlaceSearch } from './ui';

/** Where a stay or an option is: the address, or a button to add one; a click opens the address search in place. */
export function SpotField({ address, hint, onPick, onClear }: { address?: string; hint?: string; onPick: (at: Spot, name: string) => void; onClear: () => void }) {
  const { t } = useStore();
  const [open, setOpen] = useState(false);
  if (open)
    return (
      <div
        className="spot-search"
        // Inside a form: Enter picks nothing and sends nothing, Escape closes the search.
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.preventDefault();
          if (e.key === 'Escape') setOpen(false);
        }}
      >
        <PlaceSearch
          autoFocus
          placeholder={t('stay.spotSearch')}
          onPick={(p) => {
            onPick({ lat: p.lat, lon: p.lon, address: [p.name, p.sub].filter(Boolean).join(', ') }, p.name);
            setOpen(false);
          }}
        />
        <button type="button" className="link-btn small" onClick={() => setOpen(false)}>
          {t('cancel')}
        </button>
      </div>
    );
  return (
    <span className={'spot' + (address ? '' : ' spot-empty')}>
      <button type="button" className="spot-btn" onClick={() => setOpen(true)} title={address ? t('stay.spotChange') : hint}>
        <Icon name="stop" size={13} />
        <span className="ellipsis">{address ?? t('stay.spotAdd')}</span>
      </button>
      {address && (
        <button type="button" className="spot-x" onClick={onClear} aria-label={t('stay.spotRemove')} title={t('stay.spotRemove')}>
          <Icon name="x" size={11} stroke={2.6} />
        </button>
      )}
    </span>
  );
}
