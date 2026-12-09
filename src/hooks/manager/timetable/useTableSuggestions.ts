import { useEffect, useState } from 'react'
import { addDays, today } from '@/lib/dates'
import { supabase } from '@/lib/supabase'
import { tableSuggestions } from '@/services/manager/timetable/details'

/** What a booking's Table field suggests: the codes of the open rooms (#79), then notes of the last 90 days. */
export function useTableSuggestions(restaurantId: string, codes: string[]): string[] {
  const [notes, setNotes] = useState<(string | null)[]>([])
  useEffect(() => {
    let isCurrent = true
    supabase.from('bookings').select('table_note').eq('restaurant_id', restaurantId).not('table_note', 'is', null).gte('booking_date', addDays(today(), -90)).limit(1000)
      .then(({ data }) => { if (isCurrent) setNotes((data ?? []).map(({ table_note }) => table_note)) })
    return () => { isCurrent = false }
  }, [restaurantId])
  return tableSuggestions(codes, notes)
}
