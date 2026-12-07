'use client'

import { useState } from 'react'
import { GUEST_THEME_COOKIE } from '@/lib/guest-theme'
import type { Theme } from '@/lib/ui-preferences'

/** Light or dark for a guest page; the server reads the same cookie, so there is no flash on the next page. */
export function useGuestTheme(initial: Theme) {
  const [theme, setTheme] = useState(initial)

  function changeTheme(next: Theme) {
    setTheme(next)
    document.cookie = `${GUEST_THEME_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`
  }

  return [theme, changeTheme] as const
}
