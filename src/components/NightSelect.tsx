import type { Day } from '../types';
import { addStay, nightKind, nightPlace, setNightKind, setNightStay, stayOfNight, stays } from '../lib/stays';
import { useStore } from '../store';

/**
 * Where one night is spent, as a single choice: still open, on the ferry, at home, one of the stays, or a new stay
 * where the day ends. The plan guesses ferry and home nights; this lets the crew change them like any other night.
 */
export function NightSelect({ day }: { day: Day }) {
  const { trip, update, t, tx } = useStore();
  const stay = stayOfNight(trip, day.id);
  const here = nightPlace(day);
  return (
    <select
      value={stay ? stay.id : '__' + nightKind(trip, day)}
      aria-label={t('night.label')}
      onChange={(e) => {
        const v = e.target.value;
        if (v === '__new') update((d) => void addStay(d, here?.name ?? t('stay.newName'), [day.id], here), t('undo.stayAdded'));
        else if (v.startsWith('__')) update((d) => setNightKind(d, day.id, v.slice(2) as 'open' | 'ferry' | 'home'), t('undo.nightSet'));
        else update((d) => setNightStay(d, day.id, v), t('undo.nightSet'));
      }}
    >
      <optgroup label={t('night.noStay')}>
        <option value="__open">{t('night.open')}</option>
        <option value="__ferry">{t('night.ferry')}</option>
        <option value="__home">{t('night.home')}</option>
      </optgroup>
      <optgroup label={t('night.stays')}>
        {stays(trip).map((b) => (
          <option key={b.id} value={b.id}>
            {tx(b.title)}
          </option>
        ))}
        <option value="__new">{t('night.newHere', { place: here ? tx(here.name) : t('stay.newName') })}</option>
      </optgroup>
    </select>
  );
}
