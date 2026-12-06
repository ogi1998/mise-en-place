import type { Language } from './languages'

/** Texts of the table booking page. */
export type BookingTexts = {
  step_party: string
  step_datetime: string
  step_you: string
  step_details: string
  step_confirm_label: string
  step_done: string

  reserve_table: string
  continue: string
  back: string
  optional: string
  /** The word after the number: 2 → 'guests' */
  guests: (n: number) => string
  preferred_area: string

  events_title: string
  events_book: string
  events_seats: (n: number) => string

  party_title: string
  party_subtitle: string

  date_title: string
  date_label: string
  date_select_placeholder: string
  date_loading: string
  date_closed: string
  date_no_slots: string
  date_available_times: string

  lookup_title: string
  lookup_google: string
  lookup_signing_in: string
  lookup_or: string
  lookup_email_label: string
  lookup_email_placeholder: string

  details_title: string
  details_first_name: string
  details_last_name: string
  details_email: string
  details_phone: string
  details_notes: string
  details_dietary: string
  details_allergens: string
  details_allergens_note: string
  /** Keys are what the database stores. */
  dietary_labels: Record<string, string>
  allergen_labels: Record<string, string>
  details_sending: string
  details_send_code: string

  otp_title: string
  otp_sent_to: string
  otp_code_label: string
  otp_confirming: string
  otp_confirm: string
  otp_wrong_email: string

  received_title: string
  received_subtitle: string
  received_name: string
  received_date: string
  received_time: string
  received_guests: string
  received_requests: string
  received_footer: (email: string) => string

  error_required: string
  error_email: string
  error_phone: string
  error_generic: string
  error_network: string
  error_slot_taken: string
  error_slots: string
  error_google: string
  error_popup: string
  error_too_many: string
  error_code: string
}

const sl: BookingTexts = {
  step_party: 'Gostje',
  step_datetime: 'Termin',
  step_you: 'Vi',
  step_details: 'Podatki',
  step_confirm_label: 'Potrditev',
  step_done: 'Končano',
  reserve_table: 'Rezervirajte mizo',
  continue: 'Nadaljuj',
  back: 'Nazaj',
  optional: 'neobvezno',
  guests: (n) => {
    const rest = n % 100
    if (rest === 1) return 'gost'
    if (rest === 2) return 'gosta'
    if (rest === 3 || rest === 4) return 'gostje'
    return 'gostov'
  },
  preferred_area: 'Želeni prostor',
  events_title: 'Prihajajoči dogodki',
  events_book: 'Rezerviraj',
  events_seats: (n) => `št. mest: ${n}`,
  party_title: 'Koliko vas bo?',
  party_subtitle: 'Izberite število gostov in želeni prostor.',
  date_title: 'Izberite datum in uro',
  date_label: 'Datum',
  date_select_placeholder: 'Izberite datum',
  date_loading: 'Nalagamo proste termine …',
  date_closed: 'Restavracija je ta dan zaprta.',
  date_no_slots: 'Za ta datum ni prostih terminov.',
  date_available_times: 'Prosti termini',
  lookup_title: 'Kdo rezervira?',
  lookup_google: 'Nadaljuj z Googlom',
  lookup_signing_in: 'Prijavljamo vas …',
  lookup_or: 'ali',
  lookup_email_label: 'E-poštni naslov',
  lookup_email_placeholder: 'ime@primer.si',
  details_title: 'Vaši podatki',
  details_first_name: 'Ime',
  details_last_name: 'Priimek',
  details_email: 'E-pošta',
  details_phone: 'Telefon',
  details_notes: 'Posebne želje',
  details_dietary: 'Način prehranjevanja',
  details_allergens: 'Alergije in intolerance',
  details_allergens_note: 'Označite samo, če imate potrjeno alergijo ali intoleranco.',
  dietary_labels: {
    Vegetarian: 'Vegetarijansko', Vegan: 'Vegansko', Pescatarian: 'Pesketarijansko', Halal: 'Halal', Kosher: 'Košer',
  },
  allergen_labels: {
    Gluten: 'Gluten', Crustaceans: 'Raki', Eggs: 'Jajca', Fish: 'Ribe', Peanuts: 'Arašidi', Soybeans: 'Soja',
    'Milk/Lactose': 'Mleko/laktoza', 'Tree nuts': 'Oreščki', Celery: 'Zelena', Mustard: 'Gorčica',
    Sesame: 'Sezam', Sulphites: 'Žveplov dioksid in sulfiti', Lupin: 'Volčji bob', Molluscs: 'Mehkužci',
  },
  details_sending: 'Pošiljamo …',
  details_send_code: 'Pošlji potrditveno kodo',
  otp_title: 'Potrdite svoj e-naslov',
  otp_sent_to: 'Poslali smo vam 8-mestno kodo na',
  otp_code_label: 'Potrditvena koda',
  otp_confirming: 'Pošiljamo …',
  otp_confirm: 'Pošlji rezervacijo',
  otp_wrong_email: 'Napačen e-naslov? Vrnite se in ga popravite.',
  received_title: 'Prejeli smo vašo rezervacijo',
  received_subtitle: 'Restavracija jo bo pregledala in se vam oglasila.',
  received_name: 'Ime',
  received_date: 'Datum',
  received_time: 'Ura',
  received_guests: 'Število gostov',
  received_requests: 'Želje',
  received_footer: (email) => `Podatke o rezervaciji smo poslali na ${email}. Termin še ni potrjen.`,
  error_required: 'Obvezno polje',
  error_email: 'Vnesite veljaven e-poštni naslov.',
  error_phone: 'Vnesite veljavno telefonsko številko.',
  error_generic: 'Nekaj je šlo narobe. Poskusite znova.',
  error_network: 'Ni povezave. Preverite internet in poskusite znova.',
  error_slot_taken: 'Ta termin ni več na voljo. Izberite drugo uro ali dan.',
  error_slots: 'Prostih terminov ni bilo mogoče naložiti. Poskusite znova.',
  error_google: 'Prijava z Googlom ni uspela. Poskusite znova ali vnesite e-naslov.',
  error_popup: 'Brskalnik je blokiral pojavno okno. Dovolite ga za to stran.',
  error_too_many: 'Preveč poskusov. Počakajte minuto in poskusite znova.',
  error_code: 'Koda ni pravilna ali je potekla.',
}

const en: BookingTexts = {
  step_party: 'Guests',
  step_datetime: 'Date & time',
  step_you: 'You',
  step_details: 'Details',
  step_confirm_label: 'Confirm',
  step_done: 'Done',
  reserve_table: 'Reserve a table',
  continue: 'Continue',
  back: 'Back',
  optional: 'optional',
  guests: (n) => (n === 1 ? 'guest' : 'guests'),
  preferred_area: 'Preferred area',
  events_title: 'Upcoming events',
  events_book: 'Book',
  events_seats: (n) => `${n} seats`,
  party_title: 'How many guests?',
  party_subtitle: 'Select your party size and preferred area.',
  date_title: 'Pick a date and time',
  date_label: 'Date',
  date_select_placeholder: 'Select a date',
  date_loading: 'Loading available times…',
  date_closed: 'The restaurant is closed on this date.',
  date_no_slots: 'No times available on this date.',
  date_available_times: 'Available times',
  lookup_title: 'Who is booking?',
  lookup_google: 'Continue with Google',
  lookup_signing_in: 'Signing in…',
  lookup_or: 'or',
  lookup_email_label: 'Email address',
  lookup_email_placeholder: 'name@example.com',
  details_title: 'Your details',
  details_first_name: 'First name',
  details_last_name: 'Last name',
  details_email: 'Email',
  details_phone: 'Phone',
  details_notes: 'Special requests',
  details_dietary: 'Dietary preferences',
  details_allergens: 'Allergies and intolerances',
  details_allergens_note: 'Only tick if you have a diagnosed allergy or intolerance.',
  dietary_labels: {
    Vegetarian: 'Vegetarian', Vegan: 'Vegan', Pescatarian: 'Pescatarian', Halal: 'Halal', Kosher: 'Kosher',
  },
  allergen_labels: {
    Gluten: 'Gluten', Crustaceans: 'Crustaceans', Eggs: 'Eggs', Fish: 'Fish', Peanuts: 'Peanuts', Soybeans: 'Soybeans',
    'Milk/Lactose': 'Milk/lactose', 'Tree nuts': 'Tree nuts', Celery: 'Celery', Mustard: 'Mustard',
    Sesame: 'Sesame', Sulphites: 'Sulphites', Lupin: 'Lupin', Molluscs: 'Molluscs',
  },
  details_sending: 'Sending…',
  details_send_code: 'Send confirmation code',
  otp_title: 'Confirm your email',
  otp_sent_to: 'We sent an 8-digit code to',
  otp_code_label: 'Confirmation code',
  otp_confirming: 'Sending…',
  otp_confirm: 'Send booking',
  otp_wrong_email: 'Wrong email? Go back to change it.',
  received_title: 'We received your booking request',
  received_subtitle: 'The restaurant will review it and get back to you.',
  received_name: 'Name',
  received_date: 'Date',
  received_time: 'Time',
  received_guests: 'Guests',
  received_requests: 'Requests',
  received_footer: (email) => `We sent the details to ${email}. Your table is not confirmed yet.`,
  error_required: 'Required',
  error_email: 'Enter a valid email address.',
  error_phone: 'Enter a valid phone number.',
  error_generic: 'Something went wrong. Please try again.',
  error_network: 'No connection. Check your internet and try again.',
  error_slot_taken: 'This time is no longer available. Please choose another time or day.',
  error_slots: 'Available times could not be loaded. Please try again.',
  error_google: 'Google sign-in did not work. Try again or enter your email.',
  error_popup: 'Your browser blocked the pop-up. Please allow it for this page.',
  error_too_many: 'Too many attempts. Wait a minute and try again.',
  error_code: 'The code is wrong or has expired.',
}

const it: BookingTexts = {
  step_party: 'Ospiti',
  step_datetime: 'Data e ora',
  step_you: 'Voi',
  step_details: 'Dati',
  step_confirm_label: 'Conferma',
  step_done: 'Fatto',
  reserve_table: 'Prenotate un tavolo',
  continue: 'Continua',
  back: 'Indietro',
  optional: 'facoltativo',
  guests: (n) => (n === 1 ? 'ospite' : 'ospiti'),
  preferred_area: 'Area preferita',
  events_title: 'Prossimi eventi',
  events_book: 'Prenota',
  events_seats: (n) => (n === 1 ? '1 posto' : `${n} posti`),
  party_title: 'In quanti siete?',
  party_subtitle: 'Scegliete il numero di ospiti e l’area preferita.',
  date_title: 'Scegliete data e ora',
  date_label: 'Data',
  date_select_placeholder: 'Scegliete una data',
  date_loading: 'Caricamento degli orari…',
  date_closed: 'Il ristorante è chiuso in questa data.',
  date_no_slots: 'Nessun orario disponibile in questa data.',
  date_available_times: 'Orari disponibili',
  lookup_title: 'Chi prenota?',
  lookup_google: 'Continua con Google',
  lookup_signing_in: 'Accesso in corso…',
  lookup_or: 'oppure',
  lookup_email_label: 'Indirizzo e-mail',
  lookup_email_placeholder: 'nome@esempio.it',
  details_title: 'I vostri dati',
  details_first_name: 'Nome',
  details_last_name: 'Cognome',
  details_email: 'E-mail',
  details_phone: 'Telefono',
  details_notes: 'Richieste particolari',
  details_dietary: 'Preferenze alimentari',
  details_allergens: 'Allergie e intolleranze',
  details_allergens_note: 'Selezionate solo in caso di allergia o intolleranza diagnosticata.',
  dietary_labels: {
    Vegetarian: 'Vegetariano', Vegan: 'Vegano', Pescatarian: 'Pescetariano', Halal: 'Halal', Kosher: 'Kosher',
  },
  allergen_labels: {
    Gluten: 'Glutine', Crustaceans: 'Crostacei', Eggs: 'Uova', Fish: 'Pesce', Peanuts: 'Arachidi', Soybeans: 'Soia',
    'Milk/Lactose': 'Latte/lattosio', 'Tree nuts': 'Frutta a guscio', Celery: 'Sedano', Mustard: 'Senape',
    Sesame: 'Sesamo', Sulphites: 'Solfiti', Lupin: 'Lupini', Molluscs: 'Molluschi',
  },
  details_sending: 'Invio in corso…',
  details_send_code: 'Invia il codice di conferma',
  otp_title: 'Confermate il vostro indirizzo e-mail',
  otp_sent_to: 'Abbiamo inviato un codice di 8 cifre a',
  otp_code_label: 'Codice di conferma',
  otp_confirming: 'Invio in corso…',
  otp_confirm: 'Invia la prenotazione',
  otp_wrong_email: 'Indirizzo sbagliato? Tornate indietro per correggerlo.',
  received_title: 'Abbiamo ricevuto la vostra richiesta',
  received_subtitle: 'Il ristorante la esaminerà e vi risponderà.',
  received_name: 'Nome',
  received_date: 'Data',
  received_time: 'Ora',
  received_guests: 'Ospiti',
  received_requests: 'Richieste',
  received_footer: (email) => `Abbiamo inviato i dettagli a ${email}. Il tavolo non è ancora confermato.`,
  error_required: 'Campo obbligatorio',
  error_email: 'Inserite un indirizzo e-mail valido.',
  error_phone: 'Inserite un numero di telefono valido.',
  error_generic: 'Qualcosa è andato storto. Riprovate.',
  error_network: 'Nessuna connessione. Controllate internet e riprovate.',
  error_slot_taken: 'Questo orario non è più disponibile. Scegliete un altro orario o giorno.',
  error_slots: 'Non è stato possibile caricare gli orari. Riprovate.',
  error_google: 'L’accesso con Google non è riuscito. Riprovate o inserite l’e-mail.',
  error_popup: 'Il browser ha bloccato la finestra pop-up. Consentitela per questa pagina.',
  error_too_many: 'Troppi tentativi. Attendete un minuto e riprovate.',
  error_code: 'Il codice è errato o scaduto.',
}

const de: BookingTexts = {
  step_party: 'Gäste',
  step_datetime: 'Datum & Zeit',
  step_you: 'Sie',
  step_details: 'Angaben',
  step_confirm_label: 'Bestätigen',
  step_done: 'Fertig',
  reserve_table: 'Tisch reservieren',
  continue: 'Weiter',
  back: 'Zurück',
  optional: 'optional',
  guests: (n) => (n === 1 ? 'Gast' : 'Gäste'),
  preferred_area: 'Bevorzugter Bereich',
  events_title: 'Kommende Veranstaltungen',
  events_book: 'Buchen',
  events_seats: (n) => (n === 1 ? '1 Platz' : `${n} Plätze`),
  party_title: 'Wie viele Gäste?',
  party_subtitle: 'Wählen Sie die Anzahl der Gäste und den gewünschten Bereich.',
  date_title: 'Datum und Uhrzeit wählen',
  date_label: 'Datum',
  date_select_placeholder: 'Datum wählen',
  date_loading: 'Freie Zeiten werden geladen …',
  date_closed: 'Das Restaurant ist an diesem Tag geschlossen.',
  date_no_slots: 'An diesem Tag sind keine Zeiten frei.',
  date_available_times: 'Freie Zeiten',
  lookup_title: 'Wer reserviert?',
  lookup_google: 'Mit Google fortfahren',
  lookup_signing_in: 'Sie werden angemeldet …',
  lookup_or: 'oder',
  lookup_email_label: 'E-Mail-Adresse',
  lookup_email_placeholder: 'name@beispiel.de',
  details_title: 'Ihre Angaben',
  details_first_name: 'Vorname',
  details_last_name: 'Nachname',
  details_email: 'E-Mail',
  details_phone: 'Telefon',
  details_notes: 'Besondere Wünsche',
  details_dietary: 'Ernährungsweise',
  details_allergens: 'Allergien und Unverträglichkeiten',
  details_allergens_note: 'Bitte nur bei einer festgestellten Allergie oder Unverträglichkeit ankreuzen.',
  dietary_labels: {
    Vegetarian: 'Vegetarisch', Vegan: 'Vegan', Pescatarian: 'Pescetarisch', Halal: 'Halal', Kosher: 'Koscher',
  },
  allergen_labels: {
    Gluten: 'Gluten', Crustaceans: 'Krebstiere', Eggs: 'Eier', Fish: 'Fisch', Peanuts: 'Erdnüsse', Soybeans: 'Soja',
    'Milk/Lactose': 'Milch/Laktose', 'Tree nuts': 'Schalenfrüchte', Celery: 'Sellerie', Mustard: 'Senf',
    Sesame: 'Sesam', Sulphites: 'Sulfite', Lupin: 'Lupinen', Molluscs: 'Weichtiere',
  },
  details_sending: 'Wird gesendet …',
  details_send_code: 'Bestätigungscode senden',
  otp_title: 'E-Mail-Adresse bestätigen',
  otp_sent_to: 'Wir haben einen 8-stelligen Code gesendet an',
  otp_code_label: 'Bestätigungscode',
  otp_confirming: 'Wird gesendet …',
  otp_confirm: 'Reservierung senden',
  otp_wrong_email: 'Falsche E-Mail-Adresse? Gehen Sie zurück und ändern Sie sie.',
  received_title: 'Wir haben Ihre Anfrage erhalten',
  received_subtitle: 'Das Restaurant prüft sie und meldet sich bei Ihnen.',
  received_name: 'Name',
  received_date: 'Datum',
  received_time: 'Uhrzeit',
  received_guests: 'Gäste',
  received_requests: 'Wünsche',
  received_footer: (email) => `Wir haben die Angaben an ${email} gesendet. Ihr Tisch ist noch nicht bestätigt.`,
  error_required: 'Pflichtfeld',
  error_email: 'Geben Sie eine gültige E-Mail-Adresse ein.',
  error_phone: 'Geben Sie eine gültige Telefonnummer ein.',
  error_generic: 'Etwas ist schiefgelaufen. Bitte versuchen Sie es erneut.',
  error_network: 'Keine Verbindung. Prüfen Sie Ihr Internet und versuchen Sie es erneut.',
  error_slot_taken: 'Diese Zeit ist nicht mehr frei. Bitte wählen Sie eine andere Zeit oder einen anderen Tag.',
  error_slots: 'Die freien Zeiten konnten nicht geladen werden. Bitte versuchen Sie es erneut.',
  error_google: 'Die Anmeldung mit Google hat nicht geklappt. Versuchen Sie es erneut oder geben Sie Ihre E-Mail-Adresse ein.',
  error_popup: 'Ihr Browser hat das Pop-up-Fenster blockiert. Bitte erlauben Sie es für diese Seite.',
  error_too_many: 'Zu viele Versuche. Warten Sie eine Minute und versuchen Sie es erneut.',
  error_code: 'Der Code ist falsch oder abgelaufen.',
}

export const BOOKING_TEXTS: Record<Language, BookingTexts> = { sl, en, it, de }
