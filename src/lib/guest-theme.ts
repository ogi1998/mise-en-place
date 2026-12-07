import type { Theme } from './ui-preferences'

/** Remembers light or dark on the new guest pages, per device. Apart from the staff app's own choice. */
export const GUEST_THEME_COOKIE = 'mep-guest-theme'

/** Dark unless the guest chose light: that is how the client designed the pages. */
export const toGuestTheme = (value: string | undefined): Theme => (value === 'light' ? 'light' : 'dark')
