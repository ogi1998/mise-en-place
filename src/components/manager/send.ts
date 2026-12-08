export type ChangeResult<T> = (T & { error?: undefined }) | { error: string; code?: string }

/** A change through one of our manager routes. `error` is ready to show, `code` tells special ones apart. A Blob is sent as the file itself. */
export async function sendChange<T extends object>(url: string, method: string, body?: object): Promise<ChangeResult<T>> {
  const isFile = body instanceof Blob
  const response = await fetch(url, {
    method,
    ...(body && { body: isFile ? body : JSON.stringify(body), headers: { 'content-type': isFile ? body.type : 'application/json' } }),
  }).catch(() => null)
  // Signed out: the request was sent on to the login page.
  if (response?.redirected) return { error: 'Not saved: you are signed out. Sign in again in another tab, then try again here.' }
  const answer = await response?.json().catch(() => null)
  if (response?.ok && answer) return answer
  return { error: answer?.error ?? 'Not saved. Check your connection and try again.', code: answer?.code }
}
