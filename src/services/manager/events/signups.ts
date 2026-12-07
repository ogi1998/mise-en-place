import type { SupabaseClient } from '@supabase/supabase-js'
import type { ChipTone } from '@/components/ui/Chip'
import type { Database } from '@/types/supabase'

type Row = Database['public']['Tables']['event_signups']['Row']

export type Signup = Pick<Row, 'id' | 'reference' | 'name' | 'places' | 'amount_cents' | 'paid_at' | 'checked_in_at'> & {
  state: 'held' | 'confirmed' | 'waiting' | 'expired' | 'cancelled'
  payment_method: 'bank_transfer' | 'invoice' | 'none'
}

/** Oldest first, which is also the order of the waiting list; null when they could not be loaded. */
export async function getSignups(supabase: SupabaseClient<Database>, eventId: string): Promise<Signup[] | null> {
  const { data, error } = await supabase
    .from('event_signups')
    .select('id, reference, name, places, amount_cents, paid_at, checked_in_at, state, payment_method')
    .eq('event_id', eventId)
    .neq('state', 'expired')
    .order('created_at')
    .order('id')
  if (error) console.error('[getSignups]', error)
  return error ? null : (data as Signup[])
}

/** One word on where a signup stands. `isFree`: the event costs nothing, so there is nothing to pay or waive. */
export function signupLabel(signup: Omit<Signup, 'id' | 'reference' | 'name' | 'places' | 'amount_cents'>, isFree: boolean): { label: string; tone: ChipTone } {
  // Cancelling refunds nobody by itself, so staff must see who has paid.
  if (signup.state === 'cancelled') return signup.paid_at ? { label: 'Paid, refund', tone: 'risk' } : { label: 'Cancelled', tone: 'neutral' }
  if (signup.state === 'expired') return { label: 'Expired', tone: 'neutral' }
  if (signup.state === 'waiting') return { label: 'Waiting', tone: 'wait' }
  if (signup.checked_in_at) return { label: 'Checked in', tone: 'seat' }
  if (signup.payment_method === 'none') return isFree ? { label: 'Signed up', tone: 'ok' } : { label: 'No charge', tone: 'ok' }
  return signup.paid_at ? { label: 'Paid', tone: 'ok' } : { label: 'Awaiting payment', tone: 'wait' }
}
