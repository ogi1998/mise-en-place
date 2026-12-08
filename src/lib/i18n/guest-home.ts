import type { Language } from './languages'

type Texts = {
  choose: string
  events: string
  /** Shown instead of the number of places. */
  full: string
  closed: string
  left: (places: number) => string
  book_table: string
  vouchers: string
  directions: string
  hours: string
  hours_closed: string
  /** The other season starts after this day. */
  hours_until: (date: string) => string
  /** Title above holidays and closed dates. */
  hours_exceptions: string
  to_light: string
  to_dark: string
}

/** Slovenian has four forms: 1, 2, 3–4, and everything else. */
function slPlaces(count: number): string {
  const rest = count % 100
  if (rest === 1) return 'prosto mesto'
  if (rest === 2) return 'prosti mesti'
  return rest === 3 || rest === 4 ? 'prosta mesta' : 'prostih mest'
}

export const GUEST_HOME_TEXTS: Record<Language, Texts> = {
  sl: {
    choose: 'Izberite doživetje',
    events: 'Dogodki',
    full: 'Razprodano',
    closed: 'Prijave so zaključene',
    left: (places) => `Še ${places} ${slPlaces(places)}`,
    book_table: 'Rezervirajte mizo',
    vouchers: 'Darilni boni',
    directions: 'Navodila za pot',
    hours: 'Odpiralni čas',
    hours_closed: 'Zaprto',
    hours_until: (date) => `Velja do ${date}`,
    hours_exceptions: 'Prihodnje posebnosti',
    to_light: 'Svetel prikaz',
    to_dark: 'Temen prikaz',
  },
  en: {
    choose: 'Choose an experience',
    events: 'Events',
    full: 'Fully booked',
    closed: 'Sign-ups are closed',
    left: (places) => `${places} ${places === 1 ? 'place' : 'places'} left`,
    book_table: 'Book a table',
    vouchers: 'Gift vouchers',
    directions: 'Get directions',
    hours: 'Opening hours',
    hours_closed: 'Closed',
    hours_until: (date) => `Until ${date}`,
    hours_exceptions: 'Coming up',
    to_light: 'Light mode',
    to_dark: 'Dark mode',
  },
  it: {
    choose: 'Scegliete un’esperienza',
    events: 'Eventi',
    full: 'Al completo',
    closed: 'Le iscrizioni sono chiuse',
    left: (places) => (places === 1 ? 'Ancora 1 posto libero' : `Ancora ${places} posti liberi`),
    book_table: 'Prenotate un tavolo',
    vouchers: 'Buoni regalo',
    directions: 'Indicazioni stradali',
    hours: 'Orari di apertura',
    hours_closed: 'Chiuso',
    hours_until: (date) => `Validi fino al ${date}`,
    hours_exceptions: 'Prossime variazioni',
    to_light: 'Tema chiaro',
    to_dark: 'Tema scuro',
  },
  de: {
    choose: 'Wählen Sie ein Erlebnis',
    events: 'Veranstaltungen',
    full: 'Ausgebucht',
    closed: 'Die Anmeldung ist geschlossen',
    left: (places) => `Noch ${places} ${places === 1 ? 'freier Platz' : 'freie Plätze'}`,
    book_table: 'Tisch reservieren',
    vouchers: 'Geschenkgutscheine',
    directions: 'Wegbeschreibung',
    hours: 'Öffnungszeiten',
    hours_closed: 'Geschlossen',
    hours_until: (date) => `Gültig bis ${date}`,
    hours_exceptions: 'Demnächst abweichend',
    to_light: 'Helle Ansicht',
    to_dark: 'Dunkle Ansicht',
  },
}
