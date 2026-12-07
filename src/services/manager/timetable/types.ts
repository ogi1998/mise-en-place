import type { StaffBooking } from '@/services/manager/bookings/types'

export type TimetableArea = {
  id: string
  name: string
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
  service_area_id: string
}

export type DaySchedule = {
  open_time: string
  close_time: string
  pause_from: string | null
  pause_to: string | null
  is_closed?: boolean
  special_day_label?: string
}

export const FALLBACK_SCHEDULE: DaySchedule = {
  open_time: '10:00',
  close_time: '23:00',
  pause_from: null,
  pause_to: null,
}

export const CLOSED_SCHEDULE: DaySchedule = {
  open_time: '10:00',
  close_time: '23:00',
  pause_from: null,
  pause_to: null,
  is_closed: true,
}