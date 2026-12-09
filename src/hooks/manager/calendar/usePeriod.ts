import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { Period, View } from '@/services/manager/calendar/period'
import { getPeriod } from '@/services/manager/calendar/queries'

const EVERY = 30_000

/**
 * The days on the Calendar (#78). They load again every 30 seconds, when the tab is shown and after every change. An
 * answer asked for before a newer one is thrown away.
 */
export function usePeriod(restaurantId: string, initial: Period, initialDate: string) {
  const [period, setPeriod] = useState(initial)
  /** What staff want to see; until it is loaded the old days stay, dimmed. */
  const [wanted, setWanted] = useState({ view: initial.view, date: initialDate })
  const [isFailed, setIsFailed] = useState(isIncomplete(initial))
  const [isLoading, setIsLoading] = useState(false)
  const turn = useRef(0)

  const load = useCallback(async (view: View, date: string) => {
    const mine = ++turn.current
    setIsLoading(true)
    const loaded = await getPeriod(supabase, restaurantId, view, date).catch(() => null)
    if (mine !== turn.current) return
    setIsLoading(false)
    setIsFailed(!loaded || isIncomplete(loaded))
    if (loaded) setPeriod(loaded)
  }, [restaurantId])

  const reload = useCallback(() => load(wanted.view, wanted.date), [load, wanted])

  useEffect(() => {
    const onShow = () => { if (!document.hidden) reload() }
    const timer = setInterval(onShow, EVERY)
    document.addEventListener('visibilitychange', onShow)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onShow) }
  }, [reload])

  /** Loads only when the days change; a date inside the days shown needs nothing new. */
  const show = (view: View, date: string, isInside: boolean) => {
    setWanted({ view, date })
    if (!isInside) load(view, date)
  }

  return { period, isLoading, isFailed, show, reload }
}

const isIncomplete = ({ bookings, limits, eventGuests, closed }: Period) => !bookings || !limits || !eventGuests || !closed
