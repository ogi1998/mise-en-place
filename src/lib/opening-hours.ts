import { addDays, dayOfWeek, isInSeason } from './dates'

/**
 * Opening hours (#64): when guests can book online, what the Timetable shows and what the guest page says. Staff may
 * book at any time. A closed date beats a holiday, a holiday beats the week of the season.
 */

/** `last`: the last booking starts this many minutes before closing. */
export type Service = { from: string; to: string; last: number }

/** Monday to Sunday. A day without services is closed. */
export type Week = Service[][]

/** Every year on a day ('MM-DD') or at Easter; its services replace those of the week. */
export type Holiday = { on: string; name: string; services: Service[] }

export type OpeningHours = {
  /** First and last day of summer, 'MM-DD'. */
  summer_from: string
  summer_to: string
  slot_interval: number
  summer: Week
  rest: Week
  holidays: Holiday[]
}

export type ClosedDate = { id: string; date_from: string; date_to: string; reason: string | null }

/** Error code of the route for staff bookings: the date is closed. Staff may add the booking anyway. */
export const DAY_CLOSED = 'day_closed'

export const SLOT_INTERVALS = [15, 30, 60]
export const LAST_BOOKING = [0, 30, 45, 60, 75, 90, 120, 150]
export const MAX_SERVICES = 2
export const MAX_REASON = 80

const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))
const toTime = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

/** 06:00 to 23:45 in steps of 15 minutes, and 23:59. */
export const SERVICE_TIMES = [...Array.from({ length: 18 * 4 }, (_, index) => toTime(6 * 60 + index * 15)), '23:59']

const EVENING = '16:00'
export const serviceName = ({ from }: Service) => (from < EVENING ? 'Lunch' : 'Dinner')

/** A new lunch takes its last booking 1 h before closing, a new dinner 1.5 h. */
const service = (from: string, to: string): Service => ({ from, to, last: from < EVENING ? 60 : 90 })

/** The service to add to a day: dinner, or lunch when the evening is taken. */
export function newService(services: Service[]): Service {
  return services.some(({ to }) => to > '18:00') ? service('12:00', '15:00') : service('18:00', '22:00')
}

// ─── To start with ───────────────────────────────────────────────────────────

const SUMMER_DINNER = [service('18:00', '22:00')]
const LUNCH_AND_DINNER = [service('12:00', '15:00'), service('18:00', '21:00')]

/** For a restaurant that hasn't saved its own yet (M&P spec). */
export const STARTING_HOURS: OpeningHours = {
  summer_from: '07-01',
  summer_to: '09-13',
  slot_interval: 30,
  summer: [...Array.from({ length: 6 }, () => SUMMER_DINNER), []],
  rest: [[], [], [], LUNCH_AND_DINNER, LUNCH_AND_DINNER, LUNCH_AND_DINNER, [service('12:00', '16:00')]],
  holidays: [
    { on: '01-01', name: 'New Year’s Day', services: [service('12:00', '16:00')] },
    { on: '02-14', name: 'Valentine’s Day', services: [] },
    { on: 'easter', name: 'Easter Sunday', services: [] },
    { on: 'easter-monday', name: 'Easter Monday', services: [] },
    { on: '08-15', name: 'Assumption Day', services: [] },
    { on: '12-24', name: 'Christmas Eve', services: [service('12:00', '16:00')] },
    { on: '12-25', name: 'Christmas Day', services: [service('12:00', '16:00')] },
    { on: '12-31', name: 'New Year’s Eve', services: [service('18:00', '23:00')] },
  ],
}

/** Offered when staff add a holiday; any other day can be added with its own name. */
export const KNOWN_HOLIDAYS: { on: string; name: string }[] = [
  ...STARTING_HOURS.holidays.map(({ on, name }) => ({ on, name })),
  { on: '01-02', name: 'New Year’s holiday' },
  { on: '02-08', name: 'Prešeren Day' },
  { on: '04-27', name: 'Uprising Day' },
  { on: '05-01', name: 'Labour Day' },
  { on: '05-02', name: 'Labour Day, second day' },
  { on: '06-25', name: 'Statehood Day' },
  { on: '10-31', name: 'Reformation Day' },
  { on: '11-01', name: 'All Saints’ Day' },
  { on: '12-26', name: 'Independence Day' },
]

// ─── Days ────────────────────────────────────────────────────────────────────

/** Easter Sunday (Gregorian). */
export function easterSunday(year: number): string {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7
  const days = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114
  return `${year}-${String(Math.floor(days / 31)).padStart(2, '0')}-${String((days % 31) + 1).padStart(2, '0')}`
}

/** The date of a holiday in a year. */
export function holidayDate(on: string, year: number): string {
  if (on === 'easter') return easterSunday(year)
  if (on === 'easter-monday') return addDays(easterSunday(year), 1)
  return `${year}-${on}`
}

export function isSummer({ summer_from, summer_to }: Pick<OpeningHours, 'summer_from' | 'summer_to'>, date: string): boolean {
  return isInSeason(date, summer_from, summer_to)
}

export type DayHours = {
  services: Service[]
  /** What decided: a closed date, a holiday or the week. */
  source: 'closed_date' | 'holiday' | 'week'
  /** The reason of the closed date or the name of the holiday; for staff only. */
  label: string | null
}

const weekServices = (hours: OpeningHours, date: string) => (isSummer(hours, date) ? hours.summer : hours.rest)[dayOfWeek(date) - 1]

export function hoursOn(date: string, hours: OpeningHours, closedDates: ClosedDate[]): DayHours {
  const closed = closedDates.find(({ date_from, date_to }) => date >= date_from && date <= date_to)
  if (closed) return { services: [], source: 'closed_date', label: closed.reason }
  const holiday = hours.holidays.find(({ on }) => holidayDate(on, Number(date.slice(0, 4))) === date)
  if (holiday) return { services: holiday.services, source: 'holiday', label: holiday.name }
  return { services: weekServices(hours, date), source: 'week', label: null }
}

/** When the last booking of a service can start. */
export const lastBooking = ({ to, last }: Service) => toTime(Math.max(0, toMinutes(to) - last))

/** The times guests can book: from opening to the last booking, not before `earliest` (minutes of the day). */
export function offeredTimes(services: Service[], interval: number, earliest = 0): string[] {
  const times = new Set<number>()
  for (const { from, to, last } of services) {
    for (let time = toMinutes(from); time <= toMinutes(to) - last; time += interval) if (time >= earliest) times.add(time)
  }
  return [...times].sort((a, b) => a - b).map(toTime)
}

/** The days guests can pick: open, and with a time that isn't over yet. `nowMinutes` is the time of the first day. */
export function openDays(hours: OpeningHours, closedDates: ClosedDate[], today: string, nowMinutes: number, days: number): string[] {
  return Array.from({ length: days }, (_, index) => addDays(today, index)).filter((date) =>
    offeredTimes(hoursOn(date, hours, closedDates).services, hours.slot_interval, date === today ? nowMinutes + 1 : 0).length > 0)
}

// ─── Checks ──────────────────────────────────────────────────────────────────

/** What is wrong with the services of one day. The form and the server both ask here. */
export function servicesError(services: Service[]): string | null {
  for (const { from, to, last } of services) {
    if (to <= from) return 'closing must be after opening.'
    if (toMinutes(to) - last <= toMinutes(from)) return 'the last booking must be after opening.'
  }
  const sorted = [...services].sort((a, b) => a.from.localeCompare(b.from))
  return sorted.some((next, index) => index > 0 && next.from < sorted[index - 1].to) ? 'the two services overlap.' : null
}

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export function hoursError(hours: OpeningHours): string | null {
  if (hours.summer_from === hours.summer_to) return 'Summer must start and end on different days.'
  const days = [
    ...hours.summer.map((services, day) => ({ name: `Summer, ${WEEKDAYS[day]}`, services })),
    ...hours.rest.map((services, day) => ({ name: `Rest of year, ${WEEKDAYS[day]}`, services })),
    ...hours.holidays,
  ]
  for (const { name, services } of days) {
    const error = servicesError(services)
    if (error) return `${name}: ${error}`
  }
  return new Set(hours.holidays.map(({ on }) => on)).size < hours.holidays.length ? 'A holiday is in the list twice.' : null
}

// ─── What guests see ─────────────────────────────────────────────────────────

export type PublishedHours = {
  /** Days in a row with the same hours; 1 = Monday. */
  week: { from: number; to: number; services: Service[] }[]
  /** The last day these hours are valid, when the other season is different. */
  until: string | null
  /** The next 30 days that differ from the week. */
  exceptions: { from: string; to: string; services: Service[] }[]
}

const EXCEPTION_DAYS = 30
const times = (services: Service[]) => services.map(({ from, to }) => `${from}–${to}`).join()
const sameHours = (a: Service[], b: Service[]) => times(a) === times(b)

/** The hours for the public page, without names and reasons. */
export function publishedHours(hours: OpeningHours, closedDates: ClosedDate[], today: string): PublishedHours {
  const summer = isSummer(hours, today)
  const [current, other] = summer ? [hours.summer, hours.rest] : [hours.rest, hours.summer]

  const week: PublishedHours['week'] = []
  current.forEach((services, index) => {
    const previous = week.at(-1)
    if (previous && sameHours(previous.services, services)) previous.to = index + 1
    else week.push({ from: index + 1, to: index + 1, services })
  })

  let until: string | null = null
  if (!current.every((services, index) => sameHours(services, other[index]))) {
    until = today
    for (let days = 0; days < 366 && isSummer(hours, addDays(until, 1)) === summer; days++) until = addDays(until, 1)
  }

  // A range that is still going on after 30 days is followed to its end.
  const ranges: (PublishedHours['exceptions'][number] & { differs: boolean })[] = []
  for (let index = 0, date = today; index < 800; index++, date = addDays(date, 1)) {
    const { services, source } = hoursOn(date, hours, closedDates)
    const previous = ranges.at(-1)
    const goesOn = source !== 'week' && !!previous && previous.to === addDays(date, -1) && sameHours(previous.services, services)
    if (index >= EXCEPTION_DAYS && !goesOn) break
    if (source === 'week') continue
    // A range of days that are closed anyway is no news.
    const differs = !sameHours(services, weekServices(hours, date))
    if (goesOn) {
      previous.to = date
      previous.differs ||= differs
    } else {
      ranges.push({ from: date, to: date, services, differs })
    }
  }
  return { week, until, exceptions: ranges.filter(({ differs }) => differs).map(({ from, to, services }) => ({ from, to, services })) }
}
