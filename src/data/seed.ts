import type { Day, Quest, Stop, StopKind, Text, Trip } from '../types';
import { toV6, type TripV5 } from '../lib/stays.ts';
import { SEED_WIKI, moreIdeas, seedChallenges, seedPacking } from './extras.ts';

/**
 * The starting plan, built from the crew's notes:
 * ferry out Sat 14 Aug 2027 (DFDS IJmuiden → North Shields), via Edinburgh to a base in Fort William,
 * then a base near Edinburgh, home either on Sun 22 Aug (A, with a night in Belgium) or Tue 24 Aug (B).
 * Main quests: Isle of Skye, Loch Ness, Glenfinnan. No England beyond the ride from the port.
 *
 * Days have no stored dates: day 1 is startDate, the rest follow in array order (shared days, then each return option).
 * Plain JS objects only (no enums), so Node can import this file directly for scripts/precompute-routes.mjs.
 */

const t = (en: string, de: string): Text => ({ en, de });

let n = 0;
const s = (name: Text, lat: number, lon: number, kind: StopKind, time?: string, note?: Text, extra: Partial<Stop> = {}): Stop => ({
  id: 's' + (++n).toString(36),
  name,
  lat,
  lon,
  kind,
  ...(time ? { time } : {}),
  ...(note ? { note } : {}),
  ...extra,
});

const P = {
  stuttgart: [48.7758, 9.1829],
  ijmuiden: [52.464, 4.6],
  nshields: [54.9967, -1.47],
  carterbar: [55.3544, -2.4803],
  queensferry: [55.99, -3.3985],
  crianlarich: [56.3907, -4.6176],
  glencoe: [56.6823, -5.1006],
  fortwilliam: [56.8198, -5.1047],
  glenfinnan: [56.8719, -5.4318],
  mallaig: [57.0047, -5.8296],
  armadale: [57.0649, -5.8975],
  portree: [57.4125, -6.1955],
  storr: [57.4977, -6.158],
  kyleakin: [57.2725, -5.7376],
  eileandonan: [57.274, -5.5161],
  commando: [56.8958, -4.9372],
  fortaugustus: [57.1449, -4.6805],
  urquhart: [57.3242, -4.4419],
  inverness: [57.4778, -4.2247],
  dores: [57.3819, -4.3318],
  foyers: [57.2493, -4.4894],
  tornapress: [57.416, -5.627],
  applecross: [57.433, -5.811],
  nevisrange: [56.8436, -5.0034],
  speanbridge: [56.8899, -4.9216],
  dalwhinnie: [56.9349, -4.241],
  pitlochry: [56.704, -3.7339],
  queensview: [56.7179, -3.8344],
  edinburgh: [55.9533, -3.1883],
  edcastle: [55.9486, -3.1999],
  royalmile: [55.9502, -3.1875],
  arthur: [55.9441, -3.1618],
  stirling: [56.1238, -3.9461],
  kelpies: [56.0192, -3.7549],
  ghent: [51.0543, 3.7174],
  melrose: [55.5986, -2.718],
  jedburgh: [55.4775, -2.5547],
  standrews: [56.3398, -2.7967],
  anstruther: [56.2226, -2.7015],
  fairypools: [57.2496, -6.2581],
  quiraing: [57.6276, -6.2742],
  neist: [57.4234, -6.788],
  dunvegan: [57.4486, -6.59],
  plockton: [57.338, -5.646],
  steall: [56.7713, -4.9685],
  rannoch: [56.627, -4.769],
  luss: [56.101, -4.638],
  kilchurn: [56.4036, -5.0291],
  culloden: [57.4776, -4.096],
  dochart: [56.4655, -4.3195],
  rosslyn: [55.8555, -3.16],
} as const;

const at = (k: keyof typeof P) => P[k];
const stop = (k: keyof typeof P, name: Text, kind: StopKind, time?: string, note?: Text, extra: Partial<Stop> = {}) =>
  s(name, at(k)[0], at(k)[1], kind, time, note, extra);

const base1 = t('Base 1 · Fort William', 'Basis 1 · Fort William');
const base2 = t('Base 2 · near Edinburgh', 'Basis 2 · nahe Edinburgh');

const days: (Day & { sleep?: Text })[] = [
  {
    id: 'd01', chapterId: 'c1',
    title: t('Stuttgart to the ferry', 'Stuttgart zur Fähre'),
    sleep: t('Ferry cabin', 'Fährkabine'),
    tip: t('About 645 km. Plan a break every two hours. Check-in in IJmuiden closes at 16:45, tie-downs are provided on board.',
      'Etwa 645 km. Alle zwei Stunden Pause einplanen. Check-in in IJmuiden schließt um 16:45, Spanngurte gibt es an Bord.'),
    stops: [
      stop('stuttgart', 'Stuttgart', 'start', '06:30', t('Meet with full tanks', 'Treffpunkt mit vollem Tank')),
      stop('ijmuiden', t('IJmuiden ferry terminal', 'Fährterminal IJmuiden'), 'ferry', '15:30', t('DFDS overnight ferry sails 17:30', 'DFDS-Nachtfähre legt um 17:30 ab')),
    ],
  },
  {
    id: 'd02', chapterId: 'c1',
    title: t('Into Scotland', 'Ab nach Schottland'),
    sleep: t('Fort William', 'Fort William'),
    tip: t('About an hour of England, then Scotland all the way. Keep left!', 'Ungefähr eine Stunde England, dann nur noch Schottland. Links fahren!'),
    stops: [
      stop('nshields', t('North Shields ferry terminal', 'Fährterminal North Shields'), 'ferry', '09:15', t('Off the boat', 'Runter vom Schiff')),
      stop('carterbar', 'Carter Bar', 'stop', '11:00', t('Border stone photo: welcome to Scotland', 'Foto am Grenzstein: Willkommen in Schottland')),
      stop('queensferry', 'South Queensferry', 'food', '12:45', t('Lunch with a view of the Forth Bridge', 'Mittagessen mit Blick auf die Forth Bridge')),
      stop('crianlarich', 'Crianlarich', 'fuel', '15:00', t('Fuel and coffee', 'Tanken und Kaffee')),
      stop('glencoe', 'Glencoe', 'sight', '16:15', t('Viewpoint stop on the A82', 'Aussichtspunkt an der A82'), { questId: 'glencoe' }),
      stop('fortwilliam', base1, 'base', '17:30', t('Unpack, find the pub', 'Auspacken, Pub suchen')),
    ],
  },
  {
    id: 'd03', chapterId: 'c2',
    title: t('Glenfinnan & the Isle of Skye', 'Glenfinnan & die Isle of Skye'),
    sleep: t('Fort William', 'Fort William'),
    tip: t('Fuel on Skye: Broadford and Portree. Single-track roads: use the passing places and wave.',
      'Tanken auf Skye: Broadford und Portree. Single-Track-Roads: Ausweichbuchten nutzen und winken.'),
    stops: [
      stop('fortwilliam', base1, 'base', '08:30', t('Fuel up, stations get rare out west', 'Volltanken, im Westen gibt es wenige Tankstellen')),
      stop('glenfinnan', t('Glenfinnan Viaduct', 'Glenfinnan-Viadukt'), 'sight', '09:15', t('Steam train crosses around 10:45, walk up to the viewpoint early', 'Dampfzug kommt ca. 10:45, früh zum Aussichtspunkt laufen'), { questId: 'glenfinnan' }),
      stop('mallaig', t('Mallaig ferry', 'Fähre Mallaig'), 'ferry', '11:30', t('CalMac to Armadale, 30 min, booking essential', 'CalMac nach Armadale, 30 Min., Buchung nötig'), { ferryToNext: true }),
      stop('armadale', 'Armadale', 'stop', '12:05', t('Welcome to Skye', 'Willkommen auf Skye')),
      stop('portree', 'Portree', 'food', '13:15', t('Lunch in the harbour town', 'Mittagessen im Hafenstädtchen'), { questId: 'skye' }),
      stop('storr', 'Old Man of Storr', 'sight', '14:30', t('Rock pinnacles, steep hike', 'Felsnadeln, steiler Aufstieg'), { questId: 'storr' }),
      stop('kyleakin', t('Skye Bridge', 'Skye Bridge'), 'stop', '16:00', t('Back to the mainland', 'Zurück aufs Festland')),
      stop('eileandonan', 'Eilean Donan Castle', 'sight', '16:20', t('£13, tickets on site', '£13, Tickets vor Ort'), { questId: 'eilean' }),
      stop('fortwilliam', base1, 'base', '18:30'),
    ],
  },
  {
    id: 'd04', chapterId: 'c2',
    title: t('Loch Ness loop', 'Loch-Ness-Runde'),
    sleep: t('Fort William', 'Fort William'),
    tip: t('Back along the south shore: narrow, quiet and much nicer to ride than the A82.',
      'Zurück am Südufer: schmal, ruhig und viel schöner zu fahren als die A82.'),
    stops: [
      stop('fortwilliam', base1, 'base', '09:00', t('Relaxed start', 'Entspannter Start')),
      stop('commando', t('Commando Memorial', 'Commando Memorial'), 'sight', '09:20', t('Big view of Ben Nevis', 'Großer Blick auf den Ben Nevis'), { questId: 'commando' }),
      stop('fortaugustus', 'Fort Augustus', 'stop', '10:15', t('Canal locks', 'Kanalschleusen')),
      stop('urquhart', 'Urquhart Castle', 'sight', '11:15', t('Book online, £14', 'Online buchen, £14'), { questId: 'urquhart' }),
      stop('inverness', 'Inverness', 'food', '12:45', t('Lunch', 'Mittagessen')),
      stop('dores', t('Loch Ness at Dores beach', 'Loch Ness am Strand von Dores'), 'sight', '14:15', t('Best Nessie lookout', 'Bester Nessie-Ausguck'), { questId: 'lochness' }),
      stop('foyers', 'Foyers', 'stop', '15:00', t('Falls of Foyers', 'Wasserfälle von Foyers')),
      stop('fortwilliam', base1, 'base', '17:00'),
    ],
  },
  {
    id: 'd05', chapterId: 'c2',
    title: t('Free day: pick a side quest', 'Freier Tag: Sidequest wählen'),
    sleep: t('Fort William', 'Fort William'),
    tip: t('The crew can split up today: see the free-day poll. Route shown: the Bealach na Bà option.',
      'Heute kann sich die Crew aufteilen: siehe Umfrage zum freien Tag. Gezeigte Route: die Bealach-na-Bà-Option.'),
    stops: [
      stop('fortwilliam', base1, 'base', '09:00'),
      stop('tornapress', t('Bealach na Bà (start of the pass)', 'Bealach na Bà (Beginn des Passes)'), 'sight', '11:30', t('Hairpins, up to 20% gradient', 'Haarnadelkurven, bis 20 % Steigung'), { questId: 'bealach' }),
      stop('applecross', 'Applecross', 'food', '12:15', t('Lunch at the inn by the sea', 'Mittagessen im Gasthaus am Meer')),
    ],
  },
  {
    id: 'd06', chapterId: 'c3',
    title: t('Across the Highlands', 'Quer durch die Highlands'),
    sleep: t('Near Edinburgh', 'Nahe Edinburgh'),
    tip: t('The Fringe festival runs 6–30 Aug 2027: stay outside the city, it is much cheaper.',
      'Das Fringe-Festival läuft vom 6.–30.8.2027: außerhalb der Stadt übernachten, das ist viel günstiger.'),
    stops: [
      stop('fortwilliam', base1, 'base', '09:30'),
      stop('speanbridge', 'Spean Bridge', 'stop', '09:50'),
      stop('dalwhinnie', 'Dalwhinnie', 'fuel', '11:15', t('Coffee, fuel and the distillery', 'Kaffee, Tanken und die Destillerie')),
      stop('queensview', "Queen's View", 'sight', '12:30', t('View over Loch Tummel', 'Blick über Loch Tummel'), { questId: 'queensview' }),
      stop('pitlochry', 'Pitlochry', 'food', '13:00', t('Lunch', 'Mittagessen')),
      stop('edinburgh', base2, 'base', '16:00', t('Set the real address once booked', 'Echte Adresse eintragen, sobald gebucht')),
    ],
  },
  {
    id: 'd07', chapterId: 'c3', noRiding: true,
    title: t('Edinburgh on foot', 'Edinburgh zu Fuß'),
    sleep: t('Near Edinburgh', 'Nahe Edinburgh'),
    tip: t('No riding today. Train or bus into town.', 'Heute wird nicht gefahren. Mit Zug oder Bus in die Stadt.'),
    stops: [
      stop('edcastle', 'Edinburgh Castle', 'sight', '10:30', t('£23.50 online', '£23,50 online'), { questId: 'edcastle' }),
      stop('royalmile', 'Royal Mile', 'stop', '13:00', t('Fringe shows on every corner', 'Fringe-Shows an jeder Ecke')),
      stop('arthur', "Arthur's Seat", 'sight', '19:00', t('Sunset hike', 'Wanderung zum Sonnenuntergang'), { questId: 'arthur' }),
    ],
  },
  {
    id: 'd08', chapterId: 'c3',
    title: t('Stirling & the Kelpies', 'Stirling & die Kelpies'),
    sleep: t('Near Edinburgh', 'Nahe Edinburgh'),
    tip: t('Short riding day. Both stops are side quests: vote for them or enjoy a lie-in.',
      'Kurzer Fahrtag. Beide Stopps sind Sidequests: dafür abstimmen oder ausschlafen.'),
    stops: [
      stop('edinburgh', base2, 'base', '09:30'),
      stop('stirling', 'Stirling Castle', 'sight', '10:30', t('£18.50 online', '£18,50 online'), { questId: 'stirling' }),
      stop('kelpies', 'The Kelpies', 'sight', '13:30', t('30 m steel horse heads', '30 m hohe Pferdeköpfe aus Stahl'), { questId: 'kelpies' }),
      stop('edinburgh', base2, 'base', '15:30'),
    ],
  },
  {
    id: 'd09a', chapterId: 'c4', variant: 'A',
    title: t('Back to the ferry', 'Zurück zur Fähre'),
    sleep: t('Ferry cabin', 'Fährkabine'),
    tip: t('Check-in at North Shields closes at 16:15.', 'Check-in in North Shields schließt um 16:15.'),
    stops: [
      stop('edinburgh', base2, 'base', '11:00'),
      stop('carterbar', 'Carter Bar', 'stop', '12:30', t('Goodbye photo at the border', 'Abschiedsfoto an der Grenze')),
      stop('nshields', t('North Shields ferry terminal', 'Fährterminal North Shields'), 'ferry', '14:30', t('Ferry sails 17:00', 'Fähre legt um 17:00 ab')),
    ],
  },
  {
    id: 'd10a', chapterId: 'c4', variant: 'A',
    title: t('Stopover in Belgium', 'Zwischenstopp in Belgien'),
    sleep: 'Ghent',
    tip: t('Anyone who wants to be home a day earlier rides straight on.', 'Wer einen Tag früher heim will, fährt direkt weiter.'),
    stops: [
      stop('ijmuiden', t('IJmuiden ferry terminal', 'Fährterminal IJmuiden'), 'ferry', '09:45'),
      stop('ghent', t('Ghent', 'Gent'), 'base', '13:30', t('Old town, waffles, beer', 'Altstadt, Waffeln, Bier')),
    ],
  },
  {
    id: 'd11a', chapterId: 'c4', variant: 'A',
    title: t('Home', 'Heimweg'),
    sleep: t('Your own bed', 'Das eigene Bett'),
    tip: t('Then wash the bike and start planning the next one.', 'Dann das Motorrad waschen und die nächste Tour planen.'),
    stops: [
      stop('ghent', t('Ghent', 'Gent'), 'start', '09:00'),
      stop('stuttgart', 'Stuttgart', 'base', '17:00'),
    ],
  },
  {
    id: 'd09b', chapterId: 'c3', variant: 'B',
    title: t('Free day: Scottish Borders', 'Freier Tag: Scottish Borders'),
    sleep: t('Near Edinburgh', 'Nahe Edinburgh'),
    tip: t('Quiet roads, abbeys and rolling hills.', 'Ruhige Straßen, Abteien und sanfte Hügel.'),
    stops: [
      stop('edinburgh', base2, 'base', '10:00'),
      stop('melrose', 'Melrose Abbey', 'sight', '11:15'),
      stop('jedburgh', 'Jedburgh', 'food', '13:00', t('Lunch', 'Mittagessen')),
      stop('edinburgh', base2, 'base', '16:00'),
    ],
  },
  {
    id: 'd10b', chapterId: 'c3', variant: 'B',
    title: t('Free day: St Andrews & the Fife coast', 'Freier Tag: St Andrews & die Küste von Fife'),
    sleep: t('Near Edinburgh', 'Nahe Edinburgh'),
    tip: t('Fish and chips in Anstruther are famous for a reason.', 'Die Fish and Chips in Anstruther sind zu Recht berühmt.'),
    stops: [
      stop('edinburgh', base2, 'base', '10:00'),
      stop('standrews', 'St Andrews', 'sight', '11:15'),
      stop('anstruther', 'Anstruther', 'food', '13:00', t('Fish and chips', 'Fish and Chips')),
      stop('edinburgh', base2, 'base', '16:00'),
    ],
  },
  {
    id: 'd11b', chapterId: 'c4', variant: 'B',
    title: t('Back to the ferry', 'Zurück zur Fähre'),
    sleep: t('Ferry cabin', 'Fährkabine'),
    tip: t('Check-in at North Shields closes at 16:15.', 'Check-in in North Shields schließt um 16:15.'),
    stops: [
      stop('edinburgh', base2, 'base', '11:00'),
      stop('carterbar', 'Carter Bar', 'stop', '12:30', t('Goodbye photo at the border', 'Abschiedsfoto an der Grenze')),
      stop('nshields', t('North Shields ferry terminal', 'Fährterminal North Shields'), 'ferry', '14:30', t('Ferry sails 17:00', 'Fähre legt um 17:00 ab')),
    ],
  },
  {
    id: 'd12b', chapterId: 'c4', variant: 'B',
    title: t('Split up: home or Belgium', 'Aufteilen: heim oder Belgien'),
    sleep: t('Your own bed (or Ghent)', 'Das eigene Bett (oder Gent)'),
    tip: t('Route shown: straight home. The Belgium group adds a night in Ghent.', 'Gezeigte Route: direkt heim. Die Belgien-Gruppe hängt eine Nacht in Gent an.'),
    stops: [
      stop('ijmuiden', t('IJmuiden ferry terminal', 'Fährterminal IJmuiden'), 'ferry', '09:45'),
      stop('stuttgart', 'Stuttgart', 'base', '17:30'),
    ],
  },
];

function ideas(): Quest[] {
  const idea = (id: keyof typeof P, name: Text, dayId: string, desc: Text, cost?: Text): Quest => ({
    id, kind: 'side', name, lat: at(id)[0], lon: at(id)[1], dayId, votes: [], desc, ...(cost ? { cost } : {}),
  });
  return [
    idea('fairypools', 'Fairy Pools', 'd03', t('Clear blue pools under the Cuillin hills, 40 min walk.', 'Klare blaue Becken unter den Cuillin-Bergen, 40 Min. zu Fuß.'), t('parking £6', 'Parken £6')),
    idea('quiraing', 'Quiraing', 'd03', t('Wild landslip landscape in the north of Skye, great road.', 'Wilde Erdrutsch-Landschaft im Norden von Skye, tolle Straße.'), t('free', 'gratis')),
    idea('neist', 'Neist Point', 'd03', t('Lighthouse at the western tip of Skye, sunset spot.', 'Leuchtturm an der Westspitze von Skye, Sonnenuntergangsort.'), t('free', 'gratis')),
    idea('dunvegan', 'Dunvegan Castle', 'd03', t('Seat of the MacLeod clan, gardens by the sea loch.', 'Sitz des MacLeod-Clans, Gärten am Meeresarm.'), '£16'),
    idea('plockton', 'Plockton', 'd03', t('Palm trees and a harbour: the prettiest village of the west coast.', 'Palmen und ein Hafen: das hübscheste Dorf der Westküste.'), t('free', 'gratis')),
    idea('steall', 'Steall Falls', 'd05', t('Glen Nevis to a 120 m waterfall, wire bridge for the brave.', 'Glen Nevis zu einem 120-m-Wasserfall, Seilbrücke für Mutige.'), t('free', 'gratis')),
    idea('rannoch', 'Rannoch Moor', 'd02', t('Huge empty moor on the A82, stop at Loch Ba.', 'Riesiges leeres Moor an der A82, Halt am Loch Ba.'), t('free', 'gratis')),
    idea('luss', t('Loch Lomond at Luss', 'Loch Lomond bei Luss'), 'd02', t('Village with a pier on the loch, the scenic way north.', 'Dorf mit Steg am See, der schöne Weg nach Norden.'), t('free', 'gratis')),
    idea('kilchurn', 'Kilchurn Castle', 'd02', t('Castle ruin on Loch Awe, classic photo.', 'Burgruine am Loch Awe, klassisches Fotomotiv.'), t('free', 'gratis')),
    idea('culloden', t('Culloden Battlefield', 'Schlachtfeld von Culloden'), 'd04', t('Site of the last Jacobite battle in 1746.', 'Ort der letzten Jakobiten-Schlacht 1746.'), '£14'),
    idea('dochart', t('Falls of Dochart', 'Wasserfälle von Dochart'), 'd06', t('Rapids right in the village of Killin, coffee stop.', 'Stromschnellen mitten im Dorf Killin, Kaffeepause.'), t('free', 'gratis')),
    idea('rosslyn', 'Rosslyn Chapel', 'd08', t('Richly carved chapel south of Edinburgh.', 'Reich verzierte Kapelle südlich von Edinburgh.'), '£10'),
  ];
}

const COLORS = ['#0065BD', '#2F7D4F', '#B22234', '#7B4FA0', '#B85C0E', '#0E7C7C', '#AD1457', '#5D4037'];

export const RIDER_COLORS = [...COLORS, '#33691E', '#283593', '#6A1B9A', '#00695C'];

export function createSeed(): Trip {
  return structuredClone(seedTrip);
}

/** The original days in format 5 (with their example times and sleep texts), for converting older plans. */
export const seedDaysV5 = days;

/** Adds the Wikipedia article (for photos) and a tag to the original places. */
function withWiki(quests: Quest[]): Quest[] {
  return quests.map((q) => {
    const w = SEED_WIKI[q.id];
    return w ? { ...q, wiki: w[0], ...(w[1] ? { tag: w[1] } : {}) } : q;
  });
}

const seedV5: TripV5 = {
  version: 5,
  title: 'Highland Run 2027',
  startDate: '2027-08-14',
  gbpToEur: 1.17,
  riders: COLORS.map((color, i) => ({ id: 'r' + (i + 1), name: 'Rider ' + (i + 1), color })),
  chapters: [
    { id: 'c1', name: t('The Crossing', 'Die Überfahrt'), color: '#0065BD', base: t('Stuttgart → Scotland', 'Stuttgart → Schottland') },
    { id: 'c2', name: t('The Highlands', 'Die Highlands'), color: '#2F7D4F', base: t('Base: Fort William', 'Basis: Fort William'), stay: true },
    { id: 'c3', name: t('Edinburgh', 'Edinburgh'), color: '#7B4FA0', base: t('Base: near Edinburgh', 'Basis: nahe Edinburgh'), stay: true },
    { id: 'c4', name: t('Homeward', 'Heimwärts'), color: '#14213D', base: t('Scotland → Stuttgart', 'Schottland → Stuttgart') },
  ],
  days,
  quests: withWiki([
    { id: 'skye', kind: 'main', name: 'Isle of Skye', lat: at('portree')[0], lon: at('portree')[1], dayId: 'd03', votes: [],
      desc: t('Ferry from Mallaig, Portree, back over the Skye Bridge.', 'Fähre ab Mallaig, Portree, zurück über die Skye Bridge.') },
    { id: 'glenfinnan', kind: 'main', name: t('Glenfinnan Viaduct', 'Glenfinnan-Viadukt'), lat: at('glenfinnan')[0], lon: at('glenfinnan')[1], dayId: 'd03', votes: [],
      desc: t('Watch the steam train cross the viaduct, around 10:45.', 'Den Dampfzug über das Viadukt fahren sehen, ca. 10:45.'), cost: t('Free, parking £5', 'Gratis, Parken £5') },
    { id: 'lochness', kind: 'main', name: 'Loch Ness', lat: at('dores')[0], lon: at('dores')[1], dayId: 'd04', votes: [],
      desc: t('Up to Inverness, back on the quiet south shore. Nessie not guaranteed.', 'Hoch nach Inverness, zurück am ruhigen Südufer. Nessie ohne Gewähr.') },
    { id: 'glencoe', kind: 'side', name: 'Glencoe', lat: at('glencoe')[0], lon: at('glencoe')[1], dayId: 'd02', votes: [],
      desc: t('The A82 through the valley.', 'Die A82 durchs Tal.'), detour: t('on the way', 'auf dem Weg'), cost: t('free', 'gratis') },
    { id: 'eilean', kind: 'side', name: 'Eilean Donan Castle', lat: at('eileandonan')[0], lon: at('eileandonan')[1], dayId: 'd03', votes: [],
      desc: t('The castle on its own little island.', 'Die Burg auf ihrer kleinen Insel.'), detour: t('on the way', 'auf dem Weg'), cost: '£13' },
    { id: 'storr', kind: 'side', name: 'Old Man of Storr', lat: at('storr')[0], lon: at('storr')[1], dayId: 'd03', votes: [],
      desc: t('Rock pinnacles above Portree, steep hike in bike boots.', 'Felsnadeln über Portree, steiler Aufstieg in Motorradstiefeln.'), detour: t('+25 km · 1.5 h', '+25 km · 1,5 h'), cost: t('parking', 'Parken') },
    { id: 'commando', kind: 'side', name: 'Commando Memorial', lat: at('commando')[0], lon: at('commando')[1], dayId: 'd04', votes: [],
      desc: t('Quick stop with a big view of Ben Nevis.', 'Kurzer Stopp mit großem Blick auf den Ben Nevis.'), detour: t('on the way', 'auf dem Weg'), cost: t('free', 'gratis') },
    { id: 'urquhart', kind: 'side', name: 'Urquhart Castle', lat: at('urquhart')[0], lon: at('urquhart')[1], dayId: 'd04', votes: [],
      desc: t('Ruins right on Loch Ness. Book online, nothing at the gate when sold out.', 'Ruine direkt am Loch Ness. Online buchen, an der Kasse gibt es nichts mehr, wenn ausverkauft.'), detour: t('on the way', 'auf dem Weg'), cost: '£14' },
    { id: 'bealach', kind: 'side', name: 'Bealach na Bà', lat: at('tornapress')[0], lon: at('tornapress')[1], dayId: 'd05', votes: [],
      desc: t('The Applecross pass: hairpins and up to 20% gradient.', 'Der Applecross-Pass: Haarnadelkurven und bis 20 % Steigung.'), detour: t('≈ 170 km each way', '≈ 170 km pro Richtung'), cost: t('free', 'gratis') },
    { id: 'jacobite', kind: 'side', name: t('Jacobite steam train', 'Jacobite-Dampfzug'), lat: at('fortwilliam')[0], lon: at('fortwilliam')[1], dayId: 'd05', votes: [],
      desc: t('Fort William to Mallaig and back by steam train. Bikes rest.', 'Mit dem Dampfzug von Fort William nach Mallaig und zurück. Motorräder haben Pause.'), detour: t('none', 'keiner'), cost: t('from £76', 'ab £76'), link: 'https://westcoastrailways.co.uk/jacobite/timetables' },
    { id: 'gondola', kind: 'side', name: t('Nevis Range gondola', 'Nevis-Range-Gondel'), lat: at('nevisrange')[0], lon: at('nevisrange')[1], dayId: 'd05', votes: [],
      desc: t('Up the mountain without the hike. Good rainy-day plan.', 'Auf den Berg ohne Wanderung. Guter Plan bei Regen.'), detour: '+10 km', cost: t('≈ £27.50', '≈ £27,50') },
    { id: 'queensview', kind: 'side', name: "Queen's View", lat: at('queensview')[0], lon: at('queensview')[1], dayId: 'd06', votes: [],
      desc: t('View over Loch Tummel, just before Pitlochry.', 'Blick über Loch Tummel, kurz vor Pitlochry.'), detour: '+8 km', cost: t('free', 'gratis') },
    { id: 'edcastle', kind: 'side', name: 'Edinburgh Castle', lat: at('edcastle')[0], lon: at('edcastle')[1], dayId: 'd07', votes: [],
      desc: t('On the rock above the city. August means festival crowds.', 'Auf dem Felsen über der Stadt. Im August mit Festival-Trubel.'), detour: t('bikes rest', 'Motorräder ruhen'), cost: t('£23.50', '£23,50') },
    { id: 'arthur', kind: 'side', name: "Arthur's Seat", lat: at('arthur')[0], lon: at('arthur')[1], dayId: 'd07', votes: [],
      desc: t('Sunset hike up the old volcano in the middle of the city.', 'Sonnenuntergangs-Wanderung auf den alten Vulkan mitten in der Stadt.'), detour: t('bikes rest', 'Motorräder ruhen'), cost: t('free', 'gratis') },
    { id: 'stirling', kind: 'side', name: 'Stirling Castle', lat: at('stirling')[0], lon: at('stirling')[1], dayId: 'd08', votes: [],
      desc: t('Where Scottish kings were crowned.', 'Hier wurden schottische Könige gekrönt.'), detour: t('day trip', 'Tagesausflug'), cost: t('£18.50', '£18,50') },
    { id: 'kelpies', kind: 'side', name: 'The Kelpies', lat: at('kelpies')[0], lon: at('kelpies')[1], dayId: 'd08', votes: [],
      desc: t('Two 30 m steel horse heads near Falkirk.', 'Zwei 30 m hohe Pferdeköpfe aus Stahl bei Falkirk.'), detour: t('day trip', 'Tagesausflug'), cost: t('free', 'gratis') },
    // Ideas: not on any day yet. Add them from the map, the day panel or the Places page.
    ...ideas(),
  ]).concat(moreIdeas()),
  polls: [
    {
      id: 'return', kind: 'variant',
      question: t('Which way home?', 'Welcher Heimweg?'),
      note: t('Decides which ferry we book. Majority wins.', 'Entscheidet, welche Fähre wir buchen. Mehrheit gewinnt.'),
      options: [
        { id: 'A', label: t('A · Home via Belgium', 'A · Heim über Belgien'), sub: t('Everyone rides home together, one night in Ghent', 'Alle fahren zusammen heim, eine Nacht in Gent'), votes: [] },
        { id: 'B', label: t('B · Two more days, then split up', 'B · Zwei Tage mehr, dann aufteilen'), sub: t('Two more days around Edinburgh; home directly or via Belgium', 'Zwei Tage mehr um Edinburgh; direkt heim oder über Belgien'), votes: [] },
      ],
    },
    {
      id: 'sleep', kind: 'normal',
      question: t('Where do we sleep?', 'Wo schlafen wir?'),
      note: t('Decides what we book at both bases. August is high season, so book early whatever wins. Scotland\'s wild camping rights do not cover vehicles: with bikes, camping means campsites.', 'Entscheidet, was wir an beiden Basen buchen. August ist Hochsaison, also früh buchen, egal was gewinnt. Das schottische Recht auf Wildcampen gilt nicht für Fahrzeuge: Mit Motorrädern heißt Zelten Campingplatz.'),
      options: [
        { id: 'house', label: t('Holiday house for the crew', 'Ferienhaus für die Crew'), sub: t('Everyone together, own kitchen, often the cheapest per head', 'Alle zusammen, eigene Küche, pro Kopf oft am günstigsten'), votes: [] },
        { id: 'bnb', label: t('B&Bs and guest houses', 'B&Bs und Pensionen'), sub: t('Scottish breakfast included; small rooms, maybe spread over several houses', 'Schottisches Frühstück inklusive; kleine Zimmer, evtl. auf mehrere Häuser verteilt'), votes: [] },
        { id: 'hostel', label: t('Hostels and bunkhouses', 'Hostels und Bunkhouses'), sub: t('Cheap, used to bikers and hikers, shared rooms', 'Günstig, Biker und Wanderer gewohnt, Mehrbettzimmer'), votes: [] },
        { id: 'camping', label: t('Campsites with tents', 'Campingplätze mit Zelt'), sub: t('Cheapest and most adventurous, rain and midges included. The packing list gets a camping section.', 'Am günstigsten und abenteuerlichsten, Regen und Mücken inklusive. Die Packliste bekommt einen Camping-Teil.'), votes: [] },
        { id: 'mix', label: t('Mix: tents in the Highlands, a roof near Edinburgh', 'Mix: Zelt in den Highlands, ein Dach bei Edinburgh'), sub: t('Camp where it is most beautiful, sleep well before the ride home', 'Zelten, wo es am schönsten ist, gut schlafen vor der Heimfahrt'), votes: [] },
      ],
    },
    {
      id: 'freeday', kind: 'normal', dayId: 'd05',
      question: t('What are you doing on the free day?', 'Was machst du am freien Tag?'),
      note: t('No majority needed: groups ride together, the plan shows who goes where.', 'Keine Mehrheit nötig: Gruppen fahren zusammen, der Plan zeigt, wer wohin fährt.'),
      options: [
        { id: 'bealach', label: 'Bealach na Bà', sub: t('Famous pass, ≈ 340 km round trip', 'Berühmter Pass, ≈ 340 km hin und zurück'), votes: [] },
        { id: 'jacobite', label: t('Jacobite steam train', 'Jacobite-Dampfzug'), sub: t('From £76, bikes rest', 'Ab £76, Motorräder ruhen'), votes: [] },
        { id: 'gondola', label: t('Nevis Range gondola', 'Nevis-Range-Gondel'), sub: t('Rainy-day plan', 'Plan bei Regen'), votes: [] },
        { id: 'rest', label: t('Rest, laundry, pub', 'Ausruhen, Wäsche, Pub'), sub: t('Zero km', 'Null km'), votes: [] },
      ],
    },
  ],
  bookings: [
    { id: 'b1', type: 'ferry', status: 'open', currency: 'GBP', price: 1600, estimate: true,
      title: t('Ferry out · IJmuiden → North Shields', 'Fähre hin · IJmuiden → North Shields'),
      detail: t('DFDS · riders, bikes, cabins', 'DFDS · Fahrer, Motorräder, Kabinen'), dayIds: ['d01'], when: t('sails 17:30', 'Abfahrt 17:30'),
      note: t('Early-bird discount −15% if booked by 1 Feb 2027 (groups up to 9)', 'Frühbucher −15 % bei Buchung bis 1.2.2027 (Gruppen bis 9)'),
      link: 'https://www.dfds.com/en/passenger-ferries/ferry-crossings/ferries-to-uk/amsterdam-newcastle' },
    { id: 'b2', type: 'ferry', status: 'open', currency: 'GBP', price: 85, estimate: true,
      title: t('Island ferry · Mallaig → Armadale', 'Inselfähre · Mallaig → Armadale'),
      detail: t('CalMac · all bikes, 30 min', 'CalMac · alle Motorräder, 30 Min.'), dayIds: ['d03'], when: t('late morning', 'später Vormittag'),
      note: t('Booking essential, motorcycles too', 'Buchung nötig, auch für Motorräder'), link: 'https://www.calmac.co.uk/route-information/mallaig-armadale/' },
    { id: 'b3', type: 'bed', status: 'open', currency: 'GBP', price: 2000, estimate: true,
      title: t('Base 1 · Fort William', 'Basis 1 · Fort William'), detail: t('Holiday house or rooms for the crew', 'Ferienhaus oder Zimmer für die Crew'),
      dayIds: ['d02'] },
    { id: 'b4', type: 'ticket', status: 'optional', currency: 'GBP', price: 112, estimate: true,
      title: 'Urquhart Castle', detail: t('Timed tickets, only if it becomes a quest', 'Zeitfenster-Tickets, nur wenn es eine Quest wird'),
      dayIds: ['d04'], note: t('£14 online, no sales at the gate when sold out', '£14 online, kein Verkauf vor Ort wenn ausverkauft') },
    { id: 'b5', type: 'bed', status: 'open', currency: 'GBP', price: 1800, estimate: true,
      title: t('Base 2 · near Edinburgh', 'Basis 2 · nahe Edinburgh'), detail: t('Outside the city: festival month', 'Außerhalb der Stadt: Festivalmonat'),
      dayIds: ['d06'], note: t('Waits for the return vote', 'Wartet auf die Rückfahrt-Abstimmung') },
    { id: 'b6', type: 'ferry', status: 'open', currency: 'GBP', price: 1600, estimate: true,
      title: t('Ferry home · North Shields → IJmuiden', 'Fähre zurück · North Shields → IJmuiden'),
      detail: t('DFDS · riders, bikes, cabins', 'DFDS · Fahrer, Motorräder, Kabinen'), dayIds: ['d09a', 'd11b'], when: t('sails 17:00', 'Abfahrt 17:00'),
      note: t('Waits for the return vote', 'Wartet auf die Rückfahrt-Abstimmung') },
    { id: 'b7', type: 'bed', status: 'optional', currency: 'EUR', price: 600, estimate: true,
      title: t('Stopover · Ghent', 'Zwischenstopp · Gent'), detail: t('Only with return option A', 'Nur bei Rückfahrt-Option A'), dayIds: ['d10a'] },
  ],
  expenses: [],
  packing: seedPacking(),
  challenges: seedChallenges(),
  crossings: [
    { id: 'x1', from: [P.ijmuiden[1], P.ijmuiden[0]], to: [P.nshields[1], P.nshields[0]], label: t('DFDS ferry · overnight', 'DFDS-Fähre · über Nacht') },
  ],
  updatedAt: '2026-12-29T12:00:00.000Z',
};

/** The starting plan, in the current format: the sleep texts become stays, the example times work themselves out. */
export const seedTrip: Trip = toV6(seedV5, days);
