/**
 * All date and time logic. The restaurant's clock is Ljubljana, whatever the server (UTC on Vercel) or the
 * user's computer is set to, so never use getHours(), setDate(), toISOString().split('T') and friends for it.
 *
 * Two kinds of values:
 *   - a calendar date: 'YYYY-MM-DD' string (booking_date, events.date). It has no time zone.
 *   - an instant: Date or ISO string with an offset (start_time, created_at). Show it with the format helpers.
 */
export const TIME_ZONE = 'Europe/Ljubljana'

const DAY_MS = 24 * 60 * 60 * 1000
const MINUTE_MS = 60 * 1000
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

const clock = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
})

/** The Ljubljana wall clock at an instant, written as if it were UTC so it can be calculated with. */
function wallClock(instant: Date): Date {
  const parts = Object.fromEntries(clock.formatToParts(instant).map((p) => [p.type, Number(p.value)]))
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second))
}

function parseDate(date: string): Date {
  return new Date(`${date}T00:00:00Z`)
}

function toDateString(utc: Date): string {
  return utc.toISOString().slice(0, 10)
}

// ─── Instant → Ljubljana ─────────────────────────────────────────────────────

/** Calendar date in Ljubljana at an instant. */
export function dateOf(instant: Date | string): string {
  return toDateString(wallClock(new Date(instant)))
}

/** Today's date in Ljubljana. */
export function today(now: Date = new Date()): string {
  return dateOf(now)
}

/** Minutes since midnight on the Ljubljana clock: 18:30 → 1110. */
export function minutesOfDay(instant: Date | string = new Date()): number {
  const local = wallClock(new Date(instant))
  return local.getUTCHours() * 60 + local.getUTCMinutes()
}

// ─── Ljubljana → instant ─────────────────────────────────────────────────────

/** The instant when the Ljubljana clock shows `minutes` after midnight on `date`. 1440 or more is the next day. */
export function instantAtMinutes(date: string, minutes: number): Date {
  const wall = parseDate(date).getTime() + minutes * MINUTE_MS
  const offsetAt = (ms: number) => wallClock(new Date(ms)).getTime() - ms
  // The offset depends on the instant we are looking for, so correct the first guess once (clock-change days).
  const guess = wall - offsetAt(wall)
  return new Date(wall - offsetAt(guess))
}

/** The instant of a Ljubljana date and 'HH:MM' (or 'HH:MM:SS') time. */
export function instantAt(date: string, time: string): Date {
  const [hours, minutes] = time.split(':').map(Number)
  return instantAtMinutes(date, hours * 60 + minutes)
}

/** First instant of the day. */
export function dayStart(date: string): Date {
  return instantAtMinutes(date, 0)
}

/** Last millisecond of the day. The day has 23 or 25 hours when the clock changes. */
export function dayEnd(date: string): Date {
  return new Date(dayStart(addDays(date, 1)).getTime() - 1)
}

// ─── Calendar dates ──────────────────────────────────────────────────────────

export function addDays(date: string, days: number): string {
  return toDateString(new Date(parseDate(date).getTime() + days * DAY_MS))
}

/** Adds months; a day that doesn't exist becomes the month's last: 31 Aug + 6 months = 28 or 29 Feb. */
export function addMonths(date: string, months: number): string {
  const [year, month, day] = date.split('-').map(Number)
  const first = new Date(Date.UTC(year, month - 1 + months, 1))
  const lastDay = daysInMonth(first.getUTCFullYear(), first.getUTCMonth() + 1)
  return toDateString(new Date(first.getTime() + (Math.min(day, lastDay) - 1) * DAY_MS))
}

/** `month` is 1–12. */
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/** First and last date of a month; `month` is 1–12. */
export function monthRange(year: number, month: number): { from: string; to: string } {
  const prefix = `${year}-${String(month).padStart(2, '0')}`
  return { from: `${prefix}-01`, to: `${prefix}-${daysInMonth(year, month)}` }
}

/** 1 = Monday … 7 = Sunday. */
export function dayOfWeek(date: string): number {
  return parseDate(date).getUTCDay() || 7
}

/** Whether a date is in a season of every year, 'MM-DD' to 'MM-DD' with both days. It may go over New Year. */
export function isInSeason(date: string, from: string, to: string): boolean {
  const day = date.slice(5)
  return from <= to ? day >= from && day <= to : day >= from || day <= to
}

// ─── Display ─────────────────────────────────────────────────────────────────

/** Formats a calendar date or an instant. Instants are shown as their Ljubljana date. */
export function formatDate(value: string | Date, locale: string, options: Intl.DateTimeFormatOptions): string {
  const date = typeof value === 'string' && DATE_ONLY.test(value) ? value : dateOf(value)
  return parseDate(date).toLocaleDateString(locale, { ...options, timeZone: 'UTC' })
}

/** 'HH:MM' on the Ljubljana clock. */
export function formatTime(instant: Date | string): string {
  const minutes = minutesOfDay(instant)
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}
