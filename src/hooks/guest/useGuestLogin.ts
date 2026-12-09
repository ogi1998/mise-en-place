'use client'

import { useEffect, useRef, useState } from 'react'
import type { Language } from '@/lib/i18n/languages'
import { supabaseWidget } from '@/lib/supabase-widget'
import { botCheck, isBotCheckError } from '@/lib/turnstile'

export type GuestLogin = {
  email: string
  first_name: string
  last_name: string
  phone: string | null
  allergens: string[]
}

type LoginError = 'error_google' | 'error_popup' | 'error_too_many' | 'error_code' | 'error_failed' | 'error_check'

/** Who is signed in, with the details of earlier bookings; null when nobody is. */
async function loadLogin(): Promise<GuestLogin | null> {
  const { data: { session } } = await supabaseWidget.auth.getSession()
  if (!session?.user.email) return null
  const response = await fetch('/api/widget/guest', { headers: { Authorization: `Bearer ${session.access_token}` } }).catch(() => null)
  if (response?.status === 401) return null
  const guest = (await response?.json().catch(() => null))?.guest
  const meta = session.user.user_metadata as { full_name?: string; name?: string }
  const [first = '', ...rest] = (meta.full_name ?? meta.name ?? '').trim().split(/\s+/)
  return {
    email: session.user.email,
    first_name: guest?.first_name ?? first,
    last_name: guest?.last_name ?? rest.join(' '),
    phone: guest?.phone ?? null,
    allergens: guest?.allergens ?? [],
  }
}

/**
 * Sign-in of guests with Google (in a pop-up) or a code by email, apart from the staff login. It is for one booking: a
 * login left on the device is ended when the page opens, so nobody books as the person before them. The server checks the
 * same. `onLogin` gets the details when someone signs in with Google. A code email needs the bot check first (#95).
 */
export function useGuestLogin(onLogin: (login: GuestLogin) => void, language: Language) {
  const [login, setLogin] = useState<GuestLogin | null>(null)
  const [isGoogleOpen, setIsGoogleOpen] = useState(false)
  const latest = useRef(onLogin)
  useEffect(() => { latest.current = onLogin })

  useEffect(() => {
    let isShown = true
    async function update() {
      const found = await loadLogin()
      if (!isShown) return
      setIsGoogleOpen(false)
      setLogin(found)
      if (found) latest.current(found)
    }
    function onMessage(event: MessageEvent) {
      if (event.origin === window.location.origin && event.data?.type === 'SUPABASE_AUTH_COMPLETE') update()
    }
    supabaseWidget.auth.signOut({ scope: 'local' })
    window.addEventListener('message', onMessage)
    return () => {
      isShown = false
      window.removeEventListener('message', onMessage)
    }
  }, [])

  async function openGoogle(): Promise<LoginError | null> {
    setIsGoogleOpen(true)
    // Opened before waiting for the address: browsers block windows that don't come straight from a click.
    const [width, height] = [500, 650]
    const left = Math.round(window.screenX + (window.outerWidth - width) / 2)
    const top = Math.round(window.screenY + (window.outerHeight - height) / 2)
    const popup = window.open('', 'GoogleAuth', `width=${width},height=${height},left=${left},top=${top}`)
    const { data, error } = popup
      ? await supabaseWidget.auth.signInWithOAuth({ provider: 'google', options: { skipBrowserRedirect: true, redirectTo: `${window.location.origin}/auth/callback`, queryParams: { prompt: 'select_account' } } })
      : { data: null, error: null }
    if (popup && data?.url) {
      popup.location.href = data.url
      // Closed without signing in.
      const timer = setInterval(() => {
        if (!popup.closed) return
        clearInterval(timer)
        setTimeout(() => setIsGoogleOpen(false), 1500)
      }, 500)
      return null
    }
    popup?.close()
    setIsGoogleOpen(false)
    return popup || error ? 'error_google' : 'error_popup'
  }

  async function sendCode(email: string): Promise<LoginError | null> {
    const captchaToken = await botCheck(language).catch(() => undefined)
    if (captchaToken === undefined) return 'error_check'
    const { error } = await supabaseWidget.auth.signInWithOtp({ email, options: captchaToken ? { captchaToken } : undefined })
    return !error ? null : error.status === 429 ? 'error_too_many' : isBotCheckError(error) ? 'error_check' : 'error_failed'
  }

  async function checkCode(email: string, token: string): Promise<LoginError | null> {
    const { data, error } = await supabaseWidget.auth.verifyOtp({ email, token, type: 'email' })
    if (!error && data.session) {
      // A code works once. Signed in now, so when sending the booking fails the guest just tries again; what they typed stays.
      setLogin({ email, first_name: '', last_name: '', phone: null, allergens: [] })
      return null
    }
    return error?.status === 429 ? 'error_too_many' : 'error_code'
  }

  /** The key for our routes; null when the session has ended. */
  async function getToken(): Promise<string | null> {
    return (await supabaseWidget.auth.getSession()).data.session?.access_token ?? null
  }

  async function signOut() {
    setLogin(null)
    // Only on this device.
    await supabaseWidget.auth.signOut({ scope: 'local' })
  }

  return { login, isGoogleOpen, openGoogle, sendCode, checkCode, getToken, signOut }
}
