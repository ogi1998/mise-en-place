import { AREA_WISHES, type AreaWish } from './bookings'
import { isInSeason } from './dates'

/** Rooms and what guests may wish (#65). Guests never see a room: Inside is any open dining hall. */

export type Room = { id: string; name: string; is_indoor: boolean; is_active: boolean }

export type AreaSettings = {
  guests_choose_area: boolean
  /** First and last day of the terrace season, 'MM-DD'. */
  terrace_from: string
  terrace_to: string
}

/** What staff can choose for a booking; "No preference" is always there too. */
export function openAreas(rooms: Pick<Room, 'is_indoor' | 'is_active'>[]): AreaWish[] {
  return AREA_WISHES.filter((area) => rooms.some((room) => room.is_active && room.is_indoor === (area === 'inside')))
}

/** What guests can choose online on a date. Empty = they aren't asked, and the server refuses a wish. */
export function guestAreas(settings: AreaSettings, rooms: Pick<Room, 'is_indoor' | 'is_active'>[], date: string): AreaWish[] {
  const open = openAreas(rooms)
  const isAsked = settings.guests_choose_area && open.length === AREA_WISHES.length && isInSeason(date, settings.terrace_from, settings.terrace_to)
  return isAsked ? open : []
}
