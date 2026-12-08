import type { StaffBooking } from '@/services/manager/bookings/types'

export type TimetableArea = {
  id: string
  name: string
  is_indoor: boolean
}

export type TimetableTable = {
  id: string
  name: string
  nickname: string | null
  min_seats: number
  seats: number
  max_seats: number
  sort_order: number
}

export type TimetableBooking = StaffBooking & {
  guest_id: string | null
  /** Only bookings from before #65 have a room. */
  service_area_id: string | null
}

/** The hours the grid shows: 'HH:MM', up to 24:00. */
export type DaySchedule = {
  open_time: string
  close_time: string
}
