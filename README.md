# Highland Run 2027

A trip planner for a motorcycle group trip from Stuttgart to Scotland in August 2027:
route map, day-by-day plan, places with photos, challenges, crew votes, bookings, a shared kitty and a packing list.
English and German, switch with the flags at the top.

No Google Cloud account and no API keys: the map, routing and place search use free OpenStreetMap services,
photos and the sights search come from Wikipedia. The whole crew plans in one shared plan, opened with a secret link
(no accounts), hosted on Cloudflare's free plan.

## Run it locally

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
npm run dev
```

The site opens at http://localhost:5173.

### Testing as several riders

- On first visit you pick your helmet (rider), then a short "How it works" guide opens. You can open it again
  any time with the **?** at the top. Switch rider with the helmet at the top right, for example to vote as somebody else.
- Two browser windows on the same computer stay in sync, so you can be Rider 1 in one and Rider 2 in the other.
- Without a trip link, everything is saved in this browser only (localStorage). Under **Crew** (in the helmet menu at
  the top right) you can download a backup, load it again, or start over with the original plan.
- To try the shared plan locally, run the Worker next to the dev server: `npm run build` once, then `npm run dev:api`
  in a second terminal (it reads the creation code from `.dev.vars`, e.g. `CREATE_CODE=dev-code`).

## What it does

| Section | What's in it |
| --- | --- |
| **Start** | What to do next, in six steps (dates, places, votes, route, bookings, packing), each with its status and a button that takes you there; the first open step is highlighted. **Dates and trip length**: change the start date (the whole plan moves), the end date, or the days at each base with − and +, and tick when the crew agreed. A "good to know" card with useful and fun facts, the challenges, **travel info for German citizens** (the must-haves: passport, UK ETA, licence and bike papers; then road rules, money and phone, customs, health, with links to the official pages), and the open questions to vote on: the way home (decides which plan the map shows), where we sleep (house, B&Bs, hostels, campsites or a mix) and the free day. |
| **Route** | All days in a strip at the top, grouped in chapters (on a computer the day panel on the left folds away with the tab at its edge, for a bigger map), with the switch between the two ways home (A: ferry home, then Belgium; B: two more days, then split up). Click a day to open it; click the open day again (or "Whole trip") to close it: the panel then lists all days with date, km, riding time and night, and the map shows the whole trip. **Way home**: click its label in the strip to rename each way, give it more or fewer days (− and +), show it on the map, or, once the crew decided, make one way the plan for everyone (the other way's days go; undo is possible). With one way home, "Plan two ways home" starts a second one. **Day and map**: the selected day with distance, riding time (+25% for riding as a group), its stops with photos, ideas and challenges nearby. Remove a stop with ✕, drag it by its handle to change the order (or use the arrow keys on the handle), move it to another day (the list shows each day's km before and after), change name, type and note in place. **Times work themselves out** from the first stop, the riding and the stops on the way; type a time to fix it (a ferry), and a late arrival gets a note. A riding day over 200 km without a fuel stop gets a reminder with a link to fuel stations around halfway. Click the night to pick the stay and type its **address** right there: the map shows the pin, and the days that end or start at that stay ride to and from that address (so km and times fit); ideas near the day show the extra km. Add a place by searching for it, with one click on an idea near the day, or with a right-click on the map (press and hold on a phone); a plain click on the map only closes the open popup, and so does Escape. The ⋯ menu inserts a new day after this one or deletes the day; later dates move along. Every removal can be undone from the bar at the bottom. Right: the map with the real motorcycle route, numbered stops, a house for every stay (click it to plan a day that starts there), main quests, places on other days and the ideas near the selected day ("Whole trip" shows all of them) (click a star, or right-click the map, to add it to a day: the popup offers the day where it fits best, and the selected day if that works too, each with its date and the detour, first a quick guess, then the real km by road, and a warning when the day gets longer than the limit; a place planned on another day shows that day; skip it, or make it a main or side quest; a numbered stop can be taken out of the day). Every place's popup says **how far it is from the base** (ride time and km, the road drawn on the map): from where the selected day starts, or from the house you clicked last, and names the stay's address when it has one. **Names** shows a flag with the name next to every place and stop (flags that would overlap wait until you zoom in). The **map filter** (folded under its button) shows or hides main quests, side quests, ideas, skipped places, challenges and the other days' routes, or only one kind of place (castles, nature, roads, fun, food); each browser remembers its own filter. Tap "Main quest" / "Side quest" in a day's stop list to switch it. "Ride it in Google Maps", GPX download, "Play the trip". **Riding limit** (270 km a day to start, changeable in the overview, in a warning or under Crew; 0 turns it off): longer days get a red mark in the day strip and a warning with **Split into N days**, which puts nights on the way at a stop near the right place or on the road itself (named after the nearest town); on day 1 the start moves earlier so the ferry keeps its date. **Chapters**: click a chapter's name in the strip to rename it, recolour it, make it a stay at one place or a ride, move it earlier or later, start a new chapter from one of its days, join it with the next, or remove it (its days stay). **+ Chapter** adds one (a few days at one place, say) after any chapter; the trip gets longer and says by how much. **Overview**: a board with a column per day: drag stops between days (the km before → after shows while you drag), drag a day or a whole chapter to move it, ✂ between two days starts a new chapter, drag ideas from the list on the left onto a day. Each day shows its night. Printing gives the day-by-day table. |
| **Stays** | Every night in a strip under the same chapters as on Route (a stay has its chapter's colour; click a chapter to edit it), each night a stay, on the ferry, home, or nothing yet: click any night that is not a stay to change it (the plan guesses ferry and home nights, the crew decides). A night that does not match its chapter (say a night too many at the first base) gets a note with both fixes: sleep at the chapter's stay, or move the day to the neighbouring chapter. Then a small map of all stays (click one to jump to its card), then one card per stay with its address (searched on OpenStreetMap; the maps and Directions use it): nights (− and +), price per rider, directions, the booking page, who booked it. Collect **options** with a link, a price and an address, vote (one vote each), and "I booked it" makes an option the booking (with its address). Options with an address get a letter on a small map next to the stops of the days that start there, with the average and longest ride to those stops, so the crew sees which place suits the plan best. Nights with nothing yet get a list to pick a stay or start one. Costs per rider, open stays counted with their estimate or the option in the lead. |
| **Places** | Every place with a photo from Wikipedia. Main quests (everyone is in) and side quests (the crew votes); any place can be switched between the two, and new places start as either. Every place is on a day, an idea for later, or skipped. Filters (just for fun, for riders, favourites, mine). A **live search** finds places in our list and sights on Wikipedia, in all of Scotland or near one day, with quick searches (castles, waterfalls, film locations …); save a find as an idea or put it on a day. "I want this" votes, crew favourites at 60% of the crew (5 of 8). |
| **Challenges** | Sporty, funny, tasty and riding challenges with points (Ben Nevis, two Munros in Glen Coe, The Cobbler, Arthur's Seat at sunrise, a dip in the Fairy Pools, haggis, Bealach na Bà without putting a foot down …). Say "I'm in", tick "Done", and the leaderboard adds up the points. Add your own. |
| **Wallet** | Bookings as tickets (to book, deposit, booked, optional) with prices or estimates; beds are summed up in one line that leads to Stays. Each booking belongs to a day, so its date and nights follow the plan when dates change. An expense log in £ or €, who is up or down, and the fewest payments to settle up. |
| **Packing** | A checklist for everyone (papers, bike, riding gear, weather, tech, ferry night, health): each rider ticks their own items or marks one "not for me". Group kit (tools, first aid kit, tyre repair …) is needed once: pick who brings it. A camping section appears once campsites lead the vote on where we sleep. Progress for you and the crew, and the rules worth knowing before you go, with a link to the travel info. |
| **On a phone** | Five buttons at the bottom (Challenges, Wallet, Packing and Crew are under More), language and help in the helmet menu. On Route the map fills the screen and the day is a panel you pull up; the overview shows one day per screen. |
| **Crew** (helmet menu) | **Shared plan**: put the plan online (with the creation code), copy or send the secret link, see the version history and restore any version, make a new link if the old one leaked, or go back to this browser's own plan. Riders (any number, starts with 8), names and helmet colours, trip settings (name, decision deadline, exchange rate), backup and reset. The start page reminds you to download a backup if this device has none, or none for two weeks while the plan changed. Backups from the first version still load. |

## Free services used

| What | Service | Notes |
| --- | --- | --- |
| Map tiles | [OpenFreeMap](https://openfreemap.org) | OpenStreetMap data, no key |
| Routing | [Valhalla on FOSSGIS](https://valhalla1.openstreetmap.de) (motorcycle profile) | fallback: [OSRM demo server](https://project-osrm.org) |
| Place search | [Photon by komoot](https://photon.komoot.io) | |
| Photos, sights search | [Wikipedia](https://www.wikipedia.org) API | no key; photos are from Wikimedia Commons, the "Wikimedia" label links to each photo's author and licence. Looked-up photos are remembered in the browser for two weeks |
| Navigation | Google Maps links ([Maps URLs](https://developers.google.com/maps/documentation/urls/get-started)) | plain links, no account or key |
| Fonts | Rubik, Alfa Slab One | bundled with the site, no Google Fonts requests |
| Hosting, shared plan | [Cloudflare Workers](https://developers.cloudflare.com/workers/) and [Durable Objects](https://developers.cloudflare.com/durable-objects/) | free plan; one small SQLite database per trip |

The routes of the starting plan are precomputed in `src/data/routes.json`, so the map is instant and the free
servers are only asked when a day is edited. Fetched routes are remembered in the browser.

## Commands

| Command | |
| --- | --- |
| `npm run dev` | development server with hot reload |
| `npm test` | unit tests (planner: add, remove, skip, move, insert and delete days; dates, trip length and booking nights; riding limit and splitting long days; main and side quests and map categories; camping kit; travel info texts; the sync engine: batching, two riders saving at once, live updates during a save, offline, dead links; packing progress; leaderboard; money and settle-up; votes; routing helpers; links; GPX; Scotland-only search; loading old saves) |
| `npm run build` | production build into `dist/` (static files, works on GitHub Pages) |
| `npm run preview` | serve the production build locally |
| `npm run routes` | recompute `src/data/routes.json` after changing the starting plan in `src/data/seed.ts` |
| `npm run dev:api` | the Worker and its trip storage on http://localhost:8787 (the dev server sends `/api` there) |
| `npm run deploy` | build and publish to Cloudflare (`npx wrangler login` first) |

## Project layout

```
src/
  data/seed.ts        starting plan: days, stops, quests, polls, bookings (EN + DE)
  data/extras.ts      more place ideas, challenges, packing list
  data/facts.ts       useful and fun facts
  data/travel.ts      travel info for German citizens (checked December 2026)
  data/routes.json    precomputed routes for the starting plan
  lib/plan.ts         plan logic: dates and trip length, return options, places (planned / idea / skipped), planner changes, moving stops and days, km estimates, booking nights, packing, leaderboard, readiness
  lib/stays.ts        nights and stays: which stay each night belongs to, options, votes and addresses, the move to format 6
  lib/useRideTimes.ts ride times from the options to the stops (Valhalla matrix, OSRM as a fallback)
  lib/chapters.ts     chapters: move, split, join, remove, add
  lib/times.ts        times of the day from riding time and stops
  lib/backup.ts       backup download and the reminder
  components/mapKit.ts  map style and the stay markers, shared by the route map and the stays map
  lib/money.ts        balances and settle-up
  lib/routing.ts      Valhalla / OSRM routing, polyline decoding, simplification
  lib/useRoutes.ts    route cache for the map
  lib/links.ts        Google Maps links and GPX export
  lib/wiki.ts         Wikipedia photos and sights search, with a browser cache
  lib/mapFilter.ts    what the map shows (saved per browser)
  components/         start page, guide, day strip, chapter editor, way-home editor, day panel, whole-trip list, address field, night chooser, move sheet, board, map, stays, places, challenges, polls, wallet, packing, crew
  i18n.ts             all interface text in English and German
  lib/sync.ts         shared plan: trip links, the sync engine, live updates
  store.tsx           the trip as one JSON document: in this browser, or shared through lib/sync.ts
worker/index.ts       Cloudflare Worker: the API and one Durable Object per trip
wrangler.jsonc        Cloudflare settings
public/_headers       security headers for the site's files
```

## The shared plan

- **Link instead of accounts.** A trip is opened with a link like `https://…/#trip=<id>.<secret>`. The part after `#`
  never reaches a server when someone opens the link; the site removes it from the address bar and remembers the trip
  on that device. Whoever has the link can see and change the plan. **Make a new link** (Crew page) locks out the old one.
- **One Durable Object per trip** stores the plan as JSON in its own SQLite database, plus every saved version
  (the last 100 in full, older ones one per day) and only a hash of the secret.
- **No lost changes.** Every change is a small function on the plan. The site applies it at once, sends changes in
  batches, and if someone else saved in between (the server answers 409), applies them again on top of the newer
  plan. Everyone with the plan open gets changes live over a WebSocket. Offline, changes wait on the device and go out
  when the connection is back.
- **Creating trips needs a code** (the Worker secret `CREATE_CODE`), so strangers cannot fill the free plan.
  Set it with `npx wrangler secret put CREATE_CODE`.
- **Free plan:** 100,000 requests a day and 5 GB of Durable Object storage; a planned trip is about 70 KB.

### Publish it yourself

```bash
npx wrangler login --scopes account:read workers_scripts:write   # only what the deploy needs
npm run deploy
npx wrangler secret put CREATE_CODE                               # pick a code for creating trips
```

Then open the site, go to **Crew → Shared plan**, enter the code and send the link to the crew.

## License

MIT. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
