import 'server-only'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'

/**
 * Secret-key (service-role) Supabase client. BYPASSES RLS.
 *
 * Use only in server code (API routes, server actions) for public-side
 * (widget) operations, after the route has done its own checks.
 * `server-only` makes the build fail if a client component imports this file,
 * so the service role key can never reach the browser.
 */
export function createAdminSupabaseClient() {
  const key = process.env.SUPABASE_SECRET_KEY
  if (!key) throw new Error('SUPABASE_SECRET_KEY is not set')

  return createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
