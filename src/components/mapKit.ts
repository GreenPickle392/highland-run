import { setWorkerUrl, type Map as MLMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
// MapLibre 6 loads its worker from a separate file; let Vite ship it and tell MapLibre where it is.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { Booking, Day } from '../types';
import { nightPlace } from '../lib/stays';

setWorkerUrl(workerUrl);

/** Free vector tiles from OpenFreeMap (OpenStreetMap data): no account, no key. */
export const STYLE = 'https://tiles.openfreemap.org/styles/positron';

export function recolor(map: MLMap) {
  const set = (layer: string, prop: string, value: unknown) => {
    if (map.getLayer(layer)) map.setPaintProperty(layer, prop as never, value as never);
  };
  set('background', 'background-color', '#F4EDDF');
  set('water', 'fill-color', '#A9CCE6');
  set('waterway', 'line-color', '#A9CCE6');
  set('park', 'fill-color', '#DCE8CB');
  set('landcover_wood', 'fill-color', '#D3E3C1');
  set('landuse_residential', 'fill-color', '#EEE3CF');
  set('building', 'fill-color', '#E9DDC7');
  set('boundary_2', 'line-color', '#9C8FB5');
  for (const l of ['label_city', 'label_city_capital', 'label_town', 'label_village', 'label_other', 'label_country_1', 'label_country_2', 'label_country_3', 'label_state']) {
    set(l, 'text-color', '#14213D');
    set(l, 'text-halo-color', '#FFF9EE');
  }
  set('water_name_point_label', 'text-color', '#2C5F8A');
  set('water_name_line_label', 'text-color', '#2C5F8A');
  // Soft shaded relief (Natural Earth) at low zoom: the Highlands should look like mountains.
  if (map.getSource('ne2_shaded') && !map.getLayer('hr-relief')) {
    map.addLayer(
      { id: 'hr-relief', type: 'raster', source: 'ne2_shaded', maxzoom: 10, paint: { 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 4, 0.35, 9, 0.12], 'raster-saturation': -0.4 } },
      map.getLayer('park') ? 'park' : undefined,
    );
  }
}

export function firstSymbolLayer(map: MLMap): string | undefined {
  return map.getStyle().layers?.find((l) => l.type === 'symbol')?.id;
}

export function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export const HOUSE =
  '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5M10 20v-5h4v5"/></svg>';

/** Where a stay is: its own place, else where the first of its nights in this plan ends. */
export function stayPoint(b: Booking, days: Day[]): { lat: number; lon: number } | undefined {
  if (b.lat !== undefined && b.lon !== undefined) return { lat: b.lat, lon: b.lon };
  const first = days.find((d) => b.dayIds?.includes(d.id));
  return first ? nightPlace(first) : undefined;
}

export type PinTone = 'booked' | 'open' | 'optional' | 'empty' | 'option';

/**
 * A house marker with the stay's name: green when booked, dashed red while open. With a text icon instead of the
 * house: "!" for a night with nothing yet, a letter for one of the places the crew is choosing between.
 */
export function stayPin(label: string, tone: PinTone, aria: string, icon: 'house' | (string & {}) = 'house'): HTMLButtonElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'spin spin-' + tone;
  el.setAttribute('aria-label', aria);
  const ico = document.createElement('span');
  ico.className = 'spin-ico';
  if (icon === 'house') ico.innerHTML = HOUSE;
  else ico.textContent = icon;
  const name = document.createElement('span');
  name.className = 'spin-name';
  name.textContent = label;
  el.append(ico, name);
  return el;
}

export const toneOf = (b: Booking): PinTone => (b.status === 'booked' || b.status === 'deposit' ? 'booked' : b.status === 'optional' ? 'optional' : 'open');
