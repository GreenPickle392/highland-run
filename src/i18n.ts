import type { Currency, Lang, Text } from './types';

/** All interface text in English and German. Plain words, no slang. */
const dict = {
  // app shell
  nav: ['Sections', 'Bereiche'],
  'tab.start': ['Start', 'Start'],
  'tab.route': ['Route', 'Route'],
  'tab.quests': ['Places', 'Orte'],
  'tab.wallet': ['Wallet', 'Kasse'],
  'tab.crew': ['Crew', 'Crew'],
  'tab.challenges': ['Challenges', 'Challenges'],
  'tab.packing': ['Packing', 'Packliste'],
  'tab.challenges.hint': ['Sporty, funny and tasty things to try, with a leaderboard', 'Sportliche, lustige und leckere Aufgaben, mit Rangliste'],
  'tab.packing.hint': ['Packing list for everyone, plus the group kit', 'Packliste für jeden, dazu die Gruppenausrüstung'],
  'me.crew': ['Crew, settings and backups', 'Crew, Einstellungen und Sicherungen'],
  'tab.start.hint': ['What to do next', 'Was als Nächstes zu tun ist'],
  'tab.route.hint': ['Days, stops and the map', 'Tage, Stopps und Karte'],
  'tab.quests.hint': ['All places: put them on a day, keep them as ideas or skip them', 'Alle Orte: einplanen, als Idee behalten oder streichen'],
  'tab.wallet.hint': ['Bookings and costs', 'Buchungen und Kosten'],
  'tab.crew.hint': ['Riders, settings and backups', 'Fahrer, Einstellungen und Sicherungen'],
  'help.open': ['How does this work?', 'Wie funktioniert das?'],
  undo: ['Undo', 'Rückgängig'],
  riders: ['{n} riders', '{n} Fahrer'],
  ready: ['Trip ready: {n}%', 'Tour bereit: {n} %'],
  'ready.hint': ['Goes up with every booking that is done and every decision the crew makes.', 'Steigt mit jeder erledigten Buchung und jeder Entscheidung der Crew.'],
  language: ['Language', 'Sprache'],
  'me.switch': ['Who are you? (switch rider)', 'Wer bist du? (Fahrer wechseln)'],
  'me.switchHint': ['Switch rider (handy for testing)', 'Fahrer wechseln (praktisch zum Testen)'],
  close: ['Close', 'Schließen'],
  cancel: ['Cancel', 'Abbrechen'],
  save: ['Save', 'Speichern'],
  delete: ['Delete', 'Löschen'],
  edit: ['Edit', 'Bearbeiten'],
  done: ['Done', 'Fertig'],
  change: ['Change', 'Ändern'],
  retry: ['Try again', 'Erneut versuchen'],
  navigate: ['Navigate', 'Navigation'],
  filter: ['Filter', 'Filter'],
  ferry: ['Ferry', 'Fähre'],
  plan: ['Plan', 'Plan'],
  variant: ['Option', 'Option'],
  day: ['Day', 'Tag'],
  chapter: ['Chapter', 'Kapitel'],

  // start page
  'start.hello': ['Hello {name}', 'Hallo {name}'],
  'start.helloAll': ['Hello crew', 'Hallo Crew'],
  'start.toGo': ['days to go', 'Tage bis zur Abfahrt'],
  'start.days': ['days on the road', 'Tage unterwegs'],
  'start.km': ['planned', 'geplant'],
  'start.riding': ['on the bike', 'auf dem Motorrad'],
  'start.setDeadline': ['When do we have to decide?', 'Bis wann müssen wir entscheiden?'],
  'start.next': ['What to do next', 'Was als Nächstes zu tun ist'],
  'step1.title': ['Pick the places you want to see', 'Wähle die Orte, die du sehen willst'],
  'step1.text': [
    'Tap "I want this" on the places you like. Crew favourites get a badge; ideas nobody wants can be skipped.',
    'Tippe bei den Orten, die dir gefallen, auf „Will ich sehen“. Crew-Favoriten bekommen ein Abzeichen; Ideen, die niemand will, kann man streichen.',
  ],
  'step1.status': ['You picked {n} of {total} places', 'Du hast {n} von {total} Orten gewählt'],
  'step1.none': ['You have not picked any places yet', 'Du hast noch keine Orte gewählt'],
  'step1.cta': ['Open places', 'Zu den Orten'],
  'step2.title': ['Vote on the open questions', 'Über offene Fragen abstimmen'],
  'step2.text': ['Way home, free day and anything else the crew asks. The questions are right below.', 'Heimweg, freier Tag und alles, was die Crew sonst fragt. Die Fragen stehen gleich unten.'],
  'step2.status': ['Waiting for your vote: {n}', 'Warten auf deine Stimme: {n}'],
  'step2.done': ['You voted on everything', 'Du hast überall abgestimmt'],
  'step2.cta': ['Vote', 'Abstimmen'],
  'step3.title': ['Shape the route', 'Route gestalten'],
  'step3.text': [
    'Add places to a day, remove what you do not need, change the order or insert a whole day. Map and times update by themselves.',
    'Orte zu einem Tag hinzufügen, Unnötiges entfernen, Reihenfolge ändern oder einen ganzen Tag einfügen. Karte und Zeiten passen sich von selbst an.',
  ],
  'step3.status': ['Now: {days} days, {km}', 'Aktuell: {days} Tage, {km}'],
  'step3.cta': ['Open route', 'Zur Route'],
  'step4.title': ['Book ferry and beds', 'Fähre und Unterkünfte buchen'],
  'step4.text': [
    'Once the places are decided. Mark each booking as done and log what it cost; the wallet splits it fairly.',
    'Sobald die Orte feststehen. Jede Buchung als erledigt markieren und eintragen, was sie gekostet hat; die Kasse teilt fair auf.',
  ],
  'step4.status': ['{done} of {n} booked · next: {next}', '{done} von {n} gebucht · als Nächstes: {next}'],
  'step4.done': ['Everything is booked', 'Alles ist gebucht'],
  'step4.cta': ['Open wallet', 'Zur Kasse'],

  // guide
  'guide.title': ['How Highland Run works', 'So funktioniert Highland Run'],
  'guide.1.title': ['Start: what to do next', 'Start: was als Nächstes kommt'],
  'guide.1.text': [
    'The Start page shows the plan in six steps, the dates (change start, end and days per base there) and the open questions. The number on the tab shows what waits for your vote.',
    'Die Startseite zeigt den Plan in sechs Schritten, die Termine (Start, Ende und Tage pro Basis dort ändern) und die offenen Fragen. Die Zahl am Reiter zeigt, wo deine Stimme fehlt.',
  ],
  'guide.2.title': ['Route: plan each day', 'Route: jeden Tag planen'],
  'guide.2.text': [
    'Pick a day in the strip at the top. Remove a stop with ✕, move it with the arrows, or add a place: search for it, take an idea nearby, or click anywhere on the map. The ⋯ menu inserts or deletes whole days. "Overview" shows all days on one page.',
    'Oben in der Leiste einen Tag wählen. Einen Stopp mit ✕ entfernen, mit den Pfeilen verschieben oder einen Ort hinzufügen: suchen, eine Idee in der Nähe nehmen oder einfach auf die Karte klicken. Über das ⋯-Menü ganze Tage einfügen oder löschen. „Übersicht“ zeigt alle Tage auf einer Seite.',
  ],
  'guide.3.title': ['Places: everything worth seeing', 'Orte: alles Sehenswerte'],
  'guide.3.text': [
    'Main quests are the reasons we go. Every other place is on a day, an idea for later, or skipped. Tap "I want this" so the crew sees what is popular. The search finds more sights with photos from Wikipedia.',
    'Hauptquests sind die Gründe für die Tour. Jeder andere Ort ist an einem Tag eingeplant, eine Idee für später oder gestrichen. Tippe auf „Will ich sehen“, damit die Crew sieht, was beliebt ist. Die Suche findet weitere Orte mit Fotos aus Wikipedia.',
  ],
  'guide.4.title': ['Wallet: bookings and costs', 'Kasse: Buchungen und Kosten'],
  'guide.4.text': [
    'All bookings with their prices, what is still open, and a shared kitty that shows who owes whom.',
    'Alle Buchungen mit Preisen, was noch offen ist, und eine gemeinsame Kasse, die zeigt, wer wem etwas schuldet.',
  ],
  'guide.undo': ['Removed something by mistake? Use "Undo" in the bar that appears at the bottom.', 'Aus Versehen etwas entfernt? Einfach „Rückgängig“ in der Leiste unten drücken.'],
  'guide.ok': ["Got it, let's plan", 'Verstanden, los geht’s'],

  // undo bar
  'undo.added': ['Added {name}', '{name} hinzugefügt'],
  'undo.removed': ['Removed {name}', '{name} entfernt'],
  'undo.toIdeas': ['{name} is back in the ideas', '{name} ist wieder bei den Ideen'],
  'undo.skipped': ['Skipped {name}', '{name} gestrichen'],
  'undo.idea': ['Saved {name} as an idea', '{name} als Idee gemerkt'],
  'undo.deleted': ['Deleted {name}', '{name} gelöscht'],
  'undo.dayAdded': ['Inserted a new day', 'Neuen Tag eingefügt'],
  'undo.dayDeleted': ['Deleted the day "{name}"', 'Tag „{name}“ gelöscht'],
  'undo.pollDeleted': ['Deleted the question', 'Frage gelöscht'],

  // deadline
  'deadline.by': ['Decide by {date}', 'Entscheiden bis {date}'],
  'deadline.left': ['{n} days left', 'noch {n} Tage'],
  'deadline.today': ['today', 'heute'],
  'deadline.over': ['date passed', 'Datum vorbei'],

  // map + trip view
  'map.label': ['Route map', 'Routenkarte'],
  'map.failed': ['The map needs WebGL, which this browser does not offer. Everything else still works.', 'Die Karte braucht WebGL, das dieser Browser nicht bietet. Alles andere funktioniert trotzdem.'],
  'map.whole': ['Whole trip', 'Ganze Tour'],
  'map.play': ['Play the trip', 'Tour abspielen'],
  'map.stop': ['Stop', 'Stopp'],
  'summary.days': ['{n} days', '{n} Tage'],
  'summary.riding': ['{time} riding', '{time} Fahrzeit'],
  'tl.label': ['Days of the trip', 'Tage der Tour'],
  'tl.laneA': ['Home via Belgium', 'Heim über Belgien'],
  'tl.laneB': ['Two more days, then split up', 'Zwei Tage mehr, dann aufteilen'],
  'tl.homeOn': ['home on {date}', 'daheim am {date}'],
  'tl.wayHome': ['Way home', 'Heimweg'],
  'legend.planned': ['On a day', 'Eingeplant'],
  'legend.idea': ['Idea', 'Idee'],
  'map.clickHint': ['Tip: click the map to add a place there', 'Tipp: Klick auf die Karte fügt dort einen Ort hinzu'],
  'map.addHere': ['Add this spot', 'Diesen Ort hinzufügen'],
  'map.pinName': ['Pinned spot', 'Markierter Ort'],
  'map.addToDay': ['Add to day {n}', 'Zu Tag {n} hinzufügen'],
  'map.saveIdea': ['Save as idea', 'Als Idee merken'],
  'map.showDay': ['Show day {n}', 'Tag {n} zeigen'],

  // day panel
  'day.panel': ['Day details', 'Tagesdetails'],
  'day.prev': ['Previous day', 'Vorheriger Tag'],
  'day.next': ['Next day', 'Nächster Tag'],
  'day.riding': ['Distance', 'Strecke'],
  'day.time': ['Riding time', 'Fahrzeit'],
  'day.sleep': ['Sleep', 'Übernachtung'],
  'day.rest': ['Bikes rest', 'Pause'],
  'day.ferryIncl': ['Plus a ferry crossing of about {min} min', 'Dazu eine Fährüberfahrt von etwa {min} Min.'],
  'day.ferryNext': ['Ferry to the next stop', 'Fähre zum nächsten Stopp'],
  'day.routing': ['Calculating the route…', 'Route wird berechnet …'],
  'day.approx': ['The routing service was not reachable, so this is a straight-line estimate.', 'Der Routing-Dienst war nicht erreichbar, das ist eine Luftlinien-Schätzung.'],
  'day.menu': ['More for this day', 'Mehr zu diesem Tag'],
  'day.editDetails': ['Name, bed and tip', 'Name, Unterkunft und Tipp'],
  'day.addAfter': ['Insert a day after this one', 'Tag danach einfügen'],
  'day.delete': ['Delete this day', 'Diesen Tag löschen'],
  'day.newTitle': ['New day', 'Neuer Tag'],
  'day.stops': ['Stops ({n})', 'Stopps ({n})'],
  'day.stopsHint': ['✕ removes, arrows reorder', '✕ entfernt, Pfeile sortieren'],
  'add.jump': ['Add a place', 'Ort hinzufügen'],
  'edit.stop': ['Change name, type, note', 'Name, Art, Notiz ändern'],
  'edit.remove': ['Remove {name}', '{name} entfernen'],
  'edit.removeHint': ['Remove from this day (sights go back to the ideas)', 'Aus dem Tag entfernen (Sehenswürdigkeiten kommen zurück zu den Ideen)'],
  'add.title': ['Add a place to day {n}', 'Ort zu Tag {n} hinzufügen'],
  'add.search': ['Search, e.g. Kyle of Lochalsh', 'Suchen, z. B. Kyle of Lochalsh'],
  'add.nearby': ['Ideas near this day, one click adds them:', 'Ideen in der Nähe, ein Klick fügt sie hinzu:'],
  'add.onRoute': ['on the way', 'am Weg'],
  'add.mapHint': ['Or click anywhere on the map.', 'Oder einfach auf die Karte klicken.'],
  'day.gmaps': ['Ride it in Google Maps', 'In Google Maps fahren'],
  'day.gpxHint': ['Download the day for Garmin, TomTom and other sat-navs', 'Tag für Garmin, TomTom und andere Navis herunterladen'],
  'edit.title': ['Title', 'Titel'],
  'edit.time': ['Time', 'Uhrzeit'],
  'edit.stopName': ['Stop name', 'Name des Stopps'],
  'edit.kind': ['Type of stop', 'Art des Stopps'],
  'edit.up': ['Move up', 'Nach oben'],
  'edit.down': ['Move down', 'Nach unten'],
  'edit.note': ['Note (optional)', 'Notiz (optional)'],
  'edit.tip': ['Tip for the day', 'Tipp des Tages'],
  'edit.noRiding': ['No riding this day (bikes rest)', 'An diesem Tag wird nicht gefahren'],
  'kind.stop': ['Stop', 'Stopp'],
  'kind.sight': ['Sight', 'Sehenswürdigkeit'],
  'kind.food': ['Food', 'Essen'],
  'kind.fuel': ['Fuel', 'Tanken'],
  'kind.ferry': ['Ferry', 'Fähre'],
  'kind.base': ['Base / bed', 'Basis / Bett'],
  'kind.start': ['Start', 'Start'],

  // search
  'search.placeholder': ['Search a place', 'Ort suchen'],
  'search.loading': ['Searching…', 'Suche …'],
  'search.error': ['Search is not reachable right now.', 'Die Suche ist gerade nicht erreichbar.'],

  // quests + polls
  'quests.title': ['Places to see', 'Sehenswerte Orte'],
  'quests.intro': [
    'Every place we might see. Put it on a day, keep it as an idea, or skip it. Places that {fav} of {n} riders want become crew favourites. The search finds more sights with photos.',
    'Alle Orte, die wir sehen könnten. An einem Tag einplanen, als Idee behalten oder streichen. Orte, die {fav} von {n} Fahrern sehen wollen, werden Crew-Favoriten. Die Suche findet weitere Sehenswürdigkeiten mit Fotos.',
  ],
  'polls.title': ['Open decisions', 'Offene Entscheidungen'],
  'polls.add': ['Ask the crew', 'Crew fragen'],
  'poll.open': ['{v}/{n} voted', '{v}/{n} abgestimmt'],
  'poll.decided': ['Decided', 'Entschieden'],
  'poll.closed': ['Closed', 'Geschlossen'],
  'poll.yourTurn': ['Your vote is missing', 'Deine Stimme fehlt'],
  'poll.close': ['Close the vote', 'Abstimmung schließen'],
  'poll.reopen': ['Reopen the vote', 'Abstimmung wieder öffnen'],
  'poll.deleteConfirm': ['Delete this question with all its votes?', 'Diese Frage mit allen Stimmen löschen?'],
  'poll.variantShows': ['The map shows option {v}.', 'Die Karte zeigt Option {v}.'],
  'poll.variantTie': ['No winner yet: the map shows option A for now.', 'Noch kein Gewinner: die Karte zeigt vorerst Option A.'],
  'poll.question': ['Question', 'Frage'],
  'poll.questionPh': ['e.g. Which pub on the last night?', 'z. B. Welcher Pub am letzten Abend?'],
  'poll.option': ['Option', 'Option'],
  'poll.addOption': ['Add an option', 'Option hinzufügen'],
  'poll.create': ['Ask', 'Fragen'],
  'quest.main': ['Main quest', 'Hauptquest'],
  'quest.side': ['Side quest', 'Sidequest'],
  'quest.mainTitle': ['Main quests', 'Hauptquests'],
  'quest.mainHint': ['The reasons we go. Everyone is in.', 'Die Gründe für die Tour. Alle sind dabei.'],
  'quest.sideTitle': ['Side quests and ideas', 'Sidequests und Ideen'],
  'quest.favourite': ['Crew favourite', 'Crew-Favorit'],
  'quest.wants': ['{n} want this', '{n} wollen hin'],
  'quest.wantsOf': ['{n} of {of} want this', '{n} von {of} wollen hin'],
  'quest.noVotes': ['Nobody yet', 'Noch niemand'],
  'quest.iWant': ['I want this', 'Will ich sehen'],
  'quest.youWant': ['You want this', 'Willst du sehen'],
  'quest.onDay': ['Day {n}', 'Tag {n}'],
  'quest.showOnMap': ['Show on the route', 'Auf der Route zeigen'],
  'quest.unplan': ['Take off the day', 'Aus dem Tag nehmen'],
  'quest.addToDay': ['Add to day …', 'Zu Tag hinzufügen …'],
  'quest.skip': ['Skip', 'Streichen'],
  'quest.restore': ['Bring back', 'Zurückholen'],
  'quest.deleteForGood': ['Delete for good', 'Endgültig löschen'],
  'quest.link': ['Website', 'Webseite'],
  'quest.none': ['Nothing here.', 'Hier ist nichts.'],
  'quest.add': ['Add a place', 'Ort hinzufügen'],
  'quest.where': ['Where is it?', 'Wo ist es?'],
  'quest.name': ['Name', 'Name'],
  'quest.when': ['Which day?', 'An welchem Tag?'],
  'quest.justIdea': ['No day yet, keep it as an idea', 'Noch kein Tag, als Idee merken'],
  'quest.desc': ['Why go there?', 'Warum dorthin?'],
  'quest.cost': ['Cost', 'Kosten'],
  'quest.create': ['Save the idea', 'Idee speichern'],
  'quest.createOnDay': ['Add to the day', 'Zum Tag hinzufügen'],
  'filter.all': ['All', 'Alle'],
  'filter.planned': ['On a day', 'Eingeplant'],
  'filter.idea': ['Ideas', 'Ideen'],
  'filter.fav': ['Crew favourites', 'Crew-Favoriten'],
  'filter.mine': ['Mine', 'Meine'],
  'filter.skipped': ['Skipped', 'Gestrichen'],
  'filter.fun': ['Just for fun', 'Zum Spaß'],
  'filter.ride': ['Great roads', 'Tolle Straßen'],

  // wallet
  'wallet.title': ['Wallet', 'Kasse'],
  'wallet.intro': ['Bookings, costs and the shared kitty. All totals in euro, £1 = €{rate}.', 'Buchungen, Kosten und die gemeinsame Kasse. Alle Summen in Euro, 1 £ = {rate} €.'],
  'wallet.you': ['You', 'Du'],
  'wallet.owed': ['you get back', 'bekommst du zurück'],
  'wallet.owe': ['you owe the kitty', 'schuldest du der Kasse'],
  'wallet.square': ['All square', 'Alles quitt'],
  'wallet.squareSub': ['nobody owes you anything', 'niemand schuldet dir etwas'],
  'wallet.pickYou': ['Pick yourself in Crew', 'Wähle dich unter Crew aus'],
  'wallet.spent': ['Spent so far', 'Bisher ausgegeben'],
  'wallet.perRider': ['≈ {x} per rider', '≈ {x} pro Fahrer'],
  'wallet.planned': ['Planned per rider', 'Geplant pro Fahrer'],
  'wallet.plannedSub': ['from the bookings, plus fuel and food', 'aus den Buchungen, plus Sprit und Essen'],
  'wallet.booked': ['Booked', 'Gebucht'],
  'wallet.bookedSub': ['{n} still to book', 'noch {n} zu buchen'],
  'wallet.tickets': ['Tickets & beds', 'Tickets & Betten'],
  'wallet.ticketsTotal': ['Fixed {fixed} · still open ≈ {open}', 'Fest {fixed} · noch offen ≈ {open}'],
  'status.open': ['To book', 'Zu buchen'],
  'status.deposit': ['Deposit', 'Anzahlung'],
  'status.booked': ['Booked', 'Gebucht'],
  'status.optional': ['Optional', 'Optional'],
  'btype.ferry': ['Ferry', 'Fähre'],
  'btype.bed': ['Bed', 'Unterkunft'],
  'btype.ticket': ['Ticket', 'Ticket'],
  'btype.other': ['Other', 'Sonstiges'],
  'booking.add': ['Add a booking', 'Buchung hinzufügen'],
  'booking.edit': ['Edit booking', 'Buchung bearbeiten'],
  'booking.type': ['Type', 'Art'],
  'booking.status': ['Status', 'Status'],
  'booking.title': ['What', 'Was'],
  'booking.detail': ['Details', 'Details'],
  'booking.when': ['When', 'Wann'],
  'booking.price': ['Price (whole crew)', 'Preis (ganze Crew)'],
  'booking.estimate': ['Estimate', 'Schätzung'],
  'booking.ref': ['Booking reference', 'Buchungsnummer'],
  'booking.link': ['Link', 'Link'],
  'booking.note': ['Note', 'Notiz'],
  'booking.paid': ['{x} paid', '{x} bezahlt'],
  'booking.open': ['Open the booking page', 'Buchungsseite öffnen'],
  'booking.logPayment': ['Log a payment for this', 'Zahlung dafür eintragen'],
  'booking.deleteConfirm': ['Delete this booking?', 'Diese Buchung löschen?'],
  'exp.log': ['Log an expense', 'Ausgabe eintragen'],
  'exp.what': ['What', 'Was'],
  'exp.whatPh': ['e.g. Fuel in Portree', 'z. B. Tanken in Portree'],
  'exp.amount': ['Amount', 'Betrag'],
  'exp.currency': ['Currency', 'Währung'],
  'exp.paidBy': ['Paid by', 'Bezahlt von'],
  'exp.split': ['Split between', 'Aufteilen auf'],
  'exp.everyone': ['Everyone', 'Alle'],
  'exp.nobody': ['Nobody', 'Niemand'],
  'exp.each': ['{x} each', '{x} pro Kopf'],
  'exp.category': ['Category', 'Kategorie'],
  'exp.date': ['Date', 'Datum'],
  'exp.forBooking': ['For a booking (optional)', 'Für eine Buchung (optional)'],
  'exp.add': ['Add expense', 'Ausgabe hinzufügen'],
  'exp.all': ['All expenses ({n})', 'Alle Ausgaben ({n})'],
  'exp.none': ['Nothing logged yet. Every fuel stop and every booking goes here.', 'Noch nichts eingetragen. Jeder Tankstopp und jede Buchung kommt hierher.'],
  'exp.myShare': ['Your share so far: {x}', 'Dein Anteil bisher: {x}'],
  'exp.deleteConfirm': ['Delete this expense?', 'Diese Ausgabe löschen?'],
  'cat.ferry': ['Ferry', 'Fähre'],
  'cat.bed': ['Bed', 'Unterkunft'],
  'cat.fuel': ['Fuel', 'Sprit'],
  'cat.food': ['Food & drinks', 'Essen & Trinken'],
  'cat.tickets': ['Tickets', 'Tickets'],
  'cat.other': ['Other', 'Sonstiges'],
  'cat.transfer': ['Paid back', 'Zurückgezahlt'],
  'kitty.title': ['The kitty', 'Die Kasse'],
  'kitty.empty': ['The kitty is empty. Log the first expense and it shows who is ahead.', 'Die Kasse ist leer. Trag die erste Ausgabe ein, dann siehst du, wer vorne liegt.'],
  'kitty.settle': ['Settle up in {n} payments', 'In {n} Zahlungen ausgleichen'],
  'kitty.even': ['Everyone is even.', 'Alle sind quitt.'],
  'kitty.pays': ['pays', 'zahlt an'],
  'kitty.markPaid': ['Paid', 'Bezahlt'],
  'kitty.settleUp': ['Settle up', 'Ausgleich'],

  // crew
  'crew.title': ['The crew', 'Die Crew'],
  'crew.intro': ['{n} riders. Add or remove riders any time; votes and costs adjust.', '{n} Fahrer. Fahrer jederzeit hinzufügen oder entfernen; Stimmen und Kosten passen sich an.'],
  'crew.riders': ['Riders ({n})', 'Fahrer ({n})'],
  'crew.add': ['Add a rider', 'Fahrer hinzufügen'],
  'crew.name': ['Name', 'Name'],
  'crew.color': ['Change helmet colour', 'Helmfarbe ändern'],
  'crew.thatsYou': ["That's you", 'Das bist du'],
  'crew.beThis': ['Be this rider', 'Als dieser Fahrer'],
  'crew.remove': ['Remove {name}', '{name} entfernen'],
  'crew.removeConfirm': ['Remove {name} from the crew? Their votes are removed too.', '{name} aus der Crew entfernen? Die Stimmen werden auch entfernt.'],
  'crew.inUse': ['{name} is part of expenses in the kitty. Delete or change those first.', '{name} steckt in Ausgaben der Kasse. Erst diese löschen oder ändern.'],
  'crew.testHint': [
    'While testing on one computer, switch rider with the helmet at the top right to vote as someone else.',
    'Zum Testen an einem Rechner: über den Helm oben rechts den Fahrer wechseln und als jemand anderes abstimmen.',
  ],
  'settings.title': ['Trip settings', 'Tour-Einstellungen'],
  'settings.name': ['Name of the trip', 'Name der Tour'],
  'settings.deadline': ['Decide by', 'Entscheiden bis'],
  'settings.deadlineHint': [
    'From the notes: decide what to see by the 29th, then book the ferry and the beds. Shown as a countdown on the Start page.',
    'Aus den Notizen: bis zum 29. entscheiden, was wir sehen, dann Fähre und Unterkünfte buchen. Wird auf der Startseite als Countdown gezeigt.',
  ],
  'settings.rate': ['Exchange rate: euro for £1', 'Wechselkurs: Euro für 1 £'],
  'data.title': ['Your data', 'Deine Daten'],
  'data.local': [
    'This test version saves everything in this browser only. Nothing is sent anywhere, except map tiles, routes and place searches from free OpenStreetMap services, and photo lookups and searches from Wikipedia.',
    'Diese Testversion speichert alles nur in diesem Browser. Es wird nichts verschickt, außer Kartenkacheln, Routen und Ortssuchen bei freien OpenStreetMap-Diensten sowie Foto-Abfragen und Suchen bei Wikipedia.',
  ],
  'data.export': ['Download a backup', 'Sicherung herunterladen'],
  'data.import': ['Load a backup', 'Sicherung laden'],
  'data.importConfirm': ['Replace everything in this browser with the backup?', 'Alles in diesem Browser durch die Sicherung ersetzen?'],
  'data.imported': ['Backup loaded.', 'Sicherung geladen.'],
  'data.importFailed': ['That file is not a backup of this trip.', 'Diese Datei ist keine Sicherung dieser Tour.'],
  'data.reset': ['Start over with the original plan', 'Mit dem ursprünglichen Plan neu anfangen'],
  'data.resetConfirm': ['Throw away all changes, votes and costs in this browser?', 'Alle Änderungen, Stimmen und Kosten in diesem Browser verwerfen?'],
  'data.shareSoon': [
    'Next step: a shared online version, so the whole crew sees the same plan from one link.',
    'Nächster Schritt: eine gemeinsame Online-Version, damit die ganze Crew über einen Link denselben Plan sieht.',
  ],

  // join
  'join.title': ['Join {title}', 'Mitfahren bei {title}'],
  'join.sub': ['{n} riders, one plan, no account needed.', '{n} Fahrer, ein Plan, kein Konto nötig.'],
  'join.who': ['Who are you? Pick your helmet', 'Wer bist du? Wähle deinen Helm'],
  'join.add': ["I'm not on the list", 'Ich bin nicht dabei'],
  'join.name': ['Your name', 'Dein Name'],
  'join.namePh': ['Pick your helmet first', 'Erst deinen Helm wählen'],
  'join.noAccount': [
    'No account and no password: the site just remembers on this device who you are. You can switch any time.',
    'Kein Konto und kein Passwort: die Seite merkt sich auf diesem Gerät, wer du bist. Du kannst jederzeit wechseln.',
  ],
  'join.go': ["That's me, let's ride", 'Das bin ich, los geht’s'],

  // dates and trip length
  'stepDates.title': ['Fix the dates', 'Termine festlegen'],
  'stepDates.text': ['Start, end and the days at each base. The whole plan moves along.', 'Start, Ende und die Tage an jeder Basis. Der ganze Plan zieht mit.'],
  'stepDates.status': ['Draft: {range} · {n} days', 'Entwurf: {range} · {n} Tage'],
  'stepDates.done': ['Agreed: {range}', 'Vereinbart: {range}'],
  'stepDates.cta': ['Set the dates', 'Termine setzen'],
  'stepPack.title': ['Pack your bag', 'Tasche packen'],
  'stepPack.text': ['Your own list, plus the group kit that one rider brings for all.', 'Deine eigene Liste, dazu die Gruppenausrüstung, die einer für alle mitbringt.'],
  'stepPack.status': ['You packed {n} of {total}', 'Du hast {n} von {total} gepackt'],
  'stepPack.done': ['Everything packed', 'Alles gepackt'],
  'stepPack.cta': ['Open the packing list', 'Zur Packliste'],
  'dates.title': ['Dates and trip length', 'Termine und Tourlänge'],
  'dates.fixed': ['The crew agreed on these dates', 'Die Crew hat sich auf diese Termine geeinigt'],
  'dates.start': ['Ferry out (day 1)', 'Fähre hin (Tag 1)'],
  'dates.end': ['Home again ({v})', 'Wieder daheim ({v})'],
  'dates.summary': ['{days} days, {nights} nights: out on {out}, ferry home on {home}', '{days} Tage, {nights} Nächte: los am {out}, Fähre zurück am {home}'],
  'dates.shape': ['Parts of the trip', 'Abschnitte der Tour'],
  'dates.days': ['{n} days', '{n} Tage'],
  'dates.less': ['One day less: {name}', 'Ein Tag weniger: {name}'],
  'dates.more': ['One more day: {name}', 'Ein Tag mehr: {name}'],
  'dates.hint': [
    'A new start date moves the whole plan. A different end date, or + and −, adds or removes free days at a base; days with main quests and ferries stay. The ferry sails every evening.',
    'Ein neues Startdatum verschiebt den ganzen Plan. Ein anderes Enddatum oder + und − fügt freie Tage an einer Basis hinzu oder entfernt sie; Tage mit Hauptquests und Fähren bleiben. Die Fähre fährt jeden Abend.',
  ],
  'day.freeTitle': ['Free day', 'Freier Tag'],
  'undo.length': ['Changed the length of the trip', 'Tourlänge geändert'],
  'undo.dates': ['Moved the dates', 'Termine verschoben'],
  'fact.title': ['Good to know', 'Gut zu wissen'],
  'fact.useful': ['Useful', 'Nützlich'],
  'fact.fun': ['Fun fact', 'Kurios'],
  'fact.next': ['Next fact', 'Nächster Fakt'],
  'teaser.title': ['Challenges', 'Challenges'],
  'teaser.text': ['{n} sporty, funny and tasty things to try on the trip.', '{n} sportliche, lustige und leckere Aufgaben für unterwegs.'],
  'teaser.mine': ["You're in for {n}.", 'Du bist bei {n} dabei.'],
  'teaser.lead': ['{name} leads with {n} points', '{name} führt mit {n} Punkten'],
  'teaser.cta': ['See all', 'Alle ansehen'],

  // places search
  'places.searchPh': ['Search: our places and Wikipedia, e.g. castle, Plockton, waterfall', 'Suchen: unsere Orte und Wikipedia, z. B. Castle, Plockton, Wasserfall'],
  'places.clear': ['Clear the search', 'Suche leeren'],
  'places.near': ['Near', 'In der Nähe von'],
  'places.areaAll': ['All of Scotland', 'Ganz Schottland'],
  'places.quick': ['Try:', 'Probier:'],
  'quick.castle': ['Castles', 'Burgen'],
  'quick.waterfall': ['Waterfalls', 'Wasserfälle'],
  'quick.mountain': ['Mountains', 'Berge'],
  'quick.distillery': ['Distilleries', 'Destillerien'],
  'quick.beach': ['Beaches', 'Strände'],
  'quick.island': ['Islands', 'Inseln'],
  'quick.film': ['Film locations', 'Drehorte'],
  'places.inList': ['In our list ({n})', 'In unserer Liste ({n})'],
  'places.noneInList': ['Not in our list yet. Look below for sights from Wikipedia.', 'Noch nicht in unserer Liste. Unten stehen Sehenswürdigkeiten aus Wikipedia.'],
  'places.wiki': ['Found on Wikipedia', 'Auf Wikipedia gefunden'],
  'places.wikiHint': ['Save what you like as an idea, or put it straight on a day.', 'Was dir gefällt, als Idee merken oder gleich einem Tag zuordnen.'],
  'places.typeMore': ['Type at least 3 letters to search Wikipedia.', 'Mindestens 3 Buchstaben eingeben, um Wikipedia zu durchsuchen.'],
  'places.wikiError': ['Wikipedia is not reachable right now. Try again in a minute.', 'Wikipedia ist gerade nicht erreichbar. In einer Minute nochmal versuchen.'],
  'places.wikiNone': ['Nothing found in this area. Try other words or "All of Scotland".', 'In dieser Gegend nichts gefunden. Andere Wörter oder „Ganz Schottland“ probieren.'],
  'places.nearDay': ['near day {n} · {km} km', 'nahe Tag {n} · {km} km'],
  'places.inListAlready': ['In our list: {name}', 'In unserer Liste: {name}'],
  'places.save': ['Save as idea', 'Als Idee merken'],
  'quest.addHint': ['Tip: the search on the Places page finds sights with photos and adds them in one click.', 'Tipp: Die Suche auf der Orte-Seite findet Sehenswürdigkeiten mit Fotos und fügt sie mit einem Klick hinzu.'],
  'photo.credit': ['Photo from Wikimedia Commons: author and licence on the file page', 'Foto von Wikimedia Commons: Urheber und Lizenz auf der Dateiseite'],

  // challenges
  'ch.title': ['Challenges', 'Challenges'],
  'ch.intro': [
    'Sporty, funny and tasty things to try. Say "I\'m in" now, tick "Done" on the trip, and collect points for the leaderboard.',
    'Sportliche, lustige und leckere Aufgaben. Jetzt „Bin dabei“ sagen, unterwegs „Geschafft“ abhaken und Punkte für die Rangliste sammeln.',
  ],
  'ch.add': ['Add a challenge', 'Challenge hinzufügen'],
  'ch.filter.all': ['All', 'Alle'],
  'ch.filter.sport': ['Sporty', 'Sportlich'],
  'ch.filter.fun': ['Funny', 'Lustig'],
  'ch.filter.food': ['Food and drink', 'Essen und Trinken'],
  'ch.filter.ride': ['Riding', 'Fahren'],
  'ch.filter.mine': ['Mine', 'Meine'],
  'ch.board': ['Leaderboard', 'Rangliste'],
  'ch.boardEmpty': ['Nobody has scored yet. On the trip, tick "Done" to collect the points.', 'Noch hat niemand gepunktet. Unterwegs „Geschafft“ abhaken, um die Punkte zu holen.'],
  'ch.boardHint': ['{total} points in the game. The winner chooses the last pub.', '{total} Punkte im Spiel. Wer gewinnt, wählt den letzten Pub.'],
  'ch.points': ['{n} pts', '{n} P.'],
  'ch.inCount': ['{n} in', '{n} dabei'],
  'ch.doneCount': ['{n} did it', '{n} geschafft'],
  'ch.nobody': ['Nobody in yet', 'Noch niemand dabei'],
  'ch.imIn': ["I'm in", 'Bin dabei'],
  'ch.youreIn': ["You're in", 'Du bist dabei'],
  'ch.done': ['Done', 'Geschafft'],
  'ch.didIt': ['You did it', 'Geschafft!'],
  'ch.name': ['Challenge', 'Challenge'],
  'ch.namePh': ['e.g. Swim in the North Sea', 'z. B. In der Nordsee baden'],
  'ch.desc': ['How does it count?', 'Wann zählt es?'],
  'ch.kind': ['Kind', 'Art'],
  'ch.pointsLabel': ['Points', 'Punkte'],
  'ch.create': ['Add', 'Hinzufügen'],
  'day.challenges': ['Challenges on this day', 'Challenges an diesem Tag'],

  // packing
  'pack.title': ['Packing list', 'Packliste'],
  'pack.intro': [
    'Tick what you have packed; everyone has their own ticks. Group kit is needed only once: say who brings it.',
    'Abhaken, was du eingepackt hast; jeder hat seine eigenen Haken. Gruppenausrüstung braucht es nur einmal: eintragen, wer sie mitbringt.',
  ],
  'pack.mine': ['You packed {n} of {total}', 'Du hast {n} von {total} gepackt'],
  'pack.groupOpen': ['{n} of {total} group items still need someone to bring them.', 'Für {n} von {total} Gruppensachen fehlt noch jemand, der sie mitbringt.'],
  'pack.groupDone': ['Every group item has someone who brings it.', 'Für jede Gruppensache ist jemand eingetragen.'],
  'pack.crew': ['The crew', 'Die Crew'],
  'pack.before': ['Before you go', 'Vor der Abfahrt'],
  'pack.beforeHint': ['Rules and papers worth knowing', 'Regeln und Papiere, die man kennen sollte'],
  'pack.cat.docs': ['Papers and money', 'Papiere und Geld'],
  'pack.cat.bike': ['Bike', 'Motorrad'],
  'pack.cat.gear': ['Riding gear', 'Fahrerausrüstung'],
  'pack.cat.weather': ['Weather and midges', 'Wetter und Mücken'],
  'pack.cat.tech': ['Tech', 'Technik'],
  'pack.cat.ferry': ['Night on the ferry', 'Nacht auf der Fähre'],
  'pack.cat.health': ['Health', 'Gesundheit'],
  'pack.cat.group': ['Group kit: one for all', 'Gruppenausrüstung: einmal für alle'],
  'pack.groupHint': ['One rider brings each of these for the whole crew.', 'Ein Fahrer bringt jedes davon für die ganze Crew mit.'],
  'pack.addPh': ['Add something…', 'Etwas hinzufügen …'],
  'pack.add': ['Add to the list', 'Zur Liste hinzufügen'],
  'pack.nobodyYet': ['Nobody has packed it yet', 'Noch niemand hat es eingepackt'],
  'pack.skip': ['not for me', 'brauche ich nicht'],
  'pack.needIt': ['I need it', 'brauche ich doch'],
  'pack.skipHint': ["Take it off your own list (it does not count for you)", 'Von deiner eigenen Liste nehmen (zählt für dich nicht)'],
  'pack.onlyBringer': ['Only the rider who brings it can tick it', 'Nur wer es mitbringt, kann es abhaken'],
  'pack.who': ['Who brings it?', 'Wer bringt es mit?'],
  'pack.iBring': ['I bring it', 'Bringe ich mit'],

  // day-by-day overview
  'itin.mode': ['Show', 'Ansicht'],
  'itin.byDay': ['Day and map', 'Tag und Karte'],
  'itin.overview': ['Overview', 'Übersicht'],
  'itin.title': ['Day by day · plan {v}', 'Tag für Tag · Plan {v}'],
  'itin.hint': ['click a day to plan it', 'Tag anklicken, um ihn zu planen'],
  'itin.print': ['Print', 'Drucken'],
  'itin.plan': ['Plan', 'Plan'],
  'itin.sights': ['Sights', 'Sehenswertes'],
  'itin.ride': ['Riding', 'Fahrt'],

  // bookings and polls follow the plan
  'booking.day': ['Day (the date follows the plan)', 'Tag (das Datum folgt dem Plan)'],
  'booking.noDay': ['No day', 'Kein Tag'],
  'booking.whenExtra': ['Time or extra info', 'Uhrzeit oder Zusatzinfo'],
  'booking.nights': ['{n} nights', '{n} Nächte'],
  'booking.night': ['1 night', '1 Nacht'],
  'poll.ferryHome': ['Ferry home {ferry} · home {home}', 'Fähre zurück {ferry} · daheim {home}'],
  'poll.aboutDay': ['Day {n} · {date}', 'Tag {n} · {date}'],

  // guide: new parts
  'guide.5.title': ['Challenges and packing', 'Challenges und Packliste'],
  'guide.5.text': [
    'Challenges are fun extras with points and a leaderboard. The packing list has your own ticks and the group kit someone brings for all.',
    'Challenges sind lustige Extras mit Punkten und Rangliste. Die Packliste hat deine eigenen Haken und die Gruppenausrüstung, die einer für alle mitbringt.',
  ],

  // riding limit
  'limit.over': ['{km} is more than the crew\'s limit of {limit} km a day.', '{km} sind mehr als das Limit der Crew von {limit} km pro Tag.'],
  'limit.split': ['Split into {n} days ({km} each)', 'In {n} Tage teilen (je {km})'],
  'limit.splitHint': ['Adds a night on the way; the days after move one date on. Or move a stop to another day.', 'Fügt eine Übernachtung unterwegs ein; die Tage danach rücken ein Datum weiter. Oder einen Stopp auf einen anderen Tag legen.'],
  'limit.firstDay': ['Adds nights on the way; we leave earlier, so the ferry keeps its date.', 'Fügt Übernachtungen unterwegs ein; wir fahren früher los, die Fähre behält ihr Datum.'],
  'limit.change': ['Change the limit', 'Limit ändern'],
  'limit.label': ['Warn above', 'Warnung ab'],
  'limit.unit': ['km a day', 'km pro Tag'],
  'limit.field': ['Riding limit per day', 'Fahrlimit pro Tag'],
  'limit.hint': ['Longer days get a warning and an offer to split them. 0 turns the warnings off.', 'Längere Tage bekommen eine Warnung und ein Angebot zum Teilen. 0 schaltet die Warnungen aus.'],
  'limit.days': ['{n} days over {limit} km', '{n} Tage über {limit} km'],
  'limit.oneDay': ['1 day over {limit} km', '1 Tag über {limit} km'],
  'limit.overShort': ['+{km} too long', '+{km} zu lang'],
  'limit.stripTitle': ['Over the riding limit', 'Über dem Fahrlimit'],
  'undo.split': ['Split "{name}" into {n} days', '„{name}“ in {n} Tage geteilt'],
  'split.night': ['Night on the way', 'Übernachtung unterwegs'],
  'split.near': ['Night near {place}', 'Übernachtung bei {place}'],
  // camping
  'pack.cat.camping': ['Camping', 'Camping'],
  'pack.campingOff': ['Camping kit shows up here if campsites lead the vote on where we sleep.', 'Die Camping-Ausrüstung erscheint hier, wenn Campingplätze bei der Abstimmung übers Schlafen vorne liegen.'],
  'pack.toVote': ['To the vote', 'Zur Abstimmung'],

  // main or side quest
  'kind.toMain': ['Make it a main quest', 'Zur Hauptquest machen'],
  'kind.toSide': ['Make it a side quest', 'Zur Sidequest machen'],
  'kind.label': ['Main or side quest', 'Haupt- oder Sidequest'],
  'kind.mainHint': ['Everyone is in, no vote', 'Alle sind dabei, keine Abstimmung'],
  'kind.sideHint': ['The crew votes with "I want this"', 'Die Crew stimmt mit „Will ich sehen“ ab'],
  'undo.toMain': ['{name} is now a main quest', '{name} ist jetzt eine Hauptquest'],
  'undo.toSide': ['{name} is now a side quest', '{name} ist jetzt eine Sidequest'],
  'quest.mainNone': ['No main quests. Make any place a main quest from its card.', 'Keine Hauptquests. Jeder Ort kann über seine Karte zur Hauptquest werden.'],
  // map filter
  'mapf.title': ['What the map shows', 'Was die Karte zeigt'],
  'mapf.main': ['Main quests', 'Hauptquests'],
  'mapf.side': ['Side quests', 'Sidequests'],
  'mapf.idea': ['Ideas', 'Ideen'],
  'mapf.skipped': ['Skipped', 'Gestrichen'],
  'mapf.challenges': ['Challenges', 'Challenges'],
  'mapf.routes': ['Other days', 'Andere Tage'],
  'mapf.tag.all': ['All kinds of places', 'Alle Arten von Orten'],
  'mapf.tag.culture': ['Castles and culture', 'Burgen und Kultur'],
  'mapf.tag.nature': ['Nature and views', 'Natur und Aussicht'],
  'mapf.tag.ride': ['Great roads', 'Tolle Straßen'],
  'mapf.tag.fun': ['Just for fun', 'Zum Spaß'],
  'mapf.tag.food': ['Food and drink', 'Essen und Trinken'],
  'mapf.reset': ['Reset', 'Zurücksetzen'],
  'mapf.button': ['Filter', 'Filter'],
  'mapf.allChallenges': ['All challenges', 'Alle Challenges'],
  // travel info
  'travel.title': ['Travel info for German citizens', 'Reiseinfos für deutsche Staatsangehörige'],
  'travel.checked': ['Checked {when}. Rules change: look at the official pages before the trip.', 'Stand {when}. Regeln ändern sich: vor der Reise die offiziellen Seiten prüfen.'],
  'travel.must': ['Must have', 'Pflicht'],
  'travel.packHint': ['Passport, ETA and papers are on everyone\'s packing list.', 'Reisepass, ETA und Papiere stehen auf der Packliste von allen.'],
  'travel.toPacking': ['Tick them off', 'Abhaken'],
  'travel.sources': ['Official pages:', 'Offizielle Seiten:'],
  'travel.open': ['Travel info: passport, ETA, rules', 'Reiseinfos: Reisepass, ETA, Regeln'],
} as const satisfies Record<string, readonly [string, string]>;

export type Key = keyof typeof dict;
export type TFn = (key: Key, vars?: Record<string, string | number>) => string;

export function makeT(lang: Lang): TFn {
  const i = lang === 'de' ? 1 : 0;
  return (key, vars) => {
    let s: string = dict[key]?.[i] ?? key;
    if (vars) for (const k in vars) s = s.split('{' + k + '}').join(String(vars[k]));
    return s;
  };
}

/** A text in both languages, for things saved in the trip (stop names, day titles). */
export function both(key: Key, vars?: Record<string, string | number>): { en: string; de: string } {
  return { en: makeT('en')(key, vars), de: makeT('de')(key, vars) };
}

export function tx(text: Text | undefined, lang: Lang): string {
  if (text === undefined) return '';
  return typeof text === 'string' ? text : text[lang] ?? text.en;
}

const loc = (lang: Lang) => (lang === 'de' ? 'de-DE' : 'en-GB');

function parseIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function fmtDate(iso: string, lang: Lang, style: 'dow' | 'dm' | 'dmy' | 'long'): string {
  const d = parseIso(iso);
  if (isNaN(d.getTime())) return iso;
  const o: Intl.DateTimeFormatOptions =
    style === 'dow'
      ? { weekday: 'short' }
      : style === 'dm'
        ? { day: 'numeric', month: 'short' }
        : style === 'dmy'
          ? { day: 'numeric', month: 'short', year: 'numeric' }
          : { weekday: 'short', day: 'numeric', month: 'short' };
  return new Intl.DateTimeFormat(loc(lang), o).format(d);
}

export function fmtKm(km: number, lang: Lang, approx = false): string {
  const n = new Intl.NumberFormat(loc(lang), { maximumFractionDigits: 0 }).format(Math.round(km));
  return (approx ? '≈ ' : '') + n + ' km';
}

/** compact: "6:45 h" for a day; long: "55 h 25 min"; hours: "≈ 55 h" for big totals. */
export function fmtDuration(min: number, _lang: Lang, style: 'compact' | 'long' | 'hours' = 'compact'): string {
  if (style === 'hours') return `≈ ${Math.round(min / 60)} h`;
  const total = Math.round(min / 5) * 5;
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  if (style === 'compact') return `${h}:${String(m).padStart(2, '0')} h`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export function fmtNumber(x: number, lang: Lang, digits = 2): string {
  return new Intl.NumberFormat(loc(lang), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(x);
}

/** Riders who have not set a name yet are "Rider 3" in English and "Fahrer 3" in German. */
export function riderName(name: string, lang: Lang): string {
  const m = name.match(/^Rider (\d+)$/);
  return m && lang === 'de' ? `Fahrer ${m[1]}` : name;
}

export function fmtMoney(x: number, currency: Currency, lang: Lang): string {
  const whole = Math.abs(x) >= 100 || Number.isInteger(x);
  return new Intl.NumberFormat(loc(lang), { style: 'currency', currency, maximumFractionDigits: whole ? 0 : 2, minimumFractionDigits: whole ? 0 : 2 }).format(x);
}
