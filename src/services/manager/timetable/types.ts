import type { StaffBooking } from '@/services/manager/bookings/types'

export type TimetableArea = {
  id: string
  name: string
  is_indoor: boolean
}

export type TimetableBooking = StaffBooking & {
  /** Only bookings from before #65 have a room. */
  service_area_id: string | null
}
