/** A guest's sign-in is for one booking, so it doesn't have to last longer than filling in the form. */
export const LOGIN_MINUTES = 60

/**
 * Whether the guest entered their code or used Google within the last hour. Reads the time of the sign-in itself, which
 * stays the same when the session is renewed. Only for tokens that Supabase has already verified.
 */
export function isFreshLogin(token: string, now: Date): boolean {
  try {
    const { amr } = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()) as { amr?: { timestamp?: number }[] }
    const signedInAt = Math.max(...(amr ?? []).map(({ timestamp }) => timestamp ?? 0), 0) * 1000
    return now.getTime() - signedInAt < LOGIN_MINUTES * 60_000
  } catch {
    return false
  }
}
