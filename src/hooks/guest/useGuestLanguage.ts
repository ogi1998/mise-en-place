'use client'

import { useState } from 'react'
import { LANGUAGE_COOKIE, type Language } from '@/lib/i18n/languages'

function remember(language: Language) {
  document.cookie = `${LANGUAGE_COOKIE}=${language}; path=/; max-age=31536000; samesite=lax`

  // A language in the link wins over the remembered one, so take it out: otherwise a refresh would undo the
  // guest's choice. No reload, so nothing typed is lost.
  const url = new URL(window.location.href)
  if (url.searchParams.has('lang')) {
    url.searchParams.delete('lang')
    window.history.replaceState(null, '', url)
  }
}

export function useGuestLanguage(initial: Language) {
  const [language, setLanguage] = useState(initial)

  function changeLanguage(next: Language) {
    setLanguage(next)
    remember(next)
  }

  return [language, changeLanguage] as const
}
