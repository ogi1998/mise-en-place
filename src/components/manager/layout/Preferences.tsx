'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { displayDate, displayTime } from '@/lib/display'
import { DEFAULT_PREFERENCES, savePreference, type PreferenceKey, type Preferences, type Theme } from '@/lib/ui-preferences'

type ContextValue = {
  preferences: Preferences
  setPreference: <K extends PreferenceKey>(key: K, value: Preferences[K]) => void
  /** The theme on screen: 'system' is already resolved. */
  theme: Theme
}

// The default is for shared components on guest pages, which have no provider.
const PreferencesContext = createContext<ContextValue>({ preferences: DEFAULT_PREFERENCES, setPreference: () => {}, theme: 'light' })

const DARK_QUERY = '(prefers-color-scheme: dark)'

function watchSystemTheme(onChange: () => void) {
  const query = window.matchMedia(DARK_QUERY)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

const systemTheme = (): Theme => (window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light')

export function PreferencesProvider({ initial, children }: { initial: Preferences; children: ReactNode }) {
  const [preferences, setPreferences] = useState(initial)
  const system = useSyncExternalStore(watchSystemTheme, systemTheme, () => initial.systemTheme)
  const theme = preferences.theme === 'system' ? system : preferences.theme

  useEffect(() => savePreference('systemTheme', system), [system])

  const setPreference = useCallback<ContextValue['setPreference']>((key, value) => {
    setPreferences((current) => ({ ...current, [key]: value }))
    savePreference(key, value)
  }, [])

  const value = useMemo(() => ({ preferences, setPreference, theme }), [preferences, setPreference, theme])
  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}

export function usePreferences() {
  return useContext(PreferencesContext)
}

/** const { date, time } = useDisplay(); date(event.date, { weekday: 'long' }); time(booking.start_time) */
export function useDisplay() {
  const { dateFormat, clock } = useContext(PreferencesContext).preferences
  return {
    date: (value: string | Date, options?: Parameters<typeof displayDate>[2]) => displayDate(value, dateFormat, options),
    time: (value: string | Date) => displayTime(value, clock),
  }
}

/** A date inside a server component. */
export function DateText({ value, ...options }: { value: string } & NonNullable<Parameters<typeof displayDate>[2]>) {
  return useDisplay().date(value, options)
}
