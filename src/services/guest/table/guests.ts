import 'server-only'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'

type Details = { first_name: string; last_name: string; phone: string | null; allergens: string[] }

/** The contact details of a signed-in guest, or null. */
export async function getGuest(userId: string) {
  const { data, error } = await createAdminSupabaseClient()
    .from('guests').select('first_name, last_name, phone, allergens').eq('auth_user_id', userId).order('created_at').limit(1).maybeSingle()
  if (error) console.error('[getGuest]', error)
  return data
}

/**
 * Finds the guest by login, then by the verified email, and brings the details up to date: they proved that the record is
 * theirs. Fields left empty keep what we have. Returns the id, or null when it failed.
 */
export async function saveGuest(user: { id: string; email: string }, { first_name, last_name, phone, allergens }: Details): Promise<string | null> {
  const supabase = createAdminSupabaseClient()
  const find = (column: 'auth_user_id' | 'email', value: string) => supabase.from('guests').select('id').eq(column, value).order('created_at').limit(1).maybeSingle()
  const changes = { first_name, last_name, ...(phone && { phone }), ...(allergens.length && { allergens }), auth_user_id: user.id }

  const byLogin = await find('auth_user_id', user.id)
  const found = byLogin.data ?? (byLogin.error ? null : (await find('email', user.email)).data)
  const { data, error } = found
    ? await supabase.from('guests').update({ ...changes, updated_at: new Date().toISOString() }).eq('id', found.id).select('id').single()
    : await supabase.from('guests').insert({ ...changes, email: user.email }).select('id').single()
  if (error || byLogin.error) console.error('[saveGuest]', byLogin.error ?? error)
  return byLogin.error ? null : data?.id ?? null
}
