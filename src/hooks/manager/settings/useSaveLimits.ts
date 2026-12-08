import { useState } from 'react'
import { useToast } from '@/components/ui/Toast'
import { latestSaves } from '@/lib/latest-save'
import { supabase } from '@/lib/supabase'
import { saveDayLimit, saveStandardLimit } from '@/services/bookings/guest-limit'

/**
 * Guest limits save at once. `show` puts a number on the screen: the new one right away, and the old one again when
 * saving failed. A day's number is null when it uses the standard.
 */
export function useSaveLimits(restaurantId: string) {
  const toast = useToast()
  const [save] = useState(() => latestSaves<number | null>())

  function saveDay(date: string, previous: number | null, value: number | null, show: (value: number | null) => void) {
    show(value)
    save({
      key: date, value, previous,
      send: (guests) => saveDayLimit(supabase, restaurantId, date, guests),
      onError: (saved, message) => { show(saved); toast({ message }) },
    })
  }

  function saveStandard(previous: number, value: number, show: (value: number) => void) {
    show(value)
    save({
      key: 'standard', value, previous,
      send: (guests) => saveStandardLimit(supabase, restaurantId, guests ?? previous),
      onError: (saved, message) => { show(saved ?? previous); toast({ message }) },
    })
  }

  return { saveDay, saveStandard }
}
