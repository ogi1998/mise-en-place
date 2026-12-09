import { AREA_WISHES, type AreaWish } from './bookings'
import { isInSeason } from './dates'

/** Rooms and what guests may wish (#65). Guests never see a room: Inside is any open dining hall. */

export type Room = {
  id: string
  name: string
  is_indoor: boolean
  is_active: boolean
  /** Table codes (#79): prefix plus numbers from first_number, table_count of them. Only suggestions for the table note. */
  code_prefix: string
  first_number: number
  table_count: number
}

export const ROOM_COLUMNS = 'id, name, is_indoor, is_active, code_prefix, first_number, table_count'

// ─── Table codes (#79) ───────────────────────────────────────────────────────
// The database has the same rules (constraints on service_areas, check_table_codes()); supabase/tests compares them.

/** The terrace always has T codes. */
export const TERRACE_PREFIX = 'T'
export const ROOM_NAME_MAX = 40
export const MAX_FIRST_NUMBER = 96
export const MAX_TABLE_NUMBER = 99
const PREFIX = /^[A-ZČŠŽ]{1,3}$/

type Codes = Pick<Room, 'code_prefix' | 'first_number' | 'table_count'>

/** R1, R2, … */
export const tableCodes = ({ code_prefix, first_number, table_count }: Codes) =>
  Array.from({ length: Math.max(0, table_count) }, (_, index) => `${code_prefix}${first_number + index}`)

/** 'R1–R2', 'T4', or null without tables. */
export function codesLabel(room: Codes): string | null {
  const codes = tableCodes(room)
  return codes.length === 0 ? null : codes.length === 1 ? codes[0] : `${codes[0]}–${codes[codes.length - 1]}`
}

/** What is wrong with a room, in words for staff; null when it can be saved. */
export function roomProblem(room: Pick<Room, 'name' | 'is_indoor'> & Codes): string | null {
  const name = room.name.trim()
  if (!name) return 'Every room needs a name.'
  if (name.length > ROOM_NAME_MAX) return `${name.slice(0, 20)}…: a name can have at most ${ROOM_NAME_MAX} characters.`
  if (!PREFIX.test(room.code_prefix)) return `${name}: the code starts with 1 to 3 capital letters.`
  if (!room.is_indoor && room.code_prefix !== TERRACE_PREFIX) return `${name}: the terrace always has T codes.`
  if (!Number.isInteger(room.first_number) || room.first_number < 1 || room.first_number > MAX_FIRST_NUMBER) return `${name}: the first number is 1 to ${MAX_FIRST_NUMBER}.`
  if (!Number.isInteger(room.table_count) || room.table_count < 0 || room.first_number + room.table_count - 1 > MAX_TABLE_NUMBER) {
    return `${name}: table numbers go up to ${MAX_TABLE_NUMBER}.`
  }
  return null
}

/** The first code that two rooms share, with both names; null when every code is in one room only. */
export function clashingCodes(rooms: (Pick<Room, 'name'> & Codes)[]): string | null {
  const owner = new Map<string, string>()
  for (const room of rooms) {
    for (const code of tableCodes(room)) {
      const other = owner.get(code)
      if (other !== undefined) return `${code} is in ${other} and in ${room.name.trim()}. Every table code can be in one room only.`
      owner.set(code, room.name.trim())
    }
  }
  return null
}

/** Codes to suggest in a booking's Table field: those of the open rooms. */
export const openTableCodes = (rooms: (Pick<Room, 'is_active'> & Codes)[]) => rooms.filter(({ is_active }) => is_active).flatMap(tableCodes)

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
