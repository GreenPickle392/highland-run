import type { Day, Stop } from '../types';

const ll = (s: { lat: number; lon: number }) => s.lat.toFixed(6) + ',' + s.lon.toFixed(6);

/**
 * A plain Google Maps directions link (documented "Maps URLs", no API key or account needed).
 * Google allows at most 9 waypoints; extra middle stops are dropped evenly.
 */
export function googleMapsDirections(stops: { lat: number; lon: number }[]): string {
  const pts = dedupe(stops);
  if (pts.length === 0) return 'https://www.google.com/maps';
  if (pts.length === 1) return googleMapsPlace(pts[0]);
  const origin = pts[0];
  const dest = pts[pts.length - 1];
  let mid = pts.slice(1, -1);
  if (mid.length > 9) {
    const step = mid.length / 9;
    mid = Array.from({ length: 9 }, (_, i) => mid[Math.floor(i * step)]);
  }
  const p = new URLSearchParams({ api: '1', origin: ll(origin), destination: ll(dest), travelmode: 'driving' });
  if (mid.length) p.set('waypoints', mid.map(ll).join('|'));
  return 'https://www.google.com/maps/dir/?' + p.toString();
}

/** Navigate from wherever you are now to one stop. */
export function googleMapsNavigate(stop: { lat: number; lon: number }): string {
  const p = new URLSearchParams({ api: '1', destination: ll(stop), travelmode: 'driving', dir_action: 'navigate' });
  return 'https://www.google.com/maps/dir/?' + p.toString();
}

export function googleMapsPlace(stop: { lat: number; lon: number }): string {
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(ll(stop));
}

function dedupe<T extends { lat: number; lon: number }>(stops: T[]): T[] {
  return stops.filter((s, i) => i === 0 || ll(s) !== ll(stops[i - 1]));
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * GPX 1.1 for sat-navs: stops as waypoints and as a route (navigators recalculate it),
 * plus the exact planned line as a track.
 */
export function dayGpx(day: Day, title: string, stopName: (s: Stop) => string, tracks: [number, number][][], date?: string): string {
  const wpts = day.stops
    .map((s) => `  <wpt lat="${s.lat}" lon="${s.lon}"><name>${esc(stopName(s))}</name>${s.time ? `<desc>${esc(s.time)}</desc>` : ''}</wpt>`)
    .join('\n');
  const rte = day.stops.map((s) => `    <rtept lat="${s.lat}" lon="${s.lon}"><name>${esc(stopName(s))}</name></rtept>`).join('\n');
  const trk = tracks
    .filter((t) => t.length > 1)
    .map((t) => '    <trkseg>\n' + t.map(([lon, lat]) => `      <trkpt lat="${lat}" lon="${lon}"/>`).join('\n') + '\n    </trkseg>')
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Highland Run trip planner" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>${esc(title)}</name>${date ? `<time>${date}T08:00:00Z</time>` : ''}</metadata>
${wpts}
  <rte>
    <name>${esc(title)}</name>
${rte}
  </rte>
  <trk>
    <name>${esc(title)}</name>
${trk}
  </trk>
</gpx>
`;
}

export function download(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
