'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { usePreferences } from '@/components/manager/layout/Preferences'
import { latestOf, newRequests } from '@/lib/requests'
import { supabase } from '@/lib/supabase'
import { getOpenRequests } from '@/services/manager/bookings/queries'
import type { BookingRequest } from '@/services/manager/bookings/types'
import { playSound, prepareSound } from './sound'

const CHECK_EVERY = 30_000

type ContextValue = {
  /** Every unanswered online request from today on, the earliest visit first. */
  requests: BookingRequest[]
  /** Those that came in since staff last closed the popup on this device. */
  fresh: BookingRequest[]
  /** When the list was loaded; for "waiting 12 min". */
  now: number
  /** Loads the list again, e.g. after an answer. */
  refresh: () => Promise<void>
  /** Closes the popup on this device, in all its tabs. */
  markSeen: () => void
}

const RequestsContext = createContext<ContextValue>({ requests: [], fresh: [], now: 0, refresh: async () => {}, markSeen: () => {} })

export const useRequests = () => useContext(RequestsContext)

// ─── What this device has seen ───────────────────────────────────────────────

const CHANGED = 'mep-requests-seen'

function watchSeen(onChange: () => void) {
  window.addEventListener('storage', onChange)
  window.addEventListener(CHANGED, onChange)
  return () => {
    window.removeEventListener('storage', onChange)
    window.removeEventListener(CHANGED, onChange)
  }
}

function read(key: string): string | null {
  try { return localStorage.getItem(key) } catch { return null }
}

function write(key: string, value: string) {
  try { localStorage.setItem(key, value) } catch { /* private window: the popup may come back after a reload */ }
  window.dispatchEvent(new Event(CHANGED))
}

type Props = { restaurantId: string; /** null = the restaurant has no bookings module */ initial: BookingRequest[] | null; openedAt: number; children: ReactNode }

/** One list of open requests for the whole staff app: Home, the Requests view, the number in the menu and the popup. */
export function RequestsProvider({ restaurantId, initial, openedAt, children }: Props) {
  const { preferences } = usePreferences()
  const [{ requests, now }, setLoaded] = useState({ requests: initial ?? [], now: openedAt })
  const isOn = initial !== null
  const turn = useRef(0)
  const seenKey = `mep-requests-seen-${restaurantId}`
  const soundKey = `mep-requests-sound-${restaurantId}`
  const seenUntil = useSyncExternalStore(watchSeen, () => read(seenKey), () => null)

  const refresh = useCallback(async () => {
    const mine = ++turn.current
    const list = await getOpenRequests(supabase, restaurantId)
    // Without a connection the old list stays. An older answer never replaces a newer one.
    if (list && mine === turn.current) setLoaded({ requests: list, now: Date.now() })
  }, [restaurantId])

  useEffect(() => {
    if (!isOn) return
    const timer = setInterval(refresh, CHECK_EVERY)
    const onVisible = () => { if (document.visibilityState === 'visible') refresh() }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [isOn, refresh])

  // The first time on a device: only what comes from now on is new.
  useEffect(() => {
    if (isOn && read(seenKey) === null) write(seenKey, new Date(openedAt).toISOString())
  }, [isOn, seenKey, openedAt])

  useEffect(prepareSound, [])

  const fresh = useMemo(() => newRequests(requests, seenUntil), [requests, seenUntil])

  // Once per request, also with several tabs open.
  const newest = fresh.length ? latestOf(fresh, fresh[0].created_at) : null
  const hasSound = preferences.requestSound === 'on'
  useEffect(() => {
    if (!newest || Date.parse(read(soundKey) ?? '') >= Date.parse(newest)) return
    write(soundKey, newest)
    if (hasSound) playSound()
  }, [newest, hasSound, soundKey])

  const markSeen = useCallback(() => {
    const seen = read(seenKey)
    if (seen !== null) write(seenKey, latestOf(requests, seen))
  }, [requests, seenKey])

  const value = useMemo(() => ({ requests, fresh, now, refresh, markSeen }), [requests, fresh, now, refresh, markSeen])
  return <RequestsContext.Provider value={value}>{children}</RequestsContext.Provider>
}
