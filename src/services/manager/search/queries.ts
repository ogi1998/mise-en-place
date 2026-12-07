import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import type { SearchResult } from './types'

/** Best matches of every kind in the manager's restaurant; null when the search failed. */
export async function searchRestaurant(supabase: SupabaseClient<Database>, query: string): Promise<SearchResult[] | null> {
  const { data, error } = await supabase.rpc('search_restaurant', { query })
  if (error) {
    console.error('[searchRestaurant]', error)
    return null
  }
  return data as SearchResult[]
}
