import 'server-only'
import type { NextRequest } from 'next/server'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'

/**
 * Verifies the guest's `Authorization: Bearer <token>` header with Supabase Auth.
 * Returns the user id and the email Supabase has verified for this login
 * (via OTP code or Google). Always use this email, never one from the request body.
 */
export async function getWidgetUser(
  req: NextRequest,
): Promise<{ id: string; email: string } | null> {
  const token = req.headers.get('Authorization')?.replace('Bearer ', '')
  if (!token) return null

  const { data, error } = await createAdminSupabaseClient().auth.getUser(token)
  if (error || !data.user?.email) return null

  return { id: data.user.id, email: data.user.email }
}
