// Precomputes the road routes of the starting plan into src/data/routes.json,
// so the map shows real routes instantly and the free routing servers are not hit on every visit.
// Run again after changing src/data/seed.ts:  npm run routes
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { seedTrip } from '../src/data/seed.ts';
import { daySegments, segmentKey, routeStops } from '../src/lib/routing.ts';

const out = new URL('../src/data/routes.json', import.meta.url);
const old = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : {};
const routes = {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

for (const day of seedTrip.days) {
  for (const seg of daySegments(day)) {
    if (seg.kind !== 'road') continue;
    const key = segmentKey(seg.stops);
    if (routes[key]) continue;
    if (old[key] && !old[key].approx && !process.argv.includes('--force')) {
      routes[key] = old[key];
      continue;
    }
    const r = await routeStops(seg.stops, { headers: { 'User-Agent': 'highland-run-trip-planner (open source)' } });
    routes[key] = r;
    console.log(day.id.padEnd(5), String(r.km).padStart(7), 'km', String(r.min).padStart(5), 'min', r.coords.length, 'pts', r.approx ? 'APPROX' : '');
    await sleep(1100); // be gentle with the free servers
  }
}

writeFileSync(out, JSON.stringify(routes));
console.log('wrote', Object.keys(routes).length, 'routes,', Math.round(JSON.stringify(routes).length / 1024), 'KB');
