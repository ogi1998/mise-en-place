import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import { joinPeople } from './people'
import type { BookEntry, Contact, Guest } from './types'

/** Everyone the signed-in manager's restaurant knows; null when they couldn't be loaded. */
export async function getGuests(supabase: SupabaseClient<Database>): Promise<Guest[] | null> {
  const { data, error } = await supabase.rpc('guest_book_data')
  if (error || !data) {
    console.error('[getGuests]', error)
    return null
  }
  const { book, contacts } = data as unknown as { book: BookEntry[]; contacts: Contact[] }
  return joinPeople(book, contacts)
}
