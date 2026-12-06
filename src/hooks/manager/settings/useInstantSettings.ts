'use client'

import { useRef, useState } from 'react'
import { useToast } from '@/components/ui/Toast'
import { supabase } from '@/lib/supabase'
import { updateSettings } from '@/services/manager/settings/general/queries'
import type { RestaurantSettings } from '@/services/manager/settings/general/types'

/**
 * Settings that save at once: the switch moves immediately and goes back if saving fails. Saves wait for each other,
 * so quick clicks can't overtake one another.
 */
export function useInstantSettings(restaurantId: string, initial: RestaurantSettings) {
  const [values, setValues] = useState(initial)
  const saved = useRef(initial)
  const queue = useRef(Promise.resolve())
  const toast = useToast()

  function change(changes: Partial<RestaurantSettings>) {
    setValues((current) => ({ ...current, ...changes }))
    queue.current = queue.current.then(async () => {
      const { error } = await updateSettings(supabase, restaurantId, changes)
      if (error) {
        const previous = Object.fromEntries(Object.keys(changes).map((key) => [key, saved.current[key as keyof RestaurantSettings]]))
        setValues((current) => ({ ...current, ...previous }))
        toast({ message: error })
      } else {
        saved.current = { ...saved.current, ...changes }
      }
    })
  }

  return { values, change }
}
