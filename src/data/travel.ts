import type { IconName } from '../components/Icons';

/**
 * Travel info for riders with a German passport going to Scotland (UK) on their own motorcycle.
 * Checked in December 2026 against the Auswärtiges Amt, GOV.UK, ADAC, the Scottish councils and the German customs.
 * Rules change: the box asks everyone to check the official pages before the trip.
 */
type Pair = readonly [en: string, de: string];

export interface TravelItem {
  icon: IconName;
  title: Pair;
  text: Pair;
  link?: { label: Pair; url: string };
}

export interface TravelGroup {
  id: string;
  icon: IconName;
  title: Pair;
  items: TravelItem[];
}

export const TRAVEL_CHECKED: Pair = ['December 2026', 'Dezember 2026'];

/** The three things without which the ferry does not take you, or the bike stays at home. */
export const TRAVEL_MUSTS: TravelItem[] = [
  {
    icon: 'lock',
    title: ['Passport', 'Reisepass'],
    text: [
      'The UK does not accept the German ID card. Everyone needs a passport that is valid for the whole trip. A temporary passport only works with a visa.',
      'Großbritannien akzeptiert den Personalausweis nicht. Alle brauchen einen Reisepass, der für die ganze Reise gültig ist. Ein vorläufiger Reisepass geht nur mit Visum.',
    ],
  },
  {
    icon: 'ticket',
    title: ['UK ETA (online travel permit)', 'UK ETA (Online-Einreisegenehmigung)'],
    text: [
      'Required for Germans since April 2025. Apply in the official "UK ETA" app or on GOV.UK, at least 3 working days before (better a few weeks). £20 per person, valid 2 years. Use the same passport you applied with. The ferry will not take you without it. Beware of other websites that charge more.',
      'Seit April 2025 Pflicht für Deutsche. Beantragen in der offiziellen App „UK ETA“ oder auf GOV.UK, mindestens 3 Werktage vorher (besser ein paar Wochen). 20 £ pro Person, 2 Jahre gültig. Mit demselben Reisepass reisen, mit dem man beantragt hat. Ohne ETA nimmt einen die Fähre nicht mit. Vorsicht vor anderen Websites, die mehr verlangen.',
    ],
    link: { label: ['Apply on GOV.UK', 'Auf GOV.UK beantragen'], url: 'https://www.gov.uk/eta' },
  },
  {
    icon: 'bike',
    title: ['Licence and bike papers', 'Führerschein und Fahrzeugpapiere'],
    text: [
      'The German driving licence is enough. Carry the registration certificate (Zulassungsbescheinigung Teil I) and proof of insurance: ask your insurer for the green card, the easiest proof after an accident. Riding a bike that is not yours? Carry the owner\'s written permission. The EU plate with the "D" is enough.',
      'Der deutsche Führerschein reicht. Dabei haben: Zulassungsbescheinigung Teil I und einen Versicherungsnachweis. Am besten die Grüne Karte bei der Versicherung anfordern, das ist nach einem Unfall der einfachste Nachweis. Fährt man ein fremdes Motorrad, braucht man eine schriftliche Vollmacht des Halters. Das EU-Kennzeichen mit „D“ genügt.',
    ],
  },
];

export const TRAVEL_GROUPS: TravelGroup[] = [
  {
    id: 'road',
    icon: 'route',
    title: ['On the road', 'Unterwegs'],
    items: [
      {
        icon: 'nav',
        title: ['Keep left', 'Links fahren'],
        text: [
          'Roundabouts go clockwise, give way to the right. The first minutes after the ferry and after every fuel stop are the risky ones.',
          'Kreisverkehre im Uhrzeigersinn, Vorfahrt hat der Verkehr von rechts. Gefährlich sind die ersten Minuten nach der Fähre und nach jedem Tankstopp.',
        ],
      },
      {
        icon: 'clock',
        title: ['Speed limits in mph', 'Tempolimits in Meilen'],
        text: [
          '30 mph (48 km/h) in towns, 60 mph (96 km/h) on country roads, 70 mph (112 km/h) on dual carriageways and motorways. Speed cameras are common.',
          '30 mph (48 km/h) innerorts, 60 mph (96 km/h) außerorts, 70 mph (112 km/h) auf Schnellstraßen und Autobahnen. Blitzer sind häufig.',
        ],
      },
      {
        icon: 'warn',
        title: ['Alcohol: 0.5 in Scotland', 'Alkohol: 0,5 Promille in Schottland'],
        text: [
          'Scotland is stricter than England (0.8). After a whisky tasting: ride the next morning, not the same evening.',
          'Schottland ist strenger als England (0,8). Nach einem Whisky-Tasting: erst am nächsten Morgen fahren, nicht am selben Abend.',
        ],
      },
      {
        icon: 'swap',
        title: ['Single-track roads', 'Einspurige Straßen'],
        text: [
          'Common on Skye and in the Highlands. Pull into a passing place to let oncoming traffic or faster cars pass, never park in one. A wave says thank you.',
          'Auf Skye und in den Highlands häufig. In einer Ausweichstelle (passing place) halten, um Gegenverkehr oder Schnellere vorbeizulassen, dort nie parken. Ein Handzeichen sagt danke.',
        ],
      },
      {
        icon: 'fuel',
        title: ['Fuel', 'Tanken'],
        text: [
          'Normal unleaded is E10, "super unleaded" is E5. In the Highlands, stations are far apart and often close early: fill up when the tank is half empty.',
          'Normales Benzin ist E10, „Super Unleaded“ ist E5. In den Highlands liegen Tankstellen weit auseinander und schließen oft früh: bei halbem Tank nachtanken.',
        ],
      },
      {
        icon: 'check',
        title: ['No tolls, no low-emission problems', 'Keine Maut, keine Umweltzonen-Probleme'],
        text: [
          'Scottish roads and bridges are free (the Skye Bridge too). The low-emission zones in Edinburgh, Glasgow, Aberdeen and Dundee do not apply to motorcycles.',
          'Straßen und Brücken in Schottland sind kostenlos (auch die Skye Bridge). Die Umweltzonen in Edinburgh, Glasgow, Aberdeen und Dundee gelten nicht für Motorräder.',
        ],
      },
    ],
  },
  {
    id: 'money',
    icon: 'coin',
    title: ['Money and phone', 'Geld und Handy'],
    items: [
      {
        icon: 'wallet',
        title: ['Pounds, mostly by card', 'Pfund, meist mit Karte'],
        text: [
          'Cards and contactless work almost everywhere, also for small amounts. Keep some cash for remote cafés and honesty boxes. Scottish banks print their own notes: spend them before you leave, German banks rarely change them.',
          'Karte und kontaktlos gehen fast überall, auch bei kleinen Beträgen. Etwas Bargeld für abgelegene Cafés und Kassen des Vertrauens. Schottische Banken drucken eigene Scheine: vor der Heimfahrt ausgeben, deutsche Banken tauschen sie selten.',
        ],
      },
      {
        icon: 'share',
        title: ['Roaming is not automatic', 'Roaming nicht automatisch'],
        text: [
          'The EU roaming rules do not cover the UK. Some German contracts include it, others charge a lot. Check your contract before the trip. In the Highlands, offline maps help anyway.',
          'Die EU-Roaming-Regeln gelten nicht für Großbritannien. Manche deutschen Verträge schließen es ein, andere kosten viel. Vor der Reise den Vertrag prüfen. In den Highlands helfen ohnehin Offline-Karten.',
        ],
      },
    ],
  },
  {
    id: 'customs',
    icon: 'bag',
    title: ['Customs', 'Zoll'],
    items: [
      {
        icon: 'food',
        title: ['No sausage or cheese into Britain', 'Keine Wurst, kein Käse nach Großbritannien'],
        text: [
          'Since April 2025 you may not bring meat or dairy from the EU into Great Britain, not even sandwiches or packed food. Border staff take it away; fines go up to £5,000. Eat the ferry sandwich on board.',
          'Seit April 2025 dürfen kein Fleisch und keine Milchprodukte aus der EU nach Großbritannien, auch keine belegten Brote oder verpackte Ware. Der Grenzschutz nimmt sie ab; Strafen bis 5.000 £. Das Brot für die Fähre an Bord essen.',
        ],
        link: { label: ['GOV.UK: food rules', 'GOV.UK: Regeln für Lebensmittel'], url: 'https://www.gov.uk/bringing-food-into-great-britain' },
      },
      {
        icon: 'flame',
        title: ['Whisky on the way home', 'Whisky auf dem Heimweg'],
        text: [
          'Duty-free per person (17+): 1 litre of spirits over 22 %, 4 litres of wine, 16 litres of beer, 200 cigarettes, other goods up to €430. More than that: use the red lane at customs in IJmuiden and pay the duty.',
          'Abgabenfrei pro Person (ab 17): 1 Liter Spirituosen über 22 %, 4 Liter Wein, 16 Liter Bier, 200 Zigaretten, andere Waren bis 430 €. Mehr dabei: beim Zoll in IJmuiden den roten Ausgang nehmen und Abgaben zahlen.',
        ],
      },
    ],
  },
  {
    id: 'health',
    icon: 'heart',
    title: ['Health and emergencies', 'Gesundheit und Notfall'],
    items: [
      {
        icon: 'plus',
        title: ['Health card plus travel insurance', 'Gesundheitskarte plus Reiseversicherung'],
        text: [
          'The European health card (back of your German card) covers necessary treatment by the NHS. Add a travel health insurance that pays the transport home.',
          'Die Europäische Krankenversicherungskarte (Rückseite der Gesundheitskarte) deckt nötige Behandlung beim NHS. Dazu eine Auslandsreisekrankenversicherung, die den Rücktransport zahlt.',
        ],
      },
      {
        icon: 'help',
        title: ['Emergency: 999 or 112', 'Notruf: 999 oder 112'],
        text: [
          'Both numbers work. For advice that is not an emergency, call NHS 111. In the mountains, the police number 999 also sends mountain rescue.',
          'Beide Nummern funktionieren. Für Rat ohne Notfall: NHS 111. In den Bergen alarmiert die 999 (Polizei) auch die Bergrettung.',
        ],
      },
      {
        icon: 'clock',
        title: ['One hour behind Germany', 'Eine Stunde hinter Deutschland'],
        text: [
          'Set the clock back one hour on the ferry. Plugs are type G: bring an adapter.',
          'Auf der Fähre die Uhr eine Stunde zurückstellen. Steckdosen sind Typ G: Adapter mitnehmen.',
        ],
      },
    ],
  },
];

export const TRAVEL_SOURCES: { label: Pair; url: string }[] = [
  { label: ['Auswärtiges Amt: travel advice UK', 'Auswärtiges Amt: Reise- und Sicherheitshinweise'], url: 'https://www.auswaertiges-amt.de/de/ReiseUndSicherheit/grossbritanniensicherheit/206408' },
  { label: ['GOV.UK: ETA', 'GOV.UK: ETA'], url: 'https://www.gov.uk/eta' },
  { label: ['ADAC: entry and customs', 'ADAC: Einreise und Zoll'], url: 'https://www.adac.de/reise-freizeit/reiseplanung/reiseziele/grossbritannien/einreise-zoll/' },
  { label: ['German customs: allowances', 'Zoll: Reisefreimengen'], url: 'https://www.zoll.de' },
  { label: ['mygov.scot: low-emission zones', 'mygov.scot: Umweltzonen'], url: 'https://www.mygov.scot/low-emission-zones' },
];
