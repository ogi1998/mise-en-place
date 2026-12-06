import { formatDate, formatTime } from './dates'
import type { Preferences } from './ui-preferences'

/**
 * Dates and times on staff screens, the way this device wants them. In components use useDisplay(), which fills in
 * the device's choice. Guest pages and emails don't use this: they follow the guest's language.
 */

type DateOptions = { weekday?: 'short' | 'long'; month?: 'short' | 'long'; year?: boolean }

/** text: Mon, 7 Dec 2026 · dots: Mon, 07.12.2026 · iso: Mon, 2026-12-07 (always with the year) */
export function displayDate(value: string | Date, format: Preferences['dateFormat'], options: DateOptions = {}): string {
  const { weekday, month = 'short', year = true } = options
  const part = (wanted: Intl.DateTimeFormatOptions) => formatDate(value, 'en-GB', wanted)
  const [day, monthNumber, yearNumber] = part({ day: '2-digit', month: '2-digit', year: 'numeric' }).split('/')

  const date = {
    text: () => [Number(day), part({ month }), year && yearNumber].filter(Boolean).join(' '),
    dots: () => `${day}.${monthNumber}.${year ? yearNumber : ''}`,
    iso: () => `${yearNumber}-${monthNumber}-${day}`,
  }[format]()

  return weekday ? `${part({ weekday })}, ${date}` : date
}

/** Takes a clock time ('19:30' or '19:30:00') or an instant, which is shown in Ljubljana time. */
export function displayTime(value: string | Date, clock: Preferences['clock']): string {
  const time = typeof value === 'string' && /^\d{2}:\d{2}/.test(value) ? value.slice(0, 5) : formatTime(value)
  if (clock === '24') return time
  const [hours, minutes] = time.split(':')
  return `${Number(hours) % 12 || 12}:${minutes} ${Number(hours) % 24 < 12 ? 'AM' : 'PM'}`
}
