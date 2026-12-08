import type { StaffBooking } from '@/services/manager/bookings/types'
import type { Language } from '@/lib/i18n/languages'

/** What staff can set. Arriving today and Returning are computed. */
export const STAFF_TAGS = ['vip', 'allergy', 'business', 'local'] as const
export type StaffTag = (typeof STAFF_TAGS)[number]
export type GuestTag = StaffTag | 'arriving' | 'returning'

/** What staff can edit in the profile, named like the columns of guest_book. */
export type GuestFields = {
  name: string
  email: string | null
  phone: string | null
  country: string | null
  language: Language | null
  favourite_dish: string | null
  favourite_wine: string | null
  seating: string | null
  allergies: string | null
  diet: string | null
  /** 'YYYY-MM-DD' */
  birthday: string | null
  notes: string | null
}

/** A row of guest_book. */
export type BookEntry = GuestFields & {
  id: string
  tags: StaffTag[]
  /** Earlier emails, phones and names; see aliasesFor(). */
  aliases: string[]
}

/** Someone who booked a table, ordered a voucher or signed up, from guest_book_data() in the database. */
export type Contact = {
  id: string
  source: 'booking' | 'voucher' | 'signup'
  /** Every voucher or signup with these details; null for bookings, where `id` is the guest's. */
  records: string[] | null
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
export type Guest = GuestFields & {
  /** Of the guest book entry, or of the first contact. */
  id: string
  /** Every record that is this person, so a link to any of them opens them. */
  ids: string[]
  /** false: known only from bookings, vouchers or signups, so there is nothing to delete. */
  inBook: boolean
  sources: Contact['source'][]
  /** Allergens and diets the guest ticked when booking. */
  ticked: string[]
  /** Noted by staff or ticked by the guest: the Allergy tag is on by itself. */
  hasAllergies: boolean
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

/** The lists in the profile, newest first. */
export type GuestHistory = {
  bookings: ({ id: string; number: string; date: string; start: string; guests: number; status: string; area: string | null; notes: string | null } & Pick<StaffBooking, 'package' | 'package_count' | 'package_cents' | 'paid_at' | 'payment_due_at'>)[]
  vouchers: { id: string; code: string; order_number: string | null; title: string; amount: number | null; status: string; created_at: string }[]
  signups: { id: string; event_id: string; reference: string; event: string; date: string | null; places: number; label: string; tone: 'neutral' | 'ok' | 'wait' | 'seat' | 'info' | 'risk' }[]
}
