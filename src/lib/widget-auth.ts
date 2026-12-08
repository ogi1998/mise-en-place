import 'server-only'
import type { NextRequest } from 'next/server'
import { isFreshLogin } from '@/lib/guest-login'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'

const tokenOf = (req: NextRequest) => req.headers.get('Authorization')?.replace('Bearer ', '') ?? ''

/**
 * Verifies the guest's `Authorization: Bearer <token>` header with Supabase Auth. Returns the user id and the email Supabase
 * has verified for this login (code by email or Google). Always use this email, never one from the request body.
 * null: not signed in, signed in too long ago, or the login was already used for a booking.
 */
export async function getWidgetUser(req: NextRequest): Promise<{ id: string; email: string } | null> {
  const token = tokenOf(req)
  if (!token) return null

  const { data, error } = await createAdminSupabaseClient().auth.getUser(token)
  if (error || !data.user?.email || !isFreshLogin(token, new Date())) return null

  return { id: data.user.id, email: data.user.email }
}

/** Ends the login after a booking: the next one needs a new code or Google (developer, 8 Dec 2026). */
export async function endWidgetLogin(req: NextRequest) {
  const { error } = await createAdminSupabaseClient().auth.admin.signOut(tokenOf(req), 'local')
  if (error) console.error('[endWidgetLogin]', error.message)
}
