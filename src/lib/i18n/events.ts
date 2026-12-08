import type { Language } from './languages'

type Texts = {
  /** Ready text for the small line above the name; staff can overwrite it. */
  label: { restaurant: string; standalone: string; package: string }
  /** How the guest is asked for the number of places; follows the price choice. */
  question: { person: string; menu: string; free: string }
  perPerson: string
  perMenu: string
  /** The price of a package. */
  forPeople: (count: number) => string
  freeEntry: string
  book: string
  signUp: string
  /** Receipt line of an event with a menu that has no name of its own. */
  menu: string
  courses: (count: number) => string
}

function hodov(count: number): string {
  const rest = count % 100
  if (rest === 1) return 'hod'
  if (rest === 2) return 'hoda'
  return rest === 3 || rest === 4 ? 'hodi' : 'hodov'
}

/** Events on guest pages (#57, #58) and in the preview of the event form. */
export const EVENT_TEXTS: Record<Language, Texts> = {
  sl: {
    label: { restaurant: 'Dogodek', standalone: 'Dogodek', package: 'Paket' },
    question: { person: 'Koliko vas bo?', menu: 'Koliko menijev?', free: 'Koliko vas pride?' },
    perPerson: 'na osebo',
    perMenu: 'na meni',
    forPeople: (count) => `za ${count} ${['', 'osebo', 'osebi', 'osebe', 'osebe'][count] ?? 'oseb'}`,
    freeEntry: 'Vstop prost',
    book: 'Rezervirajte mesto',
    signUp: 'Prijavite se',
    menu: 'Degustacijski meni',
    courses: (count) => `${count} ${hodov(count)}`,
  },
  en: {
    label: { restaurant: 'Event', standalone: 'Event', package: 'Package' },
    question: { person: 'How many people?', menu: 'How many menus?', free: 'How many of you are coming?' },
    perPerson: 'per person',
    perMenu: 'per menu',
    forPeople: (count) => `for ${count} ${count === 1 ? 'person' : 'people'}`,
    freeEntry: 'Free entry',
    book: 'Book a place',
    signUp: 'Sign up',
    menu: 'Tasting menu',
    courses: (count) => `${count} ${count === 1 ? 'course' : 'courses'}`,
  },
  it: {
    label: { restaurant: 'Evento', standalone: 'Evento', package: 'Pacchetto' },
    question: { person: 'Quante persone?', menu: 'Quanti menù?', free: 'In quanti sarete?' },
    perPerson: 'a persona',
    perMenu: 'a menù',
    forPeople: (count) => `per ${count} ${count === 1 ? 'persona' : 'persone'}`,
    freeEntry: 'Ingresso libero',
    book: 'Prenotate un posto',
    signUp: 'Iscrivetevi',
    menu: 'Menù degustazione',
    courses: (count) => `${count} ${count === 1 ? 'portata' : 'portate'}`,
  },
  de: {
    label: { restaurant: 'Veranstaltung', standalone: 'Veranstaltung', package: 'Paket' },
    question: { person: 'Wie viele Personen?', menu: 'Wie viele Menüs?', free: 'Wie viele Personen kommen?' },
    perPerson: 'pro Person',
    perMenu: 'pro Menü',
    forPeople: (count) => `für ${count} ${count === 1 ? 'Person' : 'Personen'}`,
    freeEntry: 'Eintritt frei',
    book: 'Platz buchen',
    signUp: 'Anmelden',
    menu: 'Degustationsmenü',
    courses: (count) => `${count} ${count === 1 ? 'Gang' : 'Gänge'}`,
  },
}
