import { useCallback, useEffect, useRef, useState } from 'react'
import { dateOf } from '@/lib/dates'
import { supabase } from '@/lib/supabase'
import type { DayLimit } from '@/services/bookings/guest-limit'
import { getDay, type Day } from '@/services/manager/timetable/queries'
import type { BookingChange } from '@/services/manager/bookings/types'

const EVERY = 30_000

/**
 * The day on the Timetable. It loads again every 30 seconds and when the tab is shown, so online bookings appear by
 * themselves. An answer that was asked for before staff changed something is thrown away: it would show the old state.
 */
export function useDay(restaurantId: string, initial: Day) {
  const [day, setDay] = useState(initial)
  /** The day staff want to see; until it is loaded the old one stays, dimmed. */
  const [date, setDate] = useState(initial.date)
  const [isFailed, setIsFailed] = useState(initial.isIncomplete)
  const turn = useRef(0)
  const isHeld = useRef(false)

  const load = useCallback(async (wanted: string) => {
    const mine = ++turn.current
    const loaded = await getDay(supabase, restaurantId, wanted).catch(() => null)
    if (mine !== turn.current) return
    setIsFailed(!loaded || loaded.isIncomplete)
    // What couldn't be loaded keeps its last state, as long as it is the same day.
    if (loaded) setDay((shown) => (shown.date !== wanted ? loaded : { ...loaded, bookings: loaded.bookings ?? shown.bookings, limit: loaded.limit ?? shown.limit, hours: loaded.hours ?? shown.hours, eventGuests: loaded.eventGuests ?? shown.eventGuests }))
  }, [restaurantId])

  const reload = useCallback(() => load(date), [load, date])

  useEffect(() => {
    const onShow = () => { if (!document.hidden && !isHeld.current) reload() }
    const timer = setInterval(onShow, EVERY)
    document.addEventListener('visibilitychange', onShow)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onShow) }
  }, [reload])

  const show = (wanted: string) => {
    setDate(wanted)
    load(wanted)
  }

  /** An answer on its way is out of date now; but a day staff are waiting for must still come. */
  const discard = useCallback(() => { if (day.date === date) turn.current++ }, [day.date, date])

  /** Puts the answer of a change on the screen. */
  const change = useCallback((booking: BookingChange) => {
    discard()
    // A booking moved to another day leaves this one.
    setDay((shown) => ({
      ...shown,
      bookings: shown.bookings?.flatMap((b) => (b.id !== booking.id ? [b] : dateOf(booking.start_time) === shown.date ? [{ ...b, ...booking }] : [])) ?? null,
    }))
  }, [discard])

  /** While a booking is dragged nothing is loaded, and an answer on its way is thrown away. */
  const hold = useCallback((isDragging: boolean) => {
    isHeld.current = isDragging
    if (isDragging) discard()
  }, [discard])

  const changeLimit = (of: string, own: number | null) => {
    discard()
    setDay((shown) => (shown.limit?.date === of ? { ...shown, limit: { ...shown.limit, own } satisfies DayLimit } : shown))
  }

  return { day, date, isLoading: day.date !== date && !isFailed, isFailed, show, reload, change, changeLimit, hold }
}
