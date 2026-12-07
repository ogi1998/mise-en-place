import { holdsPlace } from '@/lib/bookings'
import { openPath } from '@/lib/open-link'

export type SearchKind = 'guest' | 'booking' | 'event' | 'signup' | 'voucher'

/** A row of search_restaurant() in the database. Which fields are filled depends on the kind. */
export type SearchResult = {
  kind: SearchKind
  rank: number
  /** Of a signup: its event, which is what opens. */
  id: string
  /** Guest, event or buyer; empty for a booking without a guest. */
  title: string
  /** Voucher: who it is for. Signup: the event. */
  detail: string | null
  number: string | null
  email: string | null
  phone: string | null
  /** Booking or event date; a guest's latest booking. */
  on_date: string | null
  starts_at: string | null
  party_size: number | null
  status: string | null
}

export const MIN_QUERY = 2

/** The page each kind opens; a kind is searched only when the restaurant has that page. */
export const KIND_PAGES: Record<SearchKind, string> = {
  guest: '/guests',
  booking: '/timetable',
  event: '/events',
  signup: '/events',
  voucher: '/vouchers',
}

/** Where a result opens. The timetable shows only bookings that hold a place, the bookings list all. */
export function resultPath(result: Pick<SearchResult, 'kind' | 'id' | 'status' | 'on_date'>, at: number): string {
  if (result.kind !== 'booking') return openPath(KIND_PAGES[result.kind], result.id, at)
  return openPath(holdsPlace(result.status ?? '') ? KIND_PAGES.booking : '/bookings', result.id, at, result.on_date)
}
