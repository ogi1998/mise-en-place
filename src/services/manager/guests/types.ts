import type { Language } from '@/lib/i18n/languages'

/** What staff can set. Arriving today and Returning are computed. */
export const STAFF_TAGS = ['vip', 'allergy', 'business', 'local'] as const
export type StaffTag = (typeof STAFF_TAGS)[number]
export type GuestTag = StaffTag | 'arriving' | 'returning'

/** A row of guest_book. */
export type BookEntry = {
  id: string
  name: string
  email: string | null
  phone: string | null
  country: string | null
  language: Language | null
  tags: StaffTag[]
  notes: string | null
  allergies: string | null
}

/** Someone who booked a table, ordered a voucher or signed up, from guest_book_data() in the database. */
export type Contact = {
  id: string
  source: 'booking' | 'voucher' | 'signup'
  name: string
  email: string | null
  phone: string | null
  language: string | null
  /** Ticked by the guest when booking; also has diets. */
  allergens: string[] | null
  visits: number
  last_visit: string | null
  /** Instant of the earliest coming booking. */
  next_visit: string | null
  /** Has a booking today. */
  today: boolean
  no_shows: number
  loyalty_tier: string | null
  spend: number | null
}

/** One person in the guest list. */
export type Guest = {
  /** Of the guest book entry, or of the first contact. */
  id: string
  /** Every record that is this person, so a link to any of them opens them. */
  ids: string[]
  /** false: known only from bookings, vouchers or signups, so there is nothing to delete. */
  inBook: boolean
  sources: Contact['source'][]
  name: string
  email: string | null
  phone: string | null
  country: string | null
  language: Language | null
  notes: string | null
  /** What staff wrote, otherwise what the guest ticked. */
  allergies: string | null
  staffTags: StaffTag[]
  /** Everything to show, computed ones included. */
  tags: GuestTag[]
  visits: number
  lastVisit: string | null
  nextVisit: string | null
  isToday: boolean
  noShows: number
  /** Hidden, see isFieldEnabled('loyalty_and_spend'). */
  loyaltyTier: string | null
  spend: number
}
