import type { Text } from '../types';

/** "Good to know" facts for the Start page and the packing list. Useful ones help planning; fun ones are for the ferry bar. */
export interface Fact {
  kind: 'useful' | 'fun';
  text: Text;
}

const u = (en: string, de: string): Fact => ({ kind: 'useful', text: { en, de } });
const f = (en: string, de: string): Fact => ({ kind: 'fun', text: { en, de } });

export const FACTS: Fact[] = [
  u('The UK needs a passport: EU ID cards are not enough since October 2021.', 'Für Großbritannien braucht man einen Reisepass: Der Personalausweis reicht seit Oktober 2021 nicht mehr.'),
  u('EU citizens need a UK ETA, an online travel permit. Apply in the "UK ETA" app a few weeks before the trip.', 'EU-Bürger brauchen eine UK ETA, eine Online-Einreisegenehmigung. Ein paar Wochen vor der Reise in der App „UK ETA“ beantragen.'),
  u('The UK is one hour behind Germany. Set your watch on the ferry.', 'Großbritannien ist eine Stunde hinter Deutschland. Die Uhr schon auf der Fähre umstellen.'),
  u('Speed limits are in miles per hour: 30 mph is 48 km/h, 60 mph is 97 km/h, 70 mph is 113 km/h.', 'Tempolimits sind in Meilen pro Stunde: 30 mph sind 48 km/h, 60 mph sind 97 km/h, 70 mph sind 113 km/h.'),
  u('Fuel stations on the west coast can be far apart, and some close early or on Sundays. Fill up when you see one.', 'Tankstellen an der Westküste liegen teils weit auseinander, manche schließen früh oder sonntags. Tanken, wenn eine kommt.'),
  u('On single-track roads, pull into a passing place on your left, or wait opposite one on your right. Never park in them.', 'Auf Single-Track-Roads in eine Ausweichbucht links fahren oder gegenüber einer Bucht rechts warten. Nie darin parken.'),
  u('Roundabouts go clockwise: give way to traffic coming from the right.', 'Kreisverkehre gehen im Uhrzeigersinn: Verkehr von rechts hat Vorfahrt.'),
  u('Scottish banks print their own pound notes. They are fine all over Scotland; spend them before going home.', 'Schottische Banken drucken eigene Pfundnoten. In ganz Schottland kein Problem; vor der Heimfahrt ausgeben.'),
  u('UK sockets need a type G adapter with three square pins.', 'Britische Steckdosen brauchen einen Adapter Typ G mit drei eckigen Stiften.'),
  u('Midges love calm, damp evenings on the west coast in July and August. Wind and sun keep them away.', 'Mücken (Midges) lieben windstille, feuchte Abende an der Westküste im Juli und August. Wind und Sonne halten sie fern.'),
  u('In mid-August the sun sets around 21:00 in Fort William: long evenings for an extra ride.', 'Mitte August geht die Sonne in Fort William gegen 21:00 unter: lange Abende für eine Extrarunde.'),
  u('On the DFDS ferry the car deck is closed during the night: pack a small bag for the cabin.', 'Auf der DFDS-Fähre ist das Fahrzeugdeck nachts geschlossen: eine kleine Tasche für die Kabine packen.'),
  u('The DFDS ferry from IJmuiden sails every evening, so the dates can move by a day without trouble.', 'Die DFDS-Fähre ab IJmuiden fährt jeden Abend, die Termine lassen sich also problemlos um einen Tag verschieben.'),
  u('The European health insurance card (EHIC) covers necessary treatment in the UK. Travel health insurance is still a good idea.', 'Die Europäische Krankenversicherungskarte (EHIC) gilt in Großbritannien für notwendige Behandlungen. Eine Auslandskrankenversicherung ist trotzdem sinnvoll.'),
  f("Scotland's national animal is the unicorn.", 'Schottlands Nationaltier ist das Einhorn.'),
  f('Loch Ness holds more fresh water than all the lakes of England and Wales together.', 'Im Loch Ness ist mehr Süßwasser als in allen Seen Englands und Wales zusammen.'),
  f('Ben Nevis (1,345 m) is the highest mountain in the UK, and its summit is in cloud on most days of the year.', 'Der Ben Nevis (1.345 m) ist der höchste Berg Großbritanniens, und sein Gipfel steckt an den meisten Tagen in den Wolken.'),
  f('Scotland has around 790 islands, and fewer than 100 of them are inhabited.', 'Schottland hat rund 790 Inseln, auf weniger als 100 davon wohnt jemand.'),
  f('The Glenfinnan Viaduct has 21 arches. The Hogwarts Express crosses it in the Harry Potter films.', 'Das Glenfinnan-Viadukt hat 21 Bögen. In den Harry-Potter-Filmen fährt der Hogwarts-Express darüber.'),
  f('The Forth Bridge (1890) is a UNESCO World Heritage Site. "Painting the Forth Bridge" means a job that never ends.', 'Die Forth Bridge (1890) ist UNESCO-Welterbe. „Die Forth Bridge streichen“ heißt auf Englisch: eine Arbeit, die nie endet.'),
  f('The Edinburgh Fringe is the biggest arts festival in the world, and it is on while we are there.', 'Das Edinburgh Fringe ist das größte Kulturfestival der Welt, und es läuft, während wir dort sind.'),
  f('Edinburgh Castle stands on an extinct volcano. Arthur’s Seat is another one.', 'Edinburgh Castle steht auf einem erloschenen Vulkan. Arthur’s Seat ist noch einer.'),
  f('The Kelpies are 30 m tall, the largest horse sculptures in the world.', 'Die Kelpies sind 30 m hoch, die größten Pferdeskulpturen der Welt.'),
  f('Locals like to say Scotland has only one lake, the Lake of Menteith. Everything else is a loch.', 'Einheimische sagen gern, Schottland habe nur einen „Lake“, den Lake of Menteith. Alles andere ist ein Loch.'),
  f('"Loch" is said with a throaty ch, just like the German "Bach". Germans have a head start here.', '„Loch“ spricht man mit kehligem ch wie in „Bach“. Da sind wir Deutschen klar im Vorteil.'),
  f('Visitors are sometimes told the wild haggis has shorter legs on one side, to run around hills. Only the dish is real.', 'Touristen erzählt man gern, der wilde Haggis habe auf einer Seite kürzere Beine, um Hügel zu umrunden. Echt ist nur das Gericht.'),
  f('Eilean Donan was a ruin for about 200 years and was rebuilt between 1912 and 1932.', 'Eilean Donan war rund 200 Jahre eine Ruine und wurde zwischen 1912 und 1932 wieder aufgebaut.'),
  f('Monty Python and the Holy Grail was filmed at Doune Castle and Castle Stalker. Both are on our idea list.', '„Die Ritter der Kokosnuss“ wurde in Doune Castle und Castle Stalker gedreht. Beide stehen auf unserer Ideenliste.'),
  f('Golf comes from Scotland: St Andrews is called the home of golf.', 'Golf kommt aus Schottland: St Andrews gilt als Heimat des Golfsports.'),
  f('Irn-Bru is so loved that it is often called Scotland’s other national drink.', 'Irn-Bru ist so beliebt, dass man es oft Schottlands anderes Nationalgetränk nennt.'),
];
