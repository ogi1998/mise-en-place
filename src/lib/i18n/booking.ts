import type { AreaWish } from '@/lib/bookings'
import type { Language } from './languages'

/** Words about bookings that the booking page, emails and the guest's data document share. */
export type BookingTexts = {
  /** The word after the number: 2 → 'guests' */
  guests: (n: number) => string
  areas: Record<AreaWish, string>
  /** Keys are what the database stores. Guests can't tick these any more (#66); older bookings have them. */
  dietary_labels: Record<string, string>
  allergen_labels: Record<string, string>
}

const sl: BookingTexts = {
  guests: (n) => {
    const rest = n % 100
    if (rest === 1) return 'gost'
    if (rest === 2) return 'gosta'
    if (rest === 3 || rest === 4) return 'gostje'
    return 'gostov'
  },
  areas: { inside: 'Notranjost', terrace: 'Terasa' },
  dietary_labels: {
    Vegetarian: 'Vegetarijansko', Vegan: 'Vegansko', Pescatarian: 'Pesketarijansko', Halal: 'Halal', Kosher: 'Košer',
  },
  allergen_labels: {
    Gluten: 'Gluten', Crustaceans: 'Raki', Eggs: 'Jajca', Fish: 'Ribe', Peanuts: 'Arašidi', Soybeans: 'Soja',
    'Milk/Lactose': 'Mleko/laktoza', 'Tree nuts': 'Oreščki', Celery: 'Zelena', Mustard: 'Gorčica',
    Sesame: 'Sezam', Sulphites: 'Žveplov dioksid in sulfiti', Lupin: 'Volčji bob', Molluscs: 'Mehkužci',
  },
}

const en: BookingTexts = {
  guests: (n) => (n === 1 ? 'guest' : 'guests'),
  areas: { inside: 'Inside', terrace: 'Terrace' },
  dietary_labels: {
    Vegetarian: 'Vegetarian', Vegan: 'Vegan', Pescatarian: 'Pescatarian', Halal: 'Halal', Kosher: 'Kosher',
  },
  allergen_labels: {
    Gluten: 'Gluten', Crustaceans: 'Crustaceans', Eggs: 'Eggs', Fish: 'Fish', Peanuts: 'Peanuts', Soybeans: 'Soybeans',
    'Milk/Lactose': 'Milk/lactose', 'Tree nuts': 'Tree nuts', Celery: 'Celery', Mustard: 'Mustard',
    Sesame: 'Sesame', Sulphites: 'Sulphites', Lupin: 'Lupin', Molluscs: 'Molluscs',
  },
}

const it: BookingTexts = {
  guests: (n) => (n === 1 ? 'ospite' : 'ospiti'),
  areas: { inside: 'Interno', terrace: 'Terrazza' },
  dietary_labels: {
    Vegetarian: 'Vegetariano', Vegan: 'Vegano', Pescatarian: 'Pescetariano', Halal: 'Halal', Kosher: 'Kosher',
  },
  allergen_labels: {
    Gluten: 'Glutine', Crustaceans: 'Crostacei', Eggs: 'Uova', Fish: 'Pesce', Peanuts: 'Arachidi', Soybeans: 'Soia',
    'Milk/Lactose': 'Latte/lattosio', 'Tree nuts': 'Frutta a guscio', Celery: 'Sedano', Mustard: 'Senape',
    Sesame: 'Sesamo', Sulphites: 'Solfiti', Lupin: 'Lupini', Molluscs: 'Molluschi',
  },
}

const de: BookingTexts = {
  guests: (n) => (n === 1 ? 'Gast' : 'Gäste'),
  areas: { inside: 'Innen', terrace: 'Terrasse' },
  dietary_labels: {
    Vegetarian: 'Vegetarisch', Vegan: 'Vegan', Pescatarian: 'Pescetarisch', Halal: 'Halal', Kosher: 'Koscher',
  },
  allergen_labels: {
    Gluten: 'Gluten', Crustaceans: 'Krebstiere', Eggs: 'Eier', Fish: 'Fisch', Peanuts: 'Erdnüsse', Soybeans: 'Soja',
    'Milk/Lactose': 'Milch/Laktose', 'Tree nuts': 'Schalenfrüchte', Celery: 'Sellerie', Mustard: 'Senf',
    Sesame: 'Sesam', Sulphites: 'Sulfite', Lupin: 'Lupinen', Molluscs: 'Weichtiere',
  },
}

export const BOOKING_TEXTS: Record<Language, BookingTexts> = { sl, en, it, de }
