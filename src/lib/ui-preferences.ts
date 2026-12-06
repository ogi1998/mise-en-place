/** Per-device display choices. Cookies, so the server renders the right theme at once (no flash). */
export type Theme = 'light' | 'dark'

export const THEME_COOKIE = 'mep-theme'
export const MENU_COOKIE = 'mep-menu'

export function parseTheme(value: string | undefined): Theme {
  return value === 'dark' ? 'dark' : 'light'
}

export function savePreference(name: typeof THEME_COOKIE | typeof MENU_COOKIE, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`
}
