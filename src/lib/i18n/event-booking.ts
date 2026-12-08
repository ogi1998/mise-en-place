import type { Language } from './languages'

type Step = { title: string; question: string }

type Texts = {
  all_events: string
  no_events: string
  back: string
  picture: (number: number, count: number) => string
  previous: string
  next_picture: string

  places: string
  fewer: string
  more: string
  people: (count: number) => string
  menus: (count: number) => string
  /** 'From 2 to 8 per booking' */
  range: (min: number, max: number) => string
  arrival: Step
  details: Step
  review: Step
  next: string

  signed_in: string
  code_sent: (email: string) => string
  first_name: string
  last_name: string
  email: string
  phone: string
  note: string
  note_hint: string

  total: string
  deadline: (when: string) => string
  pay_until: (date: string) => string
  nothing_to_pay: string
  waiting_info: string
  consent: (restaurant: string) => string
  consent_missing: string

  book: (total: string) => string
  sign_up: string
  join_waiting: string
  sending: string

  full_waiting: string
  full: string
  closed: string
  contact: string
  just_filled: string
  just_filled_no_waiting: string
  only_left: (places: number) => string
  changed: string
  failed: string
}

function slForm(count: number, [one, two, few, many]: [string, string, string, string]): string {
  const rest = count % 100
  if (rest === 1) return one
  if (rest === 2) return two
  return rest === 3 || rest === 4 ? few : many
}

/** Booking an event (#58): the event's page and the list of all events. */
export const EVENT_BOOKING_TEXTS: Record<Language, Texts> = {
  sl: {
    all_events: 'Vsi dogodki',
    no_events: 'Trenutno ni objavljenih dogodkov.',
    back: 'Nazaj',
    picture: (number, count) => `Slika ${number} od ${count}`,
    previous: 'Prejšnja slika',
    next_picture: 'Naslednja slika',
    places: 'Mesta',
    fewer: 'Eno manj',
    more: 'Eno več',
    people: (count) => slForm(count, ['oseba', 'osebi', 'osebe', 'oseb']),
    menus: (count) => slForm(count, ['meni', 'menija', 'meniji', 'menijev']),
    range: (min, max) => (min === max ? `Natanko ${min} na prijavo` : `Od ${min} do ${max} na prijavo`),
    arrival: { title: 'Prihod', question: 'Kdaj pridete?' },
    details: { title: 'Vaši podatki', question: 'Kam pošljemo potrditev?' },
    review: { title: 'Pregled', question: 'Je vse prav?' },
    next: 'Nadaljuj',
    signed_in: 'Prijavljate se kot',
    code_sent: (email) => `Kodo smo poslali na ${email}. Vpišite jo, da zaključite prijavo.`,
    first_name: 'Ime',
    last_name: 'Priimek',
    email: 'E-pošta',
    phone: 'Telefon',
    note: 'Opomba (neobvezno)',
    note_hint: 'Alergije, posebne želje …',
    total: 'Skupaj z DDV',
    deadline: (when) => `Prijave so odprte do: ${when}`,
    pay_until: (date) => `Plačate z bančnim nakazilom. Mesto držimo do: ${date}. Če plačila do takrat ne prejmemo, se mesto sprosti.`,
    nothing_to_pay: 'Plačati vam ni treba ničesar. Mesto je takoj potrjeno.',
    waiting_info: 'Zdaj vam ni treba ničesar plačati. Ko se sprosti mesto za vas, se vam oglasimo.',
    consent: (restaurant) => `Strinjam se, da ${restaurant} moje podatke uporabi za to prijavo.`,
    consent_missing: 'Za prijavo potrebujemo vaše soglasje.',
    book: (total) => `Rezerviraj · ${total}`,
    sign_up: 'Prijavi me',
    join_waiting: 'Na čakalno listo',
    sending: 'Pošiljamo …',
    full_waiting: 'Dogodek je zaseden. Lahko se vpišete na čakalno listo.',
    full: 'Dogodek je zaseden.',
    closed: 'Prijave na ta dogodek so zaključene.',
    contact: 'Za prijavo na ta dogodek se obrnite na restavracijo.',
    just_filled: 'Ta termin se je pravkar zapolnil. Izberite drug termin ali se vpišite na čakalno listo.',
    just_filled_no_waiting: 'Ta termin se je pravkar zapolnil. Izberite drug termin.',
    only_left: (places) => `Medtem so se mesta polnila. Na voljo ${slForm(places, ['je', 'sta', 'so', 'je'])} še: ${places}.`,
    changed: 'Medtem se je nekaj spremenilo. Preverite podatke in poskusite znova.',
    failed: 'Prijava ni uspela. Poskusite znova.',
  },
  en: {
    all_events: 'All events',
    no_events: 'There are no events at the moment.',
    back: 'Back',
    picture: (number, count) => `Picture ${number} of ${count}`,
    previous: 'Previous picture',
    next_picture: 'Next picture',
    places: 'Places',
    fewer: 'One fewer',
    more: 'One more',
    people: (count) => (count === 1 ? 'person' : 'people'),
    menus: (count) => (count === 1 ? 'menu' : 'menus'),
    range: (min, max) => (min === max ? `Exactly ${min} per booking` : `From ${min} to ${max} per booking`),
    arrival: { title: 'Arrival', question: 'When will you come?' },
    details: { title: 'Your details', question: 'Where shall we send the confirmation?' },
    review: { title: 'Summary', question: 'Is everything right?' },
    next: 'Continue',
    signed_in: 'Signing up as',
    code_sent: (email) => `We sent a code to ${email}. Enter it to finish signing up.`,
    first_name: 'First name',
    last_name: 'Last name',
    email: 'Email',
    phone: 'Phone',
    note: 'Note (optional)',
    note_hint: 'Allergies, special wishes …',
    total: 'Total incl. VAT',
    deadline: (when) => `You can sign up until: ${when}`,
    pay_until: (date) => `You pay by bank transfer. We hold the place until: ${date}. If the payment has not arrived by then, the place becomes free again.`,
    nothing_to_pay: 'There is nothing to pay. Your place is confirmed at once.',
    waiting_info: 'There is nothing to pay now. We will contact you when a place becomes free for you.',
    consent: (restaurant) => `I agree that ${restaurant} uses my details for this signup.`,
    consent_missing: 'We need your consent to sign you up.',
    book: (total) => `Book · ${total}`,
    sign_up: 'Sign me up',
    join_waiting: 'Join the waiting list',
    sending: 'Sending …',
    full_waiting: 'The event is full. You can join the waiting list.',
    full: 'The event is full.',
    closed: 'Sign-ups for this event are closed.',
    contact: 'To sign up for this event, please contact the restaurant.',
    just_filled: 'This date has just filled up. Choose another date or join the waiting list.',
    just_filled_no_waiting: 'This date has just filled up. Choose another date.',
    only_left: (places) => `Places were taken in the meantime. Still free: ${places}.`,
    changed: 'Something has changed in the meantime. Please check the details and try again.',
    failed: 'The signup did not work. Please try again.',
  },
  it: {
    all_events: 'Tutti gli eventi',
    no_events: 'Al momento non ci sono eventi.',
    back: 'Indietro',
    picture: (number, count) => `Foto ${number} di ${count}`,
    previous: 'Foto precedente',
    next_picture: 'Foto successiva',
    places: 'Posti',
    fewer: 'Uno in meno',
    more: 'Uno in più',
    people: (count) => (count === 1 ? 'persona' : 'persone'),
    menus: () => 'menù',
    range: (min, max) => (min === max ? `Esattamente ${min} per prenotazione` : `Da ${min} a ${max} per prenotazione`),
    arrival: { title: 'Arrivo', question: 'Quando arrivate?' },
    details: { title: 'I vostri dati', question: 'Dove inviamo la conferma?' },
    review: { title: 'Riepilogo', question: 'È tutto corretto?' },
    next: 'Continua',
    signed_in: 'Vi iscrivete come',
    code_sent: (email) => `Abbiamo inviato un codice a ${email}. Inseritelo per completare l’iscrizione.`,
    first_name: 'Nome',
    last_name: 'Cognome',
    email: 'E-mail',
    phone: 'Telefono',
    note: 'Nota (facoltativa)',
    note_hint: 'Allergie, richieste particolari …',
    total: 'Totale IVA incl.',
    deadline: (when) => `Iscrizioni aperte fino a: ${when}`,
    pay_until: (date) => `Pagate con bonifico. Vi teniamo il posto fino a: ${date}. Se il pagamento non arriva entro quella data, il posto torna disponibile.`,
    nothing_to_pay: 'Non dovete pagare nulla. Il posto è subito confermato.',
    waiting_info: 'Per ora non dovete pagare nulla. Vi contatteremo quando si libera un posto per voi.',
    consent: (restaurant) => `Acconsento che ${restaurant} usi i miei dati per questa iscrizione.`,
    consent_missing: 'Per l’iscrizione ci serve il vostro consenso.',
    book: (total) => `Prenota · ${total}`,
    sign_up: 'Iscrivimi',
    join_waiting: 'Entra in lista d’attesa',
    sending: 'Invio in corso …',
    full_waiting: 'L’evento è al completo. Potete entrare in lista d’attesa.',
    full: 'L’evento è al completo.',
    closed: 'Le iscrizioni a questo evento sono chiuse.',
    contact: 'Per iscrivervi a questo evento contattate il ristorante.',
    just_filled: 'Questa data si è appena riempita. Scegliete un’altra data o entrate in lista d’attesa.',
    just_filled_no_waiting: 'Questa data si è appena riempita. Scegliete un’altra data.',
    only_left: (places) => `Nel frattempo alcuni posti sono stati presi. Ancora liberi: ${places}.`,
    changed: 'Nel frattempo qualcosa è cambiato. Controllate i dati e riprovate.',
    failed: 'L’iscrizione non è riuscita. Riprovate.',
  },
  de: {
    all_events: 'Alle Veranstaltungen',
    no_events: 'Zurzeit gibt es keine Veranstaltungen.',
    back: 'Zurück',
    picture: (number, count) => `Bild ${number} von ${count}`,
    previous: 'Vorheriges Bild',
    next_picture: 'Nächstes Bild',
    places: 'Plätze',
    fewer: 'Einer weniger',
    more: 'Einer mehr',
    people: (count) => (count === 1 ? 'Person' : 'Personen'),
    menus: (count) => (count === 1 ? 'Menü' : 'Menüs'),
    range: (min, max) => (min === max ? `Genau ${min} pro Buchung` : `Von ${min} bis ${max} pro Buchung`),
    arrival: { title: 'Ankunft', question: 'Wann kommen Sie?' },
    details: { title: 'Ihre Angaben', question: 'Wohin senden wir die Bestätigung?' },
    review: { title: 'Übersicht', question: 'Stimmt alles?' },
    next: 'Weiter',
    signed_in: 'Sie melden sich an als',
    code_sent: (email) => `Wir haben einen Code an ${email} gesendet. Geben Sie ihn ein, um die Anmeldung abzuschließen.`,
    first_name: 'Vorname',
    last_name: 'Nachname',
    email: 'E-Mail',
    phone: 'Telefon',
    note: 'Anmerkung (optional)',
    note_hint: 'Allergien, besondere Wünsche …',
    total: 'Gesamt inkl. MwSt.',
    deadline: (when) => `Anmeldung möglich bis: ${when}`,
    pay_until: (date) => `Sie zahlen per Überweisung. Wir halten den Platz frei bis: ${date}. Ist die Zahlung bis dahin nicht eingegangen, wird er wieder frei.`,
    nothing_to_pay: 'Sie müssen nichts bezahlen. Ihr Platz ist sofort bestätigt.',
    waiting_info: 'Jetzt müssen Sie nichts bezahlen. Wir melden uns, sobald ein Platz für Sie frei wird.',
    consent: (restaurant) => `Ich bin einverstanden, dass ${restaurant} meine Angaben für diese Anmeldung verwendet.`,
    consent_missing: 'Für die Anmeldung brauchen wir Ihr Einverständnis.',
    book: (total) => `Buchen · ${total}`,
    sign_up: 'Anmelden',
    join_waiting: 'Auf die Warteliste',
    sending: 'Wird gesendet …',
    full_waiting: 'Die Veranstaltung ist ausgebucht. Sie können sich auf die Warteliste setzen lassen.',
    full: 'Die Veranstaltung ist ausgebucht.',
    closed: 'Die Anmeldung für diese Veranstaltung ist geschlossen.',
    contact: 'Für die Anmeldung zu dieser Veranstaltung wenden Sie sich bitte an das Restaurant.',
    just_filled: 'Dieser Termin ist gerade voll geworden. Wählen Sie einen anderen Termin oder die Warteliste.',
    just_filled_no_waiting: 'Dieser Termin ist gerade voll geworden. Wählen Sie einen anderen Termin.',
    only_left: (places) => `Inzwischen wurden Plätze vergeben. Noch frei: ${places}.`,
    changed: 'Inzwischen hat sich etwas geändert. Bitte prüfen Sie die Angaben und versuchen Sie es noch einmal.',
    failed: 'Die Anmeldung hat nicht geklappt. Bitte versuchen Sie es noch einmal.',
  },
}
