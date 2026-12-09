import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'

/** "Ana Marija Novak" → Ana / Marija Novak: split at the first space. */
export function splitName(name: string): { first_name: string; last_name: string } {
  const [first = '', ...rest] = name.trim().split(/\s+/)
  return { first_name: first, last_name: rest.join(' ') }
}

const digits = (phone: string | null) => (phone ?? '').replace(/\D/g, '').slice(-8)

type Typed = { name: string; email: string | null; phone: string | null }
type Row = { id: string; first_name: string; last_name: string; phone: string | null }

/**
 * Whether a guest who already exists can carry the new booking: only when staff typed what it already says. `guests` is
 * shared by all restaurants, so staff never change it; anything else gets a row of its own, which the guest book joins
 * to the same person by email.
 */
export function isSameGuest(row: Row, typed: Typed): boolean {
  const name = splitName(typed.name)
  const same = (a: string, b: string) => a.trim().toLocaleLowerCase('sl') === b.trim().toLocaleLowerCase('sl')
  return same(row.first_name, name.first_name) && same(row.last_name, name.last_name) && (!typed.phone || digits(row.phone) === digits(typed.phone))
}

/** The guest of a new booking by staff: an existing one with the same email and details, or a new row. `created` for Undo. */
export async function guestFor(admin: SupabaseClient<Database>, typed: Typed): Promise<{ id: string; created: boolean } | null> {
  if (typed.email) {
    const { data } = await admin.from('guests').select('id, first_name, last_name, phone').eq('email', typed.email).order('created_at').limit(5)
    const same = data?.find((row) => isSameGuest(row, typed))
    if (same) return { id: same.id, created: false }
  }
  const { data, error } = await admin.from('guests').insert({ ...splitName(typed.name), email: typed.email, phone: typed.phone }).select('id').single()
  if (error) console.error('[guestFor]', error)
  return data ? { id: data.id, created: true } : null
}
