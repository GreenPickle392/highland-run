import type { Challenge, ChallengeKind, PackCat, PackItem, Quest, QuestTag, Text } from '../types';

/**
 * Built-in content beyond the route: more place ideas (some of them just for fun), challenges and the packing list.
 * Coordinates come from Wikipedia where the article has them. Plain objects only, so Node scripts can import this file.
 */

const t = (en: string, de: string): Text => ({ en, de });

/* ---------- more place ideas ---------- */

const idea = (id: string, name: Text, lat: number, lon: number, dayId: string, tag: QuestTag, wiki: string | undefined, desc: Text, extra: Partial<Quest> = {}): Quest => ({
  id,
  kind: 'side',
  name,
  lat,
  lon,
  dayId,
  tag,
  votes: [],
  desc,
  ...(wiki ? { wiki } : {}),
  ...extra,
});

export const MORE_IDEA_IDS = [
  'stalker', 'doune', 'clachaig', 'kiltrock', 'etive', 'restbethankful', 'neptune', 'falkirkwheel', 'cameraobscura', 'marykings',
  'talisker', 'ardnamurchan', 'clava', 'greenwelly', 'wallace', 'inveraray', 'inverlochy', 'folkmuseum', 'drovers',
];

export function moreIdeas(): Quest[] {
  return [
    idea('stalker', 'Castle Stalker', 56.5711, -5.3861, 'd05', 'fun', 'en:Castle Stalker',
      t('A tower on its own islet. In Monty Python and the Holy Grail it is "Castle Aaargh".', 'Ein Turm auf einer eigenen kleinen Insel. In „Die Ritter der Kokosnuss“ ist es die „Burg Aaargh“.'),
      { detour: t('≈ 40 km from Fort William', '≈ 40 km ab Fort William'), cost: t('free to look at', 'Anschauen gratis') }),
    idea('doune', 'Doune Castle', 56.1852, -4.0503, 'd08', 'fun', 'en:Doune Castle',
      t('Camelot in Monty Python, Castle Leoch in Outlander. Bring two coconut halves.', 'Camelot bei Monty Python, Castle Leoch in Outlander. Zwei Kokosnusshälften mitbringen.'),
      { detour: t('+20 km from Stirling', '+20 km ab Stirling') }),
    idea('clachaig', 'Clachaig Inn', 56.6668, -5.0554, 'd02', 'food', 'en:Clachaig Inn',
      t('Climbers’ pub in Glen Coe. Its old sign said "No hawkers or Campbells", 300 years after the massacre.', 'Kletterer-Pub im Glen Coe. Das alte Schild sagte „Keine Hausierer und keine Campbells“, 300 Jahre nach dem Massaker.'),
      { detour: t('on the way', 'auf dem Weg'), cost: t('a pint', 'ein Pint') }),
    idea('kiltrock', 'Kilt Rock', 57.6107, -6.1724, 'd03', 'nature', 'en:Kilt Rock',
      t('A sea cliff striped like a kilt, with a waterfall dropping straight into the sea.', 'Eine Klippe mit Streifen wie ein Kilt, dazu ein Wasserfall direkt ins Meer.'),
      { detour: t('+30 km north of Portree', '+30 km nördlich von Portree'), cost: t('free', 'gratis') }),
    idea('etive', 'Glen Etive', 56.6011, -5.0058, 'd02', 'ride', 'en:Glen Etive',
      t('A single-track dead end off Glen Coe: the road from the James Bond film Skyfall.', 'Eine Single-Track-Sackgasse am Glen Coe: die Straße aus dem James-Bond-Film Skyfall.'),
      { detour: t('≈ 19 km each way', '≈ 19 km pro Richtung'), cost: t('free', 'gratis') }),
    idea('restbethankful', 'Rest and Be Thankful', 56.2294, -4.8521, 'd02', 'ride', 'en:Rest and Be Thankful',
      t('Classic pass road above Loch Long. A stone at the top says what to do.', 'Klassische Passstraße über Loch Long. Ein Stein oben sagt, was zu tun ist.'),
      { detour: t('other way north via Inveraray', 'andere Strecke nach Norden über Inveraray'), cost: t('free', 'gratis') }),
    idea('neptune', t("Neptune's Staircase", 'Neptuns Treppe'), 56.846, -5.094, 'd05', 'culture', "en:Neptune's Staircase",
      t('Eight canal locks in a row, with Ben Nevis behind. Five minutes from the base.', 'Acht Kanalschleusen hintereinander, dahinter der Ben Nevis. Fünf Minuten von der Basis.'),
      { detour: t('+5 km', '+5 km'), cost: t('free', 'gratis') }),
    idea('falkirkwheel', 'Falkirk Wheel', 56.0003, -3.8417, 'd08', 'fun', 'en:Falkirk Wheel',
      t('The only rotating boat lift in the world: it lifts boats 24 m in one turn.', 'Das einzige drehende Schiffshebewerk der Welt: hebt Boote mit einer Drehung 24 m an.'),
      { detour: t('next to the Kelpies', 'neben den Kelpies') }),
    idea('cameraobscura', t('Camera Obscura, Edinburgh', 'Camera Obscura, Edinburgh'), 55.9488, -3.1957, 'd07', 'fun', 'en:Camera Obscura, Edinburgh',
      t('Five floors of optical illusions next to the castle. A good plan for rain.', 'Fünf Etagen optische Täuschungen neben der Burg. Guter Plan bei Regen.'),
      { detour: t('bikes rest', 'Motorräder ruhen') }),
    idea('marykings', "Mary King's Close", 55.95, -3.1906, 'd07', 'culture', "en:Mary King's Close",
      t('Hidden 17th-century streets under the Royal Mile. Guided tours, book ahead in August.', 'Versteckte Gassen aus dem 17. Jahrhundert unter der Royal Mile. Führungen, im August vorher buchen.'),
      { detour: t('bikes rest', 'Motorräder ruhen') }),
    idea('talisker', t('Talisker distillery', 'Talisker-Destillerie'), 57.3028, -6.3561, 'd03', 'food', 'en:Talisker distillery',
      t('The oldest distillery on Skye. Distilleries usually give riders their tasting drams in small bottles for later.', 'Die älteste Destillerie auf Skye. Fahrer bekommen ihre Probier-Drams meist in kleinen Fläschchen für später.'),
      { detour: t('+40 km on Skye', '+40 km auf Skye') }),
    idea('ardnamurchan', 'Ardnamurchan Point', 56.726, -6.224, 'd05', 'ride', 'en:Ardnamurchan Point',
      t('The westernmost point of the British mainland, at the end of a long single-track road.', 'Der westlichste Punkt des britischen Festlands, am Ende einer langen Single-Track-Road.'),
      { detour: t('≈ 100 km each way, Corran ferry', '≈ 100 km pro Richtung, Corran-Fähre') }),
    idea('clava', 'Clava Cairns', 57.4734, -4.0736, 'd04', 'culture', 'en:Clava cairn',
      t('4,000-year-old burial cairns and standing stones next to Culloden. Outlander fans know them.', '4.000 Jahre alte Steingräber und Steinkreise neben Culloden. Outlander-Fans kennen sie.'),
      { detour: t('+20 km from Inverness', '+20 km ab Inverness'), cost: t('free', 'gratis') }),
    idea('greenwelly', t('Green Welly Stop, Tyndrum', 'Green Welly Stop, Tyndrum'), 56.436, -4.712, 'd02', 'food', 'en:Tyndrum',
      t('The classic biker stop on the A82: fuel, coffee and bikes from all over Europe.', 'Der klassische Biker-Stopp an der A82: Sprit, Kaffee und Motorräder aus ganz Europa.'),
      { detour: t('on the way', 'auf dem Weg'), cost: t('coffee', 'Kaffee') }),
    idea('wallace', 'Wallace Monument', 56.1386, -3.9187, 'd08', 'culture', 'en:National Wallace Monument',
      t('246 steps up the tower to the sword of Braveheart William Wallace.', '246 Stufen den Turm hinauf zum Schwert von Braveheart William Wallace.'),
      { detour: t('next to Stirling', 'neben Stirling') }),
    idea('inveraray', 'Inveraray Jail', 56.2318, -5.0742, 'd02', 'fun', 'en:Inveraray Jail',
      t('A Victorian prison where actors play the prisoners and the guards. Try a cell for size.', 'Ein viktorianisches Gefängnis, in dem Schauspieler Häftlinge und Wärter spielen. Einmal Probe sitzen.'),
      { detour: t('other way north via Inveraray', 'andere Strecke nach Norden über Inveraray') }),
    idea('inverlochy', t('Old Inverlochy Castle', 'Alte Burg Inverlochy'), 56.8326, -5.0796, 'd05', 'culture', 'en:Inverlochy Castle',
      t('13th-century castle ruin in Fort William, free and ten minutes from the base.', 'Burgruine aus dem 13. Jahrhundert in Fort William, gratis und zehn Minuten von der Basis.'),
      { detour: t('+3 km', '+3 km'), cost: t('free', 'gratis') }),
    idea('folkmuseum', t('Highland Folk Museum', 'Highland Folk Museum'), 57.0663, -4.127, 'd06', 'culture', 'en:Highland Folk Museum',
      t('Open-air museum with old Highland houses and a 1700s township. Entry by donation.', 'Freilichtmuseum mit alten Highland-Häusern und einem Dorf aus dem 18. Jahrhundert. Eintritt gegen Spende.'),
      { detour: t('+15 km via Newtonmore', '+15 km über Newtonmore'), cost: t('donation', 'Spende') }),
    idea('drovers', t('Drovers Inn, Inverarnan', 'Drovers Inn, Inverarnan'), 56.329, -4.72, 'd02', 'fun', undefined,
      t('Pub from 1705 with a stuffed bear in the hall, smoky rooms and, they say, ghosts.', 'Gasthaus von 1705 mit ausgestopftem Bären im Flur, rauchigen Stuben und angeblich Gespenstern.'),
      { detour: t('on the way', 'auf dem Weg'), cost: t('lunch', 'Mittagessen') }),
  ];
}

/** Wikipedia articles (and tags) for the places that came with the original plan. */
export const SEED_WIKI: Record<string, [string, QuestTag?]> = {
  skye: ['en:Isle of Skye', 'nature'],
  glenfinnan: ['en:Glenfinnan Viaduct', 'culture'],
  lochness: ['en:Loch Ness', 'nature'],
  glencoe: ['en:Glen Coe', 'ride'],
  eilean: ['en:Eilean Donan', 'culture'],
  storr: ['en:Old Man of Storr', 'nature'],
  commando: ['en:Commando Memorial', 'culture'],
  urquhart: ['en:Urquhart Castle', 'culture'],
  bealach: ['en:Bealach na Bà', 'ride'],
  jacobite: ['en:The Jacobite (steam train)', 'fun'],
  gondola: ['en:Nevis Range', 'nature'],
  queensview: ['en:Loch Tummel', 'nature'],
  edcastle: ['en:Edinburgh Castle', 'culture'],
  arthur: ["en:Arthur's Seat", 'nature'],
  stirling: ['en:Stirling Castle', 'culture'],
  kelpies: ['en:The Kelpies', 'fun'],
  fairypools: ['en:Fairy Pools', 'nature'],
  quiraing: ['en:Quiraing', 'ride'],
  neist: ['en:Neist Point', 'nature'],
  dunvegan: ['en:Dunvegan Castle', 'culture'],
  plockton: ['en:Plockton', 'culture'],
  steall: ['en:Steall Waterfall', 'nature'],
  rannoch: ['en:Rannoch Moor', 'ride'],
  luss: ['en:Luss', 'nature'],
  kilchurn: ['en:Kilchurn Castle', 'culture'],
  culloden: ['en:Culloden Battlefield', 'culture'],
  dochart: ['en:Falls of Dochart', 'nature'],
  rosslyn: ['en:Rosslyn Chapel', 'culture'],
};

/* ---------- challenges ---------- */

let cn = 0;
const ch = (kind: ChallengeKind, points: number, name: Text, desc: Text, at?: [number, number], where?: Text): Challenge => ({
  id: 'ch' + (++cn).toString(36),
  kind,
  points,
  name,
  desc,
  ...(at ? { lat: at[0], lon: at[1] } : {}),
  ...(where ? { where } : {}),
  in: [],
  done: [],
});

export function seedChallenges(): Challenge[] {
  cn = 0;
  return [
    // sporty
    ch('sport', 50, t('Summit of Ben Nevis', 'Gipfel des Ben Nevis'),
      t('1,345 m, the highest mountain in the UK. 7–9 hours up and down from Glen Nevis. Hiking boots, not bike boots.', '1.345 m, der höchste Berg Großbritanniens. 7–9 Stunden hoch und runter ab Glen Nevis. Wanderschuhe, keine Motorradstiefel.'),
      [56.7968, -5.0035], t('Free day at Fort William', 'Freier Tag in Fort William')),
    ch('sport', 15, t("Arthur's Seat at sunrise", "Arthur's Seat zum Sonnenaufgang"),
      t('The old volcano in the middle of Edinburgh, 251 m, about 45 minutes up. Sunrise in mid-August is around 5:45.', 'Der alte Vulkan mitten in Edinburgh, 251 m, etwa 45 Minuten hoch. Sonnenaufgang Mitte August gegen 5:45.'),
      [55.9442, -3.1619]),
    ch('sport', 20, t('Cold dip in the Fairy Pools', 'Kaltes Bad in den Fairy Pools'),
      t('The water is around 10 °C, even in August. Only fully under counts.', 'Das Wasser hat etwa 10 °C, auch im August. Zählt nur ganz untergetaucht.'),
      [57.2496, -6.2581]),
    ch('sport', 25, t('Swim in Loch Ness', 'Im Loch Ness schwimmen'),
      t('The loch is about 230 m deep and cold all year. Ten strokes count; a Nessie sighting from the water counts double.', 'Der See ist etwa 230 m tief und das ganze Jahr kalt. Zehn Züge zählen; eine Nessie-Sichtung aus dem Wasser zählt doppelt.'),
      [57.3819, -4.3318], t('Dores beach', 'Strand von Dores')),
    ch('sport', 15, t('Old Man of Storr in bike boots', 'Old Man of Storr in Motorradstiefeln'),
      t('About 4 km there and back and 300 m up, steep and gravelly. Bike boots only.', 'Etwa 4 km hin und zurück und 300 m hoch, steil und geröllig. Nur in Motorradstiefeln.'),
      [57.4977, -6.158]),
    ch('sport', 15, t('Cross the Steall wire bridge', 'Über die Seilbrücke bei Steall'),
      t('Three steel wires over the river below Steall Falls. Dry feet are optional.', 'Drei Stahlseile über den Fluss unter den Steall Falls. Trockene Füße sind optional.'),
      [56.7713, -4.9685]),
    ch('sport', 10, t('246 steps without a break', '246 Stufen ohne Pause'),
      t('Up the spiral stairs of the Wallace Monument in one go.', 'Die Wendeltreppe des Wallace Monument in einem Zug hinauf.'),
      [56.1386, -3.9187]),
    ch('sport', 10, t('20 push-ups at the border stone', '20 Liegestütze am Grenzstein'),
      t('At Carter Bar, the moment we reach Scotland. In full riding gear.', 'Am Carter Bar, sobald wir Schottland erreichen. In voller Motorradkluft.'),
      [55.3544, -2.4803]),
    ch('sport', 30, t('Sea kayak with seals', 'Seekajak mit Robben'),
      t('Half-day guided trips for beginners around Plockton or Skye. Seals are very likely.', 'Halbtägige geführte Touren für Anfänger bei Plockton oder auf Skye. Robben sind sehr wahrscheinlich.'),
      [57.338, -5.646]),
    ch('sport', 15, t('5 km morning run by the loch', '5 km Morgenlauf am Loch'),
      t('Before breakfast at the Fort William base. Midges run faster.', 'Vor dem Frühstück an der Basis in Fort William. Die Mücken sind schneller.'),
      [56.8198, -5.1047]),
    ch('sport', 20, t('Join in at a Highland games', 'Bei Highland Games mitmachen'),
      t('Many villages hold games in August. Hill race, tug of war or the stone put: just ask to join.', 'Viele Dörfer feiern im August Highland Games. Berglauf, Tauziehen oder Steinstoßen: einfach fragen, ob man mitmachen darf.')),
    // fun
    ch('fun', 10, t('Spot Nessie', 'Nessie entdecken'),
      t('Photo proof needed. Blurry is fine, that is tradition.', 'Fotobeweis nötig. Unscharf ist okay, das hat Tradition.'),
      [57.3819, -4.3318]),
    ch('fun', 10, t('Selfie with a Highland cow', 'Selfie mit einem Hochlandrind'),
      t('Long hair, longer horns. Keep a fence between you.', 'Lange Haare, noch längere Hörner. Immer einen Zaun dazwischen lassen.')),
    ch('fun', 5, t('Say "Slàinte mhath" in a pub', '„Slàinte mhath“ im Pub sagen'),
      t('Gaelic for "cheers", said roughly "slahn-juh vah". It counts when the bar staff understand you.', 'Gälisch für „Prost“, gesprochen etwa „slaan-dsche wah“. Zählt, wenn man dich an der Bar versteht.')),
    ch('fun', 10, t('Three Gaelic place names', 'Drei gälische Ortsnamen'),
      t('Pronounce Eilean Donan, Ballachulish and Kyleakin. A local is the judge.', 'Eilean Donan, Ballachulish und Kyleakin aussprechen. Ein Einheimischer ist der Schiedsrichter.')),
    ch('fun', 25, t('Wear a kilt for an evening', 'Einen Abend im Kilt'),
      t('Kilts can be hired in Edinburgh and Fort William. The crew photo is compulsory.', 'Kilts kann man in Edinburgh und Fort William leihen. Das Crew-Foto ist Pflicht.')),
    ch('fun', 10, t('Seven seconds at Sligachan', 'Sieben Sekunden in Sligachan'),
      t('Legend says: hold your face in the river under the old bridge for seven seconds and you stay beautiful forever.', 'Die Legende sagt: Wer das Gesicht unter der alten Brücke sieben Sekunden in den Fluss hält, bleibt für immer schön.'),
      [57.2912, -6.1718]),
    ch('fun', 10, t('The single-track wave', 'Der Single-Track-Gruß'),
      t('Wave to 50 drivers who wait for us in passing places. Count out loud over the intercom.', '50 Autofahrern winken, die in Ausweichbuchten auf uns warten. Laut übers Intercom mitzählen.')),
    ch('fun', 5, t('Count the sheep', 'Schafe zählen'),
      t('Everyone guesses in the morning how many sheep we pass on Skye. The closest guess wins.', 'Morgens schätzt jeder, an wie vielen Schafen wir auf Skye vorbeifahren. Die beste Schätzung gewinnt.')),
    ch('fun', 10, t('Crew in a red phone box', 'Crew in der roten Telefonzelle'),
      t('How many riders fit in? Helmets on.', 'Wie viele Fahrer passen hinein? Mit Helm.')),
    ch('fun', 5, t('Jump photo at the border', 'Sprungfoto an der Grenze'),
      t('All riders in the air at the same time at the Scotland sign.', 'Alle Fahrer gleichzeitig in der Luft am Schottland-Schild.'),
      [55.3544, -2.4803]),
    ch('fun', 5, t('Photo with a piper', 'Foto mit einem Dudelsackspieler'),
      t('On the Royal Mile you will find one almost every day in August.', 'Auf der Royal Mile findet man im August fast jeden Tag einen.'),
      [55.9502, -3.1875]),
    ch('fun', 5, t('Midge champion', 'Mückenkönig'),
      t('Most midge bites at the end of a day. The prize: the others pay the first round.', 'Die meisten Mückenstiche am Ende des Tages. Der Preis: Die anderen zahlen die erste Runde.')),
    ch('fun', 20, t('Dance at a ceilidh', 'Beim Ceilidh tanzen'),
      t('A traditional dance night: a caller explains every step. Bike boots allowed.', 'Ein traditioneller Tanzabend: Ein Ansager erklärt jeden Schritt. Motorradstiefel erlaubt.')),
    ch('fun', 10, t('Coconut knight at Doune Castle', 'Kokosnuss-Ritter in Doune Castle'),
      t('Trot into the castle like the knights in Monty Python, with two coconut halves for the hooves.', 'Wie die Ritter bei Monty Python in die Burg traben, mit zwei Kokosnusshälften als Hufgeklapper.'),
      [56.1852, -4.0503]),
    // food and drink
    ch('food', 10, t('Eat haggis', 'Haggis essen'),
      t('With mashed turnip and potato. The vegetarian haggis counts too.', 'Mit Steckrüben- und Kartoffelpüree. Vegetarischer Haggis zählt auch.')),
    ch('food', 15, t('Deep-fried Mars bar', 'Frittierter Mars-Riegel'),
      t('From a chip shop. One bite counts, the whole bar earns respect.', 'Aus einem Fish-and-Chips-Laden. Ein Bissen zählt, der ganze Riegel bringt Respekt.')),
    ch('food', 5, t('Irn-Bru at a fuel stop', 'Irn-Bru an der Tankstelle'),
      t("Scotland's bright orange soft drink. Describe the taste in one word.", 'Schottlands knallorange Limonade. Den Geschmack in einem Wort beschreiben.')),
    ch('food', 10, t('Full Scottish breakfast', 'Volles schottisches Frühstück'),
      t('With black pudding and potato scone, before a long riding day.', 'Mit Blutwurst und Kartoffel-Scone, vor einem langen Fahrtag.')),
    ch('food', 10, t('Whisky tasting on a rest day', 'Whisky-Probe am Ruhetag'),
      t('Only on a day without riding: the Edinburgh day or an evening at the base.', 'Nur an einem Tag ohne Fahren: der Edinburgh-Tag oder ein Abend an der Basis.')),
    ch('food', 5, t('Fish and chips by the harbour', 'Fish and Chips am Hafen'),
      t('Mallaig, Portree or Anstruther. Eaten outside, seagulls watching.', 'Mallaig, Portree oder Anstruther. Draußen gegessen, die Möwen schauen zu.')),
    ch('food', 5, t('Bring tablet home', 'Tablet mit nach Hause bringen'),
      t('A very sweet Scottish fudge. A box for everyone who stayed at home.', 'Ein sehr süßes schottisches Karamell-Konfekt. Eine Schachtel für alle, die daheim geblieben sind.')),
    // riding
    ch('ride', 20, t('Bealach na Bà without a foot down', 'Bealach na Bà ohne Fuß am Boden'),
      t('Up to 20 % and tight hairpins: no foot on the ground from bottom to top.', 'Bis 20 % und enge Kehren: von unten bis oben kein Fuß auf dem Boden.'),
      [57.416, -5.627]),
    ch('ride', 15, t('A whole day of rain, still smiling', 'Ein ganzer Regentag, trotzdem gute Laune'),
      t('Everyone who smiles on the evening photo scores.', 'Wer auf dem Abendfoto lächelt, punktet.')),
    ch('ride', 10, t('Four seasons in one day', 'Vier Jahreszeiten an einem Tag'),
      t('Sun, rain, wind and fog on the same ride, with a photo of each.', 'Sonne, Regen, Wind und Nebel auf derselben Fahrt, von jedem ein Foto.')),
    ch('ride', 15, t('Three ferries, one trip', 'Drei Fähren, eine Tour'),
      t('The DFDS ship, the Skye ferry and one more, for example the Corran ferry. Bike on board every time.', 'Das DFDS-Schiff, die Skye-Fähre und noch eine, zum Beispiel die Corran-Fähre. Jedes Mal mit Motorrad.')),
    ch('ride', 25, t('To the westernmost point', 'Zum westlichsten Punkt'),
      t('Ride to Ardnamurchan Point, the westernmost point of the British mainland.', 'Bis zum Ardnamurchan Point fahren, dem westlichsten Punkt des britischen Festlands.'),
      [56.726, -6.224]),
    ch('ride', 10, t('Always on the left', 'Immer schön links'),
      t('A whole day on the left side of the road, every roundabout included. The crew judges.', 'Einen ganzen Tag auf der linken Seite, jeder Kreisverkehr inklusive. Die Crew urteilt.')),

    // more hikes (added in version 4: keep them at the end, the ids count up)
    ch('sport', 35, t('Two Munros in Glen Coe', 'Zwei Munros im Glen Coe'),
      t('Buachaille Etive Beag: two summits over 900 m in about five hours, right above the A82. A Munro is a Scottish mountain over 3,000 feet.', 'Buachaille Etive Beag: zwei Gipfel über 900 m in etwa fünf Stunden, direkt über der A82. Ein Munro ist ein schottischer Berg über 3.000 Fuß.'),
      [56.646, -4.93]),
    ch('sport', 15, t('The Quiraing loop', 'Die Quiraing-Runde'),
      t('About 7 km and 2–3 hours through the strangest landscape on Skye. Start at the car park on the pass.', 'Etwa 7 km und 2–3 Stunden durch die seltsamste Landschaft von Skye. Start am Parkplatz auf dem Pass.'),
      [57.6275, -6.2905]),
    ch('sport', 30, t('Up The Cobbler', 'Auf den Cobbler'),
      t('884 m above Arrochar, about 5–6 hours. The rock on top (the "needle") is only for those who climb.', '884 m über Arrochar, etwa 5–6 Stunden. Der Felsen ganz oben (die „Nadel“) nur für Kletterer.'),
      [56.206, -4.81]),
    ch('sport', 10, t("Ben A'an at sunset", "Ben A'an zum Sonnenuntergang"),
      t("Small hill, big view over Loch Katrine: 454 m, about 2 hours up and down. Bring a head torch for the way back.", "Kleiner Berg, große Aussicht über Loch Katrine: 454 m, etwa 2 Stunden hoch und runter. Stirnlampe für den Rückweg mitnehmen."),
      [56.2373, -4.4057]),
    ch('sport', 20, t('The crew hike', 'Die Crew-Wanderung'),
      t('Everyone on the same summit on the same day. Points for each rider, plus a group photo.', 'Alle auf demselben Gipfel am selben Tag. Punkte für jeden, dazu ein Gruppenfoto.')),
  ];
}

/* ---------- packing list ---------- */

let pn = 0;
const it = (cat: PackCat, name: Text, note?: Text, group = false): PackItem => ({
  id: 'pk' + (++pn).toString(36),
  cat,
  name,
  ...(note ? { note } : {}),
  ...(group ? { group: true } : {}),
  done: [],
});

/** Packing notes that changed after version 4 (old text → new text), updated in saved plans unless someone edited them. */
const ETA_NOTE = t('Apply in the official "UK ETA" app or on GOV.UK, a few weeks before. £20 per person, valid 2 years.', 'In der offiziellen App „UK ETA“ oder auf GOV.UK ein paar Wochen vorher beantragen. 20 £ pro Person, 2 Jahre gültig.');
const INSURANCE_NOTE = t('Ask your insurer for the green card: the easiest proof of cover after an accident.', 'Die Grüne Karte bei der Versicherung anfordern: der einfachste Nachweis nach einem Unfall.');
export const V4_NOTE_UPDATES: { id: string; old: Text; now: Text }[] = [
  { id: 'pk2', old: t('Apply in the "UK ETA" app a few weeks before. Small fee (£16 in 2025).', 'In der App „UK ETA“ ein paar Wochen vorher beantragen. Kleine Gebühr (2025: £16).'), now: ETA_NOTE },
  { id: 'pk5', old: t('A green card is not required any more, but it helps.', 'Die Grüne Karte ist nicht mehr Pflicht, hilft aber.'), now: INSURANCE_NOTE },
];

export const PACK_CATS: PackCat[] = ['docs', 'bike', 'gear', 'weather', 'tech', 'ferry', 'health', 'group', 'camping'];

export function seedPacking(): PackItem[] {
  pn = 0;
  return [
    it('docs', t('Passport', 'Reisepass'), t('The UK does not accept EU ID cards (since 2021).', 'Großbritannien akzeptiert keine EU-Personalausweise (seit 2021).')),
    it('docs', t('UK ETA travel permit', 'UK ETA (Einreisegenehmigung)'), ETA_NOTE),
    it('docs', t('Driving licence', 'Führerschein')),
    it('docs', t('Vehicle registration certificate', 'Fahrzeugschein (Zulassungsbescheinigung Teil I)')),
    it('docs', t('Insurance papers', 'Versicherungsnachweis'), INSURANCE_NOTE),
    it('docs', t('Breakdown cover card', 'Schutzbrief-Karte'), t('e.g. ADAC Plus, valid in the UK', 'z. B. ADAC Plus, gilt in Großbritannien')),
    it('docs', t('Health insurance card (EHIC) + travel insurance', 'Krankenversichertenkarte (EHIC) + Auslandskrankenversicherung')),
    it('docs', t('Ferry tickets', 'Fährtickets'), t('On the phone is fine', 'Auf dem Handy reicht')),
    it('docs', t('Credit card and some pounds in cash', 'Kreditkarte und etwas Bargeld in Pfund'), t('Cash for parking machines and honesty boxes', 'Bargeld für Parkautomaten und Kassen des Vertrauens')),

    it('bike', t('Bike serviced, tyres with enough tread', 'Motorrad gewartet, Reifen mit genug Profil'), t('About 3,500 km in total', 'Insgesamt etwa 3.500 km')),
    it('bike', t('Chain lube and a cloth', 'Kettenspray und ein Lappen')),
    it('bike', t('On-board tool kit', 'Bordwerkzeug')),
    it('bike', t('Spare bulbs and fuses', 'Ersatzbirnen und Sicherungen')),
    it('bike', t('Cable ties and duct tape', 'Kabelbinder und Panzertape')),
    it('bike', t('Disc lock', 'Bremsscheibenschloss')),
    it('bike', t('Headlight checked for left-hand traffic', 'Scheinwerfer für Linksverkehr geprüft'), t('Some bikes need a beam deflector sticker', 'Manche Motorräder brauchen einen Abblendaufkleber')),
    it('bike', t('Old towel for the ferry straps', 'Altes Handtuch für die Fährgurte'), t('Protects the seat when the crew ties the bike down', 'Schützt die Sitzbank, wenn das Motorrad festgezurrt wird')),
    it('bike', t('Luggage with dry bags inside', 'Gepäck mit Packsäcken innen')),

    it('gear', t('Helmet with a clear visor or pinlock', 'Helm mit klarem Visier oder Pinlock')),
    it('gear', t('Earplugs', 'Ohrstöpsel')),
    it('gear', t('Rain suit', 'Regenkombi'), t('Not if, but when', 'Nicht ob, sondern wann')),
    it('gear', t('Two pairs of gloves, one waterproof', 'Zwei Paar Handschuhe, eins wasserdicht')),
    it('gear', t('Waterproof boots and dry socks', 'Wasserdichte Stiefel und trockene Socken')),
    it('gear', t('Warm layer for 10–18 °C', 'Warme Schicht für 10–18 °C')),
    it('gear', t('Neck tube', 'Halstuch / Schlauchschal')),
    it('gear', t('Walking shoes for the hikes', 'Wanderschuhe für die Wanderungen')),

    it('weather', t('Midge repellent', 'Mückenschutz'), t('Locals swear by Smidge', 'Einheimische schwören auf Smidge')),
    it('weather', t('Midge head net', 'Mückennetz für den Kopf'), t('Looks silly, works', 'Sieht albern aus, wirkt')),
    it('weather', t('Sunscreen and sunglasses', 'Sonnencreme und Sonnenbrille'), t('Yes, really', 'Ja, wirklich')),
    it('weather', t('Quick-dry towel', 'Schnelltrocknendes Handtuch')),

    it('tech', t('UK plug adapter (type G)', 'UK-Steckdosenadapter (Typ G)'), t('Three square pins', 'Drei eckige Stifte')),
    it('tech', t('Phone charger and USB cable for the bike', 'Handy-Ladegerät und USB-Kabel fürs Motorrad')),
    it('tech', t('Power bank', 'Powerbank')),
    it('tech', t('Offline maps or GPX on the sat-nav', 'Offline-Karten oder GPX aufs Navi'), t('Each day can be downloaded as GPX on the Route page', 'Jeder Tag lässt sich auf der Routenseite als GPX herunterladen')),
    it('tech', t('Intercom charged and paired', 'Intercom geladen und gekoppelt')),

    it('ferry', t('Small overnight bag', 'Kleine Tasche für die Nacht'), t('The car deck is closed during the crossing', 'Das Fahrzeugdeck ist während der Überfahrt geschlossen')),
    it('ferry', t('Clothes for the evening on board', 'Kleidung für den Abend an Bord')),
    it('ferry', t('Seasickness tablets', 'Tabletten gegen Seekrankheit')),
    it('ferry', t('Eye mask', 'Schlafmaske')),

    it('health', t('Personal first aid kit', 'Eigenes Verbandszeug')),
    it('health', t('Personal medication', 'Eigene Medikamente')),
    it('health', t('Blister plasters', 'Blasenpflaster'), t('For the hikes in bike boots', 'Für die Wanderungen in Motorradstiefeln')),
    it('health', t('Painkillers', 'Schmerztabletten')),

    it('group', t('Tyre repair kit and mini compressor', 'Reifenflickset und Mini-Kompressor'), undefined, true),
    it('group', t('Bigger tool set', 'Größerer Werkzeugsatz'), undefined, true),
    it('group', t('Group first aid kit', 'Erste-Hilfe-Set für die Gruppe'), undefined, true),
    it('group', t('Jump starter', 'Starthilfe-Powerbank'), undefined, true),
    it('group', t('Cards and dice for the ferry', 'Karten und Würfel für die Fähre'), undefined, true),
    it('group', t('Saltire flag for the photos', 'Schottland-Flagge für die Fotos'), undefined, true),
    it('group', t('A quaich for the last-night toast', 'Ein Quaich für den Abschiedstoast'), t('Two-handled Scottish friendship cup', 'Schottischer Freundschaftsbecher mit zwei Griffen'), true),
    it('group', t('Portable speaker', 'Tragbarer Lautsprecher'), t('No bagpipes. Please.', 'Keine Dudelsäcke. Bitte.'), true),
    // added in version 4: keep them at the end, the ids count up
    ...moreItems(),
  ];
}

/** How many items and challenges the seed had in version 3; later ones are added to older saves. */
export const V3_PACK_COUNT = 51;
export const V3_CHALLENGE_COUNT = 38;

/** Items added in version 4 (hiking and camping). Camping items only count once the crew votes for camping. */
function moreItems(): PackItem[] {
  return [
    it('gear', t('Hiking boots and a small day pack', 'Wanderschuhe und ein kleiner Tagesrucksack'), t('For the summits: bike boots are no fun on Ben Nevis', 'Für die Gipfel: Motorradstiefel machen am Ben Nevis keinen Spaß')),
    it('camping', t('Tent, or a place in a friend\'s tent', 'Zelt, oder ein Platz im Zelt eines Freundes'), t('Small pack size for the bike', 'Kleines Packmaß fürs Motorrad')),
    it('camping', t('Sleeping bag, comfortable at 5 °C', 'Schlafsack, komfortabel bis 5 °C'), t('Highland nights get cold, even in August', 'Highland-Nächte werden kalt, auch im August')),
    it('camping', t('Sleeping mat', 'Isomatte')),
    it('camping', t('Head torch', 'Stirnlampe')),
    it('camping', t('Dry bags for the luggage', 'Packsäcke gegen Nässe')),
    it('camping', t('Stove, pots and a lighter', 'Kocher, Töpfe und Feuerzeug'), undefined, true),
    it('camping', t('Gas for the stove: buy it in Scotland', 'Gas für den Kocher: in Schottland kaufen'), t('Ferries have strict rules for gas cartridges', 'Fähren haben strenge Regeln für Gaskartuschen'), true),
    it('camping', t('Tarp against the rain', 'Tarp gegen den Regen'), t('An evening under a tarp beats an evening in the tent', 'Ein Abend unter dem Tarp ist besser als ein Abend im Zelt'), true),
    it('camping', t('Mallet and spare pegs', 'Hammer und Ersatzheringe'), undefined, true),
  ];
}
