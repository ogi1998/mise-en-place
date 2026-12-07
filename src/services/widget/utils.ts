import { minutesOfDay, today } from '@/lib/dates'

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60).toString().padStart(2, '0')
  const m = (minutes % 60).toString().padStart(2, '0')
  return `${h}:${m}`
}

type GenerateSlotsParams = {
  openTime: string
  closeTime: string
  pauseFrom: string | null
  pauseTo: string | null
  slotInterval: number
  bookingBeforeClosing: number
  minTimeBeforeSlot: number
  date: string
}

export function generateRawSlots({
  openTime,
  closeTime,
  pauseFrom,
  pauseTo,
  slotInterval,
  bookingBeforeClosing,
  minTimeBeforeSlot,
  date,
}: GenerateSlotsParams): string[] {
  const openMin = timeToMinutes(openTime)
  const closeMin = timeToMinutes(closeTime)
  const pauseFromMin = pauseFrom ? timeToMinutes(pauseFrom) : null
  const pauseToMin = pauseTo ? timeToMinutes(pauseTo) : null

  const lastSlot = closeMin - bookingBeforeClosing

  const slots: string[] = []
  let current = openMin

  while (current <= lastSlot) {
    const inPause = pauseFromMin !== null && pauseToMin !== null
      && current >= pauseFromMin && current < pauseToMin

    if (!inPause) {
      if (date === today()) {
        const minStart = minutesOfDay() + minTimeBeforeSlot
        if (current >= minStart) {
          slots.push(minutesToTime(current))
        }
      } else {
        slots.push(minutesToTime(current))
      }
    }

    current += slotInterval
  }

  return slots
}

type BookingWindow = {
  startMin: number
  endMin: number
}

export function getBookingWindows(
  bookings: { start_time: string; end_time: string }[],
  bufferTime: number
): BookingWindow[] {
  return bookings.map(b => {
    const startMin = minutesOfDay(b.start_time)
    // From the length, so a booking that ends after midnight still blocks the evening.
    const duration = (Date.parse(b.end_time) - Date.parse(b.start_time)) / 60_000
    return { startMin, endMin: startMin + duration + bufferTime }
  })
}

export function isTableFree(
  tableId: string,
  slotStartMin: number,
  slotEndMin: number,
  bookingsByTable: Record<string, BookingWindow[]>
): boolean {
  const windows = bookingsByTable[tableId] ?? []
  return !windows.some(w => slotStartMin < w.endMin && slotEndMin > w.startMin)
}

/** A published restaurant event closes normal table booking: the whole day, or the bookings that overlap with it. */
export function closesTables(event: { span: string; startMin: number; endMin: number }, slotStartMin: number, slotEndMin: number): boolean {
  return event.span === 'day' || (slotStartMin < event.endMin && slotEndMin > event.startMin)
}

/** An event's start and end in minutes of its day. An end before the start is on the next day: 19:00–01:00. */
export function eventMinutes(start: string | null, end: string | null): { startMin: number; endMin: number } | null {
  if (!start || !end) return null
  const startMin = timeToMinutes(start.slice(0, 5))
  const endMin = timeToMinutes(end.slice(0, 5))
  return { startMin, endMin: endMin <= startMin ? endMin + 24 * 60 : endMin }
}
