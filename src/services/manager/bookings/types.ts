import type { AreaWish } from '@/lib/bookings'
import type { BookingSource, BookingStatus } from '@/types/database'

/** What the booking window needs, on every screen that opens it. */
export type StaffBooking = {
  id: string
  /** R-2026-0007 */
  booking_number: string
  status: BookingStatus
  /** Where Undo goes back to. */
  previous_status: BookingStatus | null
  party_size: number
  start_time: string
  end_time: string
  notes: string | null
  internal_notes: string | null
  is_delayed: boolean
  spend_amount: number | null
  allergens: string[] | null
  /** Allergies and occasion as staff typed them (#76). */
  allergy_note: string | null
  occasion: string | null
  /** Free text, not tied to a table; see isAtTable(). */
  table_note: string | null
  /** null = no preference */
  area_wish: AreaWish | null
  /** Staff added it although the day was full. */
  over_limit: boolean
  /** Packages the guest added (#59): how many, what they cost together, and which. */
  package_count: number | null
  package_cents: number | null
  paid_at: string | null
  /** The last moment to pay, while the booking waits for it. */
  payment_due_at: string | null
  package: { name: string } | null
  /** The guest was erased (#61). */
  erased_at: string | null
  /** Sent back with changes, so nobody overwrites what someone else changed meanwhile (#77). */
  updated_at: string
  guest_id: string | null
  guests: {
    first_name: string
    last_name: string
    email: string | null
    phone: string | null
  } | null
}

export const STAFF_BOOKING_COLUMNS =
  'id, booking_number, status, previous_status, party_size, start_time, end_time, notes, internal_notes, is_delayed, spend_amount, allergens, allergy_note, occasion, table_note, area_wish, over_limit, erased_at, updated_at, guest_id, package_count, package_cents, paid_at, payment_due_at, package:events(name), guests(first_name, last_name, email, phone)'

/** What the routes that change a booking answer with. */
export const BOOKING_CHANGE_COLUMNS =
  'id, status, previous_status, party_size, start_time, end_time, notes, internal_notes, is_delayed, spend_amount, allergy_note, occasion, table_note, area_wish, over_limit, package_cents, paid_at, payment_due_at, updated_at, guest_id, guests(first_name, last_name, email, phone)'
export type BookingChange = Pick<
  StaffBooking,
  | 'id' | 'status' | 'previous_status' | 'party_size' | 'start_time' | 'end_time' | 'notes' | 'internal_notes' | 'is_delayed' | 'spend_amount' | 'allergy_note' | 'occasion'
  | 'table_note' | 'area_wish' | 'over_limit' | 'package_cents' | 'paid_at' | 'payment_due_at' | 'updated_at' | 'guest_id' | 'guests'
>

/** An online request nobody has answered yet. */
export type BookingRequest = StaffBooking & { booking_date: string; created_at: string }

export type BookingListItem = StaffBooking & {
  source: BookingSource
  booking_date: string
  service_areas: { id: string; name: string } | null
}
