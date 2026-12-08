export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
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
