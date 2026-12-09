import type { StaffBooking } from '@/services/manager/bookings/types'

export type TimetableArea = {
  id: string
  name: string
  is_indoor: boolean
}

export type TimetableBooking = StaffBooking & {
  guest_id: string | null
  /** Only bookings from before #65 have a room. */
  service_area_id: string | null
}
