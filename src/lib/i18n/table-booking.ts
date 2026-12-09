import type { BookingView } from '@/services/guest/table/booking-view'
import type { Language } from './languages'

type Step = { title: string; question: string }

type Texts = {
  title: string
  back: string
  next: string

  party: Step
  fewer: string
  more: string
  /** Under the number of guests; the phone number follows. */
  larger: (max: number) => string
  call: string

  date: Step
  today: string
  earlier: string
  later: string
  no_days: string

  time: Step
  lunch: string
  dinner: string
  loading: string
  no_times: string
  day_closed: string
  day_full: string
  /** A private event, which guests don't see. */
  day_event: string
  event: string
  /** Above the event, when it takes the whole day, or only part of it. */
  event_day: string
  event_and_tables: string
  time_taken: string
  off: string
  load_failed: string
  retry: string

  area: Step
  area_hints: { inside: string; terrace: string; any: string }
  any_area: string
  weather: string

  /** Adding a package. */
  package: Step
  just_table: string
  just_table_hint: string
  included: string
  sold_out: string
  package_fewer: string
  package_more: string
  packages: (count: number) => string
  /** When the packages don't cover the whole party. */
  covers: (people: number, party: number) => string
  package_total: string
  package_pay: string
  package_changed: string

  details: Step
  google: string
  google_waiting: string
  or: string
  signed_in: string
  not_you: string
  first_name: string
  last_name: string
  email: string
  phone: string
  dial_code: string
  allergy_question: string
  allergy_hint: string
  yes: string
  no: string
  allergens: string
  allergy_note: string
  allergy_note_hint: string
  allergy_missing: string
  note: string
  note_hint: string
  characters_left: (count: number) => string
  consent: (restaurant: string) => string
  consent_missing: string
  newsletter: string
  hold: string
  book: string
  sending: string

  code: Step
  code_sent: (email: string) => string
  code_label: string
  code_send: string
  code_again: string
  code_resent: string

  summary: string
  not_chosen: string

  error_failed: string
  /** The bot check (#95) didn't work or wasn't passed. */
  error_check: string
  error_network: string
  error_google: string
  error_popup: string
  error_too_many: string
  error_code: string

  /** The private link. */
  view: Record<BookingView['state'], { title: string; text: string }>
  answer_to: (email: string) => string
  number: string
  keep_link: string
  cancel: string
  cancel_question: string
  cancel_paid: string
  paid: string
  cancel_yes: string
  cancel_no: string
  cancelling: string
  cancel_failed: string
  new_booking: string
  to_restaurant: string
}

/** Booking a table (#66): the page with its steps, and the guest's private link to the booking. */
export const TABLE_TEXTS: Record<Language, Texts> = {
  sl: {
    title: 'Rezervacija mize',
    back: 'Nazaj',
    next: 'Nadaljuj',
    party: { title: 'Osebe', question: 'Koliko vas bo?' },
    fewer: 'Ena oseba manj',
    more: 'Ena oseba več',
    larger: (max) => `Vas je več kot ${max}?`,
    call: 'Pokličite nas:',
    date: { title: 'Datum', question: 'Kdaj pridete?' },
    today: 'Danes',
    earlier: 'Prejšnji dnevi',
    later: 'Naslednji dnevi',
    no_days: 'Trenutno ni dni, ki bi jih lahko rezervirali na spletu.',
    time: { title: 'Ura', question: 'Ob kateri uri?' },
    lunch: 'Kosilo',
    dinner: 'Večerja',
    loading: 'Nalagamo proste ure …',
    no_times: 'Ta dan ni več prostih ur. Izberite drug dan.',
    day_closed: 'Ta dan smo zaprti. Izberite drug dan.',
    day_full: 'Ta dan je polno zaseden. Izberite drug dan.',
    day_event: 'Ta dan pripravljamo dogodek, zato miz ne oddajamo.',
    event: 'Dogodek',
    event_day: 'Ta dan pripravljamo dogodek. Mesta rezervirate na strani dogodka.',
    event_and_tables: 'Ta dan pripravljamo tudi dogodek. Mesta zanj rezervirate na strani dogodka, za preostale ure pa lahko rezervirate mizo.',
    time_taken: 'Ta ura ni več na voljo. Izberite drugo uro ali dan.',
    off: 'Spletne rezervacije miz trenutno ne sprejemamo.',
    load_failed: 'Prostih ur ni bilo mogoče naložiti.',
    retry: 'Poskusite znova',
    area: { title: 'Prostor', question: 'Kje želite sedeti?' },
    area_hints: { inside: 'V restavraciji', terrace: 'Na prostem', any: 'Izberemo mi' },
    any_area: 'Vseeno',
    weather: 'Ob slabem vremenu vas posedemo v notranjost.',
    package: { title: 'Paket', question: 'Želite dodati paket?' },
    just_table: 'Samo miza',
    just_table_hint: 'Brez paketa',
    included: 'Vključeno',
    sold_out: 'Ta dan razprodano',
    package_fewer: 'En paket manj',
    package_more: 'En paket več',
    packages: (count) => ['paketov', 'paket', 'paketa', 'paketi', 'paketi'][count] ?? 'paketov',
    covers: (people, party) => `Velja za ${people} od ${party} oseb.`,
    package_total: 'Skupaj z DDV',
    package_pay: 'Zdaj vam ni treba ničesar plačati. Ko restavracija sprejme povpraševanje, dobite podatke za nakazilo po e-pošti. Rezervacija je potrjena, ko je paket plačan.',
    package_changed: 'Ta paket ni več na voljo tako, kot ste ga izbrali. Izberite znova.',
    details: { title: 'Vaši podatki', question: 'Kdo rezervira?' },
    google: 'Nadaljujte z Googlom',
    google_waiting: 'Prijavljamo vas …',
    or: 'ali',
    signed_in: 'Rezervirate kot',
    not_you: 'Niste vi?',
    first_name: 'Ime',
    last_name: 'Priimek',
    email: 'E-pošta',
    phone: 'Telefon (neobvezno)',
    dial_code: 'Klicna koda države',
    allergy_question: 'Ima kdo alergijo ali intoleranco?',
    allergy_hint: 'Samo zdravstvene omejitve.',
    yes: 'Da',
    no: 'Ne',
    allergens: 'Alergeni',
    allergy_note: 'Za koliko oseb in kako resno?',
    allergy_note_hint: 'npr. 1 oseba, huda alergija na oreščke',
    allergy_missing: 'Izberite vsaj en alergen ali napišite, za kaj gre.',
    note: 'Opomba (neobvezno)',
    note_hint: 'npr. vegetarijanska hrana, rojstni dan, otroški stol',
    characters_left: (count) => `Preostali znaki: ${count}`,
    consent: (restaurant) => `Strinjam se, da ${restaurant} moje podatke uporabi za to rezervacijo.`,
    consent_missing: 'Za rezervacijo potrebujemo vaše soglasje.',
    newsletter: 'Želim prejemati e-novice (neobvezno).',
    hold: 'Mizo zadržimo 15 minut po dogovorjeni uri.',
    book: 'Rezerviraj mizo',
    sending: 'Pošiljamo …',
    code: { title: 'Potrditev', question: 'Je to vaš e-naslov?' },
    code_sent: (email) => `Kodo smo poslali na ${email}. Vpišite jo, da pošljete povpraševanje.`,
    code_label: 'Koda iz e-pošte',
    code_send: 'Pošlji povpraševanje',
    code_again: 'Pošlji novo kodo',
    code_resent: 'Poslali smo vam novo kodo.',
    summary: 'Vaša miza',
    not_chosen: 'Še ni izbrano',
    error_failed: 'Nekaj je šlo narobe. Poskusite znova.',
    error_check: 'Varnostno preverjanje ni uspelo. Osvežite stran in poskusite znova.',
    error_network: 'Ni povezave. Preverite internet in poskusite znova.',
    error_google: 'Prijava z Googlom ni uspela. Poskusite znova ali vpišite e-naslov.',
    error_popup: 'Brskalnik je blokiral pojavno okno. Dovolite ga za to stran.',
    error_too_many: 'Preveč poskusov. Počakajte minuto in poskusite znova.',
    error_code: 'Koda ni pravilna ali je potekla.',
    view: {
      requested: { title: 'Prejeli smo vaše povpraševanje', text: 'Miza še ni potrjena. Restavracija bo povpraševanje pregledala in vam odgovorila.' },
      awaiting_payment: { title: 'Sprejeli smo vas, paket še plačajte', text: 'Mizo in paket držimo za vas. Rezervacija bo potrjena, ko prejmemo plačilo.' },
      unpaid: { title: 'Rezervacija ne velja več', text: 'Plačila za paket nismo prejeli pravočasno. Če ste že plačali, se obrnite na restavracijo.' },
      confirmed: { title: 'Vaša miza je potrjena', text: 'Veselimo se vašega obiska.' },
      declined: { title: 'Žal vam mize ne moremo potrditi', text: 'Izberite drug dan ali uro, ali pa nas pokličite.' },
      cancelled: { title: 'Rezervacija je odpovedana', text: 'Miza ni več rezervirana.' },
      over: { title: 'Ta rezervacija je mimo', text: 'Veseli bomo, če nas spet obiščete.' },
    },
    answer_to: (email) => `Odgovor bomo poslali na ${email}.`,
    number: 'Številka',
    keep_link: 'Shranite to povezavo: na njej vidite rezervacijo in jo lahko odpoveste. Ne delite je z drugimi.',
    cancel: 'Odpovej rezervacijo',
    cancel_question: 'Res želite odpovedati rezervacijo? Tega ne morete razveljaviti.',
    cancel_paid: 'Paket je že plačan. Za vračilo denarja se obrnite na restavracijo.',
    paid: 'plačano',
    cancel_yes: 'Da, odpovej',
    cancel_no: 'Ne, obdrži',
    cancelling: 'Odpovedujemo …',
    cancel_failed: 'Odpoved ni uspela. Poskusite znova ali nas pokličite.',
    new_booking: 'Nova rezervacija',
    to_restaurant: 'Na stran restavracije',
  },
  en: {
    title: 'Table booking',
    back: 'Back',
    next: 'Continue',
    party: { title: 'Guests', question: 'How many of you?' },
    fewer: 'One guest fewer',
    more: 'One guest more',
    larger: (max) => `More than ${max} guests?`,
    call: 'Call us on',
    date: { title: 'Date', question: 'When are you coming?' },
    today: 'Today',
    earlier: 'Earlier days',
    later: 'Later days',
    no_days: 'There are no days to book online at the moment.',
    time: { title: 'Time', question: 'What time?' },
    lunch: 'Lunch',
    dinner: 'Dinner',
    loading: 'Loading free times…',
    no_times: 'There are no more free times on this day. Please choose another day.',
    day_closed: 'We are closed on this day. Please choose another day.',
    day_full: 'This day is fully booked. Please choose another day.',
    day_event: 'We are hosting an event on this day, so there are no tables to book.',
    event: 'Event',
    event_day: 'We are hosting an event on this day. Book your places on the event’s page.',
    event_and_tables: 'We are also hosting an event on this day. Book places for it on the event’s page, or a table at one of the other times.',
    time_taken: 'This time is no longer available. Please choose another time or day.',
    off: 'We are not taking table bookings online at the moment.',
    load_failed: 'The free times could not be loaded.',
    retry: 'Try again',
    area: { title: 'Seating', question: 'Where would you like to sit?' },
    area_hints: { inside: 'In the restaurant', terrace: 'Outdoors', any: 'We choose for you' },
    any_area: 'Either',
    weather: 'If the weather turns, we seat you inside.',
    package: { title: 'Package', question: 'Would you like to add a package?' },
    just_table: 'Just a table',
    just_table_hint: 'No package',
    included: 'Included',
    sold_out: 'Sold out on this day',
    package_fewer: 'One package fewer',
    package_more: 'One package more',
    packages: (count) => (count === 1 ? 'package' : 'packages'),
    covers: (people, party) => `Covers ${people} of your ${party} guests.`,
    package_total: 'Total incl. VAT',
    package_pay: 'There is nothing to pay now. Once the restaurant accepts your request, you get the bank transfer details by email. Your booking is confirmed when the package is paid.',
    package_changed: 'This package is no longer available the way you chose it. Please choose again.',
    details: { title: 'Your details', question: 'Who is booking?' },
    google: 'Continue with Google',
    google_waiting: 'Signing you in…',
    or: 'or',
    signed_in: 'Booking as',
    not_you: 'Not you?',
    first_name: 'First name',
    last_name: 'Last name',
    email: 'Email',
    phone: 'Phone (optional)',
    dial_code: 'Country code',
    allergy_question: 'Does anyone have an allergy or intolerance?',
    allergy_hint: 'Medical needs only.',
    yes: 'Yes',
    no: 'No',
    allergens: 'Allergens',
    allergy_note: 'For how many guests, and how serious?',
    allergy_note_hint: 'e.g. 1 guest, severe nut allergy',
    allergy_missing: 'Choose at least one allergen, or tell us what it is.',
    note: 'Note (optional)',
    note_hint: 'e.g. vegetarian food, a birthday, a high chair',
    characters_left: (count) => `Characters left: ${count}`,
    consent: (restaurant) => `I agree that ${restaurant} uses my details for this booking.`,
    consent_missing: 'We need your consent to book.',
    newsletter: 'I would like to receive the newsletter (optional).',
    hold: 'We hold your table for 15 minutes after the booked time.',
    book: 'Book table',
    sending: 'Sending…',
    code: { title: 'Confirm', question: 'Is this your email?' },
    code_sent: (email) => `We sent a code to ${email}. Enter it to send your request.`,
    code_label: 'Code from the email',
    code_send: 'Send request',
    code_again: 'Send a new code',
    code_resent: 'We sent you a new code.',
    summary: 'Your table',
    not_chosen: 'Not chosen yet',
    error_failed: 'Something went wrong. Please try again.',
    error_check: 'The security check didn’t work. Reload the page and try again.',
    error_network: 'No connection. Check your internet and try again.',
    error_google: 'Google sign-in did not work. Try again or enter your email.',
    error_popup: 'Your browser blocked the pop-up. Please allow it for this page.',
    error_too_many: 'Too many attempts. Wait a minute and try again.',
    error_code: 'The code is wrong or has expired.',
    view: {
      requested: { title: 'We received your request', text: 'Your table is not confirmed yet. The restaurant will look at your request and answer you.' },
      awaiting_payment: { title: 'Accepted, please pay for the package', text: 'We are holding the table and the package for you. Your booking is confirmed once we receive the payment.' },
      unpaid: { title: 'Your booking is no longer valid', text: 'We did not receive the payment for the package in time. If you have already paid, please contact the restaurant.' },
      confirmed: { title: 'Your table is confirmed', text: 'We look forward to seeing you.' },
      declined: { title: 'Sorry, we can’t confirm a table', text: 'Please choose another day or time, or call us.' },
      cancelled: { title: 'This booking is cancelled', text: 'The table is no longer booked.' },
      over: { title: 'This booking is in the past', text: 'We would be happy to see you again.' },
    },
    answer_to: (email) => `We will send the answer to ${email}.`,
    number: 'Number',
    keep_link: 'Keep this link: it shows your booking and lets you cancel it. Don’t share it with others.',
    cancel: 'Cancel booking',
    cancel_question: 'Do you really want to cancel? You can’t undo this.',
    cancel_paid: 'The package is already paid. Please contact the restaurant about a refund.',
    paid: 'paid',
    cancel_yes: 'Yes, cancel',
    cancel_no: 'No, keep it',
    cancelling: 'Cancelling…',
    cancel_failed: 'The booking was not cancelled. Try again or call us.',
    new_booking: 'New booking',
    to_restaurant: 'To the restaurant’s page',
  },
  it: {
    title: 'Prenotazione tavolo',
    back: 'Indietro',
    next: 'Continuate',
    party: { title: 'Ospiti', question: 'Quanti sarete?' },
    fewer: 'Un ospite in meno',
    more: 'Un ospite in più',
    larger: (max) => `Siete più di ${max}?`,
    call: 'Chiamateci:',
    date: { title: 'Data', question: 'Quando venite?' },
    today: 'Oggi',
    earlier: 'Giorni precedenti',
    later: 'Giorni successivi',
    no_days: 'Al momento non ci sono giorni prenotabili online.',
    time: { title: 'Ora', question: 'A che ora?' },
    lunch: 'Pranzo',
    dinner: 'Cena',
    loading: 'Carichiamo gli orari liberi…',
    no_times: 'In questo giorno non ci sono più orari liberi. Scegliete un altro giorno.',
    day_closed: 'In questo giorno siamo chiusi. Scegliete un altro giorno.',
    day_full: 'Questo giorno è al completo. Scegliete un altro giorno.',
    day_event: 'In questo giorno ospitiamo un evento, quindi non ci sono tavoli da prenotare.',
    event: 'Evento',
    event_day: 'In questo giorno ospitiamo un evento. Prenotate i posti sulla pagina dell’evento.',
    event_and_tables: 'In questo giorno ospitiamo anche un evento. Prenotate i posti sulla pagina dell’evento, oppure un tavolo negli altri orari.',
    time_taken: 'Questo orario non è più disponibile. Scegliete un altro orario o giorno.',
    off: 'Al momento non accettiamo prenotazioni di tavoli online.',
    load_failed: 'Non è stato possibile caricare gli orari liberi.',
    retry: 'Riprovate',
    area: { title: 'Posto', question: 'Dove desiderate sedervi?' },
    area_hints: { inside: 'Nel ristorante', terrace: 'All’aperto', any: 'Scegliamo noi' },
    any_area: 'Indifferente',
    weather: 'Se il tempo cambia, vi facciamo accomodare all’interno.',
    package: { title: 'Pacchetto', question: 'Volete aggiungere un pacchetto?' },
    just_table: 'Solo il tavolo',
    just_table_hint: 'Senza pacchetto',
    included: 'Incluso',
    sold_out: 'Esaurito in questo giorno',
    package_fewer: 'Un pacchetto in meno',
    package_more: 'Un pacchetto in più',
    packages: (count) => (count === 1 ? 'pacchetto' : 'pacchetti'),
    covers: (people, party) => `Vale per ${people} persone su ${party}.`,
    package_total: 'Totale IVA inclusa',
    package_pay: 'Ora non dovete pagare nulla. Quando il ristorante accetta la richiesta, ricevete via e-mail i dati per il bonifico. La prenotazione è confermata quando il pacchetto è pagato.',
    package_changed: 'Questo pacchetto non è più disponibile come lo avevate scelto. Scegliete di nuovo.',
    details: { title: 'I vostri dati', question: 'Chi prenota?' },
    google: 'Continuate con Google',
    google_waiting: 'Accesso in corso…',
    or: 'oppure',
    signed_in: 'Prenotate come',
    not_you: 'Non siete voi?',
    first_name: 'Nome',
    last_name: 'Cognome',
    email: 'E-mail',
    phone: 'Telefono (facoltativo)',
    dial_code: 'Prefisso internazionale',
    allergy_question: 'Qualcuno ha allergie o intolleranze?',
    allergy_hint: 'Solo esigenze mediche.',
    yes: 'Sì',
    no: 'No',
    allergens: 'Allergeni',
    allergy_note: 'Per quante persone e quanto è grave?',
    allergy_note_hint: 'es. 1 persona, grave allergia alla frutta a guscio',
    allergy_missing: 'Scegliete almeno un allergene o scrivete di che cosa si tratta.',
    note: 'Nota (facoltativa)',
    note_hint: 'es. cucina vegetariana, un compleanno, un seggiolone',
    characters_left: (count) => `Caratteri rimasti: ${count}`,
    consent: (restaurant) => `Acconsento che ${restaurant} usi i miei dati per questa prenotazione.`,
    consent_missing: 'Per la prenotazione ci serve il vostro consenso.',
    newsletter: 'Desidero ricevere la newsletter (facoltativo).',
    hold: 'Teniamo il tavolo per 15 minuti dopo l’orario prenotato.',
    book: 'Prenota il tavolo',
    sending: 'Invio in corso…',
    code: { title: 'Conferma', question: 'È il vostro indirizzo e-mail?' },
    code_sent: (email) => `Abbiamo inviato un codice a ${email}. Inseritelo per inviare la richiesta.`,
    code_label: 'Codice ricevuto via e-mail',
    code_send: 'Invia la richiesta',
    code_again: 'Invia un nuovo codice',
    code_resent: 'Vi abbiamo inviato un nuovo codice.',
    summary: 'Il vostro tavolo',
    not_chosen: 'Non ancora scelto',
    error_failed: 'Qualcosa è andato storto. Riprovate.',
    error_check: 'Il controllo di sicurezza non è riuscito. Ricaricate la pagina e riprovate.',
    error_network: 'Nessuna connessione. Controllate internet e riprovate.',
    error_google: 'L’accesso con Google non è riuscito. Riprovate o inserite la vostra e-mail.',
    error_popup: 'Il browser ha bloccato la finestra. Consentitela per questa pagina.',
    error_too_many: 'Troppi tentativi. Aspettate un minuto e riprovate.',
    error_code: 'Il codice è errato o scaduto.',
    view: {
      requested: { title: 'Abbiamo ricevuto la vostra richiesta', text: 'Il tavolo non è ancora confermato. Il ristorante esaminerà la richiesta e vi risponderà.' },
      awaiting_payment: { title: 'Accettata, ora pagate il pacchetto', text: 'Teniamo per voi il tavolo e il pacchetto. La prenotazione sarà confermata al ricevimento del pagamento.' },
      unpaid: { title: 'La prenotazione non è più valida', text: 'Non abbiamo ricevuto in tempo il pagamento del pacchetto. Se avete già pagato, contattate il ristorante.' },
      confirmed: { title: 'Il vostro tavolo è confermato', text: 'Vi aspettiamo con piacere.' },
      declined: { title: 'Purtroppo non possiamo confermare il tavolo', text: 'Scegliete un altro giorno o orario, oppure chiamateci.' },
      cancelled: { title: 'La prenotazione è annullata', text: 'Il tavolo non è più prenotato.' },
      over: { title: 'Questa prenotazione è passata', text: 'Saremo felici di rivedervi.' },
    },
    answer_to: (email) => `Invieremo la risposta a ${email}.`,
    number: 'Numero',
    keep_link: 'Conservate questo link: mostra la prenotazione e vi permette di annullarla. Non condividetelo con altri.',
    cancel: 'Annulla la prenotazione',
    cancel_question: 'Volete davvero annullare la prenotazione? Non potrete tornare indietro.',
    cancel_paid: 'Il pacchetto è già pagato. Per il rimborso contattate il ristorante.',
    paid: 'pagato',
    cancel_yes: 'Sì, annulla',
    cancel_no: 'No, mantieni',
    cancelling: 'Annullamento in corso…',
    cancel_failed: 'La prenotazione non è stata annullata. Riprovate o chiamateci.',
    new_booking: 'Nuova prenotazione',
    to_restaurant: 'Alla pagina del ristorante',
  },
  de: {
    title: 'Tischreservierung',
    back: 'Zurück',
    next: 'Weiter',
    party: { title: 'Gäste', question: 'Wie viele sind Sie?' },
    fewer: 'Ein Gast weniger',
    more: 'Ein Gast mehr',
    larger: (max) => `Mehr als ${max} Gäste?`,
    call: 'Rufen Sie uns an:',
    date: { title: 'Datum', question: 'Wann kommen Sie?' },
    today: 'Heute',
    earlier: 'Frühere Tage',
    later: 'Spätere Tage',
    no_days: 'Zurzeit gibt es keine Tage, die Sie online reservieren können.',
    time: { title: 'Uhrzeit', question: 'Um wie viel Uhr?' },
    lunch: 'Mittagessen',
    dinner: 'Abendessen',
    loading: 'Freie Zeiten werden geladen …',
    no_times: 'An diesem Tag sind keine Zeiten mehr frei. Bitte wählen Sie einen anderen Tag.',
    day_closed: 'An diesem Tag haben wir geschlossen. Bitte wählen Sie einen anderen Tag.',
    day_full: 'Dieser Tag ist ausgebucht. Bitte wählen Sie einen anderen Tag.',
    day_event: 'An diesem Tag findet bei uns eine Veranstaltung statt, daher vergeben wir keine Tische.',
    event: 'Veranstaltung',
    event_day: 'An diesem Tag findet bei uns eine Veranstaltung statt. Plätze reservieren Sie auf der Seite der Veranstaltung.',
    event_and_tables: 'An diesem Tag findet bei uns auch eine Veranstaltung statt. Plätze dafür reservieren Sie auf ihrer Seite, einen Tisch zu den übrigen Zeiten hier.',
    time_taken: 'Diese Uhrzeit ist nicht mehr verfügbar. Bitte wählen Sie eine andere Zeit oder einen anderen Tag.',
    off: 'Zurzeit nehmen wir online keine Tischreservierungen an.',
    load_failed: 'Die freien Zeiten konnten nicht geladen werden.',
    retry: 'Erneut versuchen',
    area: { title: 'Platz', question: 'Wo möchten Sie sitzen?' },
    area_hints: { inside: 'Im Restaurant', terrace: 'Im Freien', any: 'Wir wählen für Sie' },
    any_area: 'Egal',
    weather: 'Bei schlechtem Wetter bekommen Sie einen Platz im Innenraum.',
    package: { title: 'Paket', question: 'Möchten Sie ein Paket dazubuchen?' },
    just_table: 'Nur ein Tisch',
    just_table_hint: 'Ohne Paket',
    included: 'Enthalten',
    sold_out: 'An diesem Tag ausverkauft',
    package_fewer: 'Ein Paket weniger',
    package_more: 'Ein Paket mehr',
    packages: (count) => (count === 1 ? 'Paket' : 'Pakete'),
    covers: (people, party) => `Gilt für ${people} von ${party} Personen.`,
    package_total: 'Gesamt inkl. MwSt.',
    package_pay: 'Sie müssen jetzt nichts bezahlen. Sobald das Restaurant Ihre Anfrage annimmt, erhalten Sie die Überweisungsdaten per E-Mail. Die Reservierung ist bestätigt, wenn das Paket bezahlt ist.',
    package_changed: 'Dieses Paket ist so nicht mehr verfügbar. Bitte wählen Sie erneut.',
    details: { title: 'Ihre Angaben', question: 'Wer reserviert?' },
    google: 'Weiter mit Google',
    google_waiting: 'Sie werden angemeldet …',
    or: 'oder',
    signed_in: 'Sie reservieren als',
    not_you: 'Nicht Sie?',
    first_name: 'Vorname',
    last_name: 'Nachname',
    email: 'E-Mail',
    phone: 'Telefon (optional)',
    dial_code: 'Landesvorwahl',
    allergy_question: 'Hat jemand eine Allergie oder Unverträglichkeit?',
    allergy_hint: 'Nur medizinische Gründe.',
    yes: 'Ja',
    no: 'Nein',
    allergens: 'Allergene',
    allergy_note: 'Für wie viele Personen und wie schwer?',
    allergy_note_hint: 'z. B. 1 Person, schwere Nussallergie',
    allergy_missing: 'Wählen Sie mindestens ein Allergen oder schreiben Sie uns, worum es geht.',
    note: 'Anmerkung (optional)',
    note_hint: 'z. B. vegetarisches Essen, ein Geburtstag, ein Kinderstuhl',
    characters_left: (count) => `Verbleibende Zeichen: ${count}`,
    consent: (restaurant) => `Ich bin einverstanden, dass ${restaurant} meine Angaben für diese Reservierung verwendet.`,
    consent_missing: 'Für die Reservierung brauchen wir Ihr Einverständnis.',
    newsletter: 'Ich möchte den Newsletter erhalten (optional).',
    hold: 'Wir halten Ihren Tisch 15 Minuten nach der reservierten Zeit frei.',
    book: 'Tisch reservieren',
    sending: 'Wird gesendet …',
    code: { title: 'Bestätigung', question: 'Ist das Ihre E-Mail-Adresse?' },
    code_sent: (email) => `Wir haben einen Code an ${email} gesendet. Geben Sie ihn ein, um Ihre Anfrage zu senden.`,
    code_label: 'Code aus der E-Mail',
    code_send: 'Anfrage senden',
    code_again: 'Neuen Code senden',
    code_resent: 'Wir haben Ihnen einen neuen Code gesendet.',
    summary: 'Ihr Tisch',
    not_chosen: 'Noch nicht gewählt',
    error_failed: 'Etwas ist schiefgelaufen. Bitte versuchen Sie es erneut.',
    error_check: 'Die Sicherheitsprüfung hat nicht funktioniert. Laden Sie die Seite neu und versuchen Sie es erneut.',
    error_network: 'Keine Verbindung. Prüfen Sie Ihr Internet und versuchen Sie es erneut.',
    error_google: 'Die Anmeldung mit Google hat nicht funktioniert. Versuchen Sie es erneut oder geben Sie Ihre E-Mail ein.',
    error_popup: 'Ihr Browser hat das Fenster blockiert. Bitte erlauben Sie es für diese Seite.',
    error_too_many: 'Zu viele Versuche. Warten Sie eine Minute und versuchen Sie es erneut.',
    error_code: 'Der Code ist falsch oder abgelaufen.',
    view: {
      requested: { title: 'Wir haben Ihre Anfrage erhalten', text: 'Ihr Tisch ist noch nicht bestätigt. Das Restaurant prüft Ihre Anfrage und antwortet Ihnen.' },
      awaiting_payment: { title: 'Angenommen, bitte bezahlen Sie das Paket', text: 'Wir halten den Tisch und das Paket für Sie frei. Die Reservierung ist bestätigt, sobald die Zahlung eingegangen ist.' },
      unpaid: { title: 'Ihre Reservierung ist nicht mehr gültig', text: 'Die Zahlung für das Paket ist nicht rechtzeitig eingegangen. Wenn Sie bereits bezahlt haben, wenden Sie sich bitte an das Restaurant.' },
      confirmed: { title: 'Ihr Tisch ist bestätigt', text: 'Wir freuen uns auf Ihren Besuch.' },
      declined: { title: 'Leider können wir Ihnen keinen Tisch bestätigen', text: 'Bitte wählen Sie einen anderen Tag oder eine andere Zeit, oder rufen Sie uns an.' },
      cancelled: { title: 'Die Reservierung ist storniert', text: 'Der Tisch ist nicht mehr reserviert.' },
      over: { title: 'Diese Reservierung ist vorbei', text: 'Wir freuen uns, wenn Sie uns wieder besuchen.' },
    },
    answer_to: (email) => `Wir senden die Antwort an ${email}.`,
    number: 'Nummer',
    keep_link: 'Bewahren Sie diesen Link auf: Er zeigt Ihre Reservierung, und Sie können sie damit stornieren. Geben Sie ihn nicht weiter.',
    cancel: 'Reservierung stornieren',
    cancel_question: 'Möchten Sie wirklich stornieren? Das lässt sich nicht rückgängig machen.',
    cancel_paid: 'Das Paket ist bereits bezahlt. Wegen einer Rückerstattung wenden Sie sich bitte an das Restaurant.',
    paid: 'bezahlt',
    cancel_yes: 'Ja, stornieren',
    cancel_no: 'Nein, behalten',
    cancelling: 'Wird storniert …',
    cancel_failed: 'Die Reservierung wurde nicht storniert. Versuchen Sie es erneut oder rufen Sie uns an.',
    new_booking: 'Neue Reservierung',
    to_restaurant: 'Zur Seite des Restaurants',
  },
}
