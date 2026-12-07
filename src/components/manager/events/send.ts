/** Every answer of the event routes that matters to the screens; error is ready to show. */
export type Answer = {
  id?: string
  updated_at: string
  pictures: string[]
  pictures_lost?: number
  /** Did the guest's email go out? */
  emailed?: boolean
  /** After cancelling an event: how many emails are on their way, and the names of guests without an address. */
  emails?: number
  unreachable?: string[]
  error?: undefined
} | { error: string }

/** A change of an event through our server: send('/<id>', 'PUT', {...}). A Blob is sent as the file itself. */
export async function send(path: string, method: string, body?: object): Promise<Answer> {
  const isFile = body instanceof Blob
  const response = await fetch(`/api/manager/events${path}`, {
    method,
    ...(body && { body: isFile ? body : JSON.stringify(body), headers: { 'content-type': isFile ? body.type : 'application/json' } }),
  }).catch(() => null)
  // Signed out: the request was sent on to the login page.
  if (response?.redirected) return { error: 'Not saved: you are signed out. Sign in again in another tab, then try again here.' }
  const answer = await response?.json().catch(() => null)
  if (response?.ok && answer) return answer
  return { error: answer?.error ?? 'Not saved. Check your connection and try again.' }
}
