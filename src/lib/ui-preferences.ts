/**
 * Display choices of this device (Settings › General). Cookies, so the server renders them at once (no flash) and a
 * tablet in the restaurant can look different from the office computer.
 */
export type Theme = 'light' | 'dark'

const CHOICES = {
  theme: ['light', 'dark', 'system'],
  /** What 'system' was last time; the server can't ask the computer. */
  systemTheme: ['light', 'dark'],
  menu: ['closed', 'open'],
  startPage: ['home', 'timetable', 'calendar', 'bookings'],
  dateFormat: ['text', 'dots', 'iso'],
  clock: ['24', '12'],
  weekStart: ['monday', 'sunday'],
  /** With the popup for new requests. */
  requestSound: ['on', 'off'],
} as const

export type PreferenceKey = keyof typeof CHOICES
export type Preferences = { [K in PreferenceKey]: (typeof CHOICES)[K][number] }

const COOKIES: Record<PreferenceKey, string> = {
  theme: 'mep-theme',
  systemTheme: 'mep-system-theme',
  menu: 'mep-menu',
  startPage: 'mep-start',
  dateFormat: 'mep-date',
  clock: 'mep-clock',
  weekStart: 'mep-week',
  requestSound: 'mep-request-sound',
}

const START_PATHS: Record<Preferences['startPage'], string> = {
  home: '/dashboard',
  timetable: '/timetable',
  calendar: '/calendar',
  // The Bookings tab is hidden (#147); devices that chose it start here.
  bookings: '/timetable',
}

/** Unknown or missing values become the first choice. */
export function readPreferences(cookie: (name: string) => string | undefined): Preferences {
  const entries = Object.entries(CHOICES).map(([key, choices]) => {
    const saved = cookie(COOKIES[key as PreferenceKey])
    return [key, (choices as readonly string[]).find((choice) => choice === saved) ?? choices[0]]
  })
  return Object.fromEntries(entries) as Preferences
}

export const DEFAULT_PREFERENCES = readPreferences(() => undefined)

export function savePreference<K extends PreferenceKey>(key: K, value: Preferences[K]) {
  document.cookie = `${COOKIES[key]}=${value}; path=/; max-age=31536000; samesite=lax`
}

/** The page to open after signing in. Only ever one of our own paths. */
export function startPath(cookie: (name: string) => string | undefined): string {
  return START_PATHS[readPreferences(cookie).startPage]
}

export function browserCookie(name: string): string | undefined {
  return document.cookie.split('; ').find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1)
}
