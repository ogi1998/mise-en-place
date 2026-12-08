/** Open online requests (#67): how long the guest has waited, how soon they come, and which ones are new on this device. */

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** '12 min', '3 h', '2 days' */
function length(milliseconds: number): string {
  if (milliseconds < HOUR) return `${Math.max(1, Math.floor(milliseconds / MINUTE))} min`
  if (milliseconds < DAY) return `${Math.floor(milliseconds / HOUR)} h`
  const days = Math.floor(milliseconds / DAY)
  return `${days} day${days === 1 ? '' : 's'}`
}

export const waitingText = (createdAt: string, now: number) => `waiting ${length(now - Date.parse(createdAt))}`

/** For a request of today. */
export function startsText(startTime: string, now: number): string {
  const left = Date.parse(startTime) - now
  return left > 0 ? `in ${length(left)}` : 'time has passed'
}

/** Requests that came in after `seenUntil`, the newest one staff have seen on this device. null = not known yet, so nothing is new. */
export function newRequests<T extends { created_at: string }>(requests: T[], seenUntil: string | null): T[] {
  return seenUntil === null ? [] : requests.filter(({ created_at }) => Date.parse(created_at) > Date.parse(seenUntil))
}

/** The time up to which everything in the list counts as seen. Never goes back. */
export function latestOf(requests: { created_at: string }[], seenUntil: string): string {
  return requests.reduce((latest, { created_at }) => (Date.parse(created_at) > Date.parse(latest) ? created_at : latest), seenUntil)
}
