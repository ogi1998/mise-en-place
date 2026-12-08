'use client'

import { useState, type ReactNode } from 'react'
import { SendButton, STEP_INPUT } from '@/components/guest/Steps'
import { Field, Input } from '@/components/ui/Field'
import type { useGuestLogin } from '@/hooks/guest/useGuestLogin'
import type { Language } from '@/lib/i18n/languages'
import { TABLE_TEXTS } from '@/lib/i18n/table-booking'

/** Sign-in on the step-by-step guest pages: booking a table and signing up for an event. */

type SignInProps = {
  login: ReturnType<typeof useGuestLogin>
  language: Language
  /** 'Booking as' */
  label: string
  disabled: boolean
  onNotMe: () => void
  onError: (text: string) => void
}

/** Above the details: the Google button, or who is signed in. */
export function SignIn({ login: { login, isGoogleOpen, openGoogle }, language, label, disabled, onNotMe, onError }: SignInProps) {
  const t = TABLE_TEXTS[language]

  async function google() {
    const error = await openGoogle()
    if (error) onError(t[error])
  }

  if (login) {
    return (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-card border border-line-strong bg-surface px-4 py-3">
        <p className="min-w-0"><span className="block text-title text-muted">{label}</span><span className="font-semibold break-all">{login.email}</span></p>
        <button type="button" disabled={disabled} onClick={onNotMe} className="min-h-11 cursor-pointer text-title underline underline-offset-4">{t.not_you}</button>
      </div>
    )
  }
  return (
    <>
      <button
        type="button"
        disabled={disabled || isGoogleOpen}
        onClick={google}
        className="flex min-h-13 w-full cursor-pointer items-center justify-center gap-3 rounded-[14px] border border-line-strong bg-surface px-4 font-semibold transition-colors enabled:hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-default disabled:opacity-45"
      >
        <GoogleMark /> {isGoogleOpen ? t.google_waiting : t.google}
      </button>
      <div className="my-4 flex items-center gap-3 text-title text-quiet before:h-px before:flex-1 before:bg-line-strong after:h-px after:flex-1 after:bg-line-strong">{t.or}</div>
    </>
  )
}

type CodeFormProps = {
  language: Language
  /** 'We sent a code to …' */
  sentText: string
  sendLabel: string
  sending: boolean
  message: ReactNode
  onConfirm: (code: string) => void
  onAgain: () => void
}

/** The last step: the code from the email. */
export function CodeForm({ language, sentText, sendLabel, sending, message, onConfirm, onAgain }: CodeFormProps) {
  const t = TABLE_TEXTS[language]
  const [code, setCode] = useState('')
  return (
    <form noValidate onSubmit={(event) => { event.preventDefault(); if (!sending && code.length >= 6) onConfirm(code) }} className="max-w-[480px]">
      <p className="mb-4 break-words text-muted">{sentText}</p>
      <Field label={t.code_label}>
        {(field) => (
          <Input
            {...field}
            value={code}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={10}
            disabled={sending}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 8))}
            className={`${STEP_INPUT} text-center text-[22px]! tracking-[0.3em] tabular-nums`}
          />
        )}
      </Field>
      {message}
      <SendButton type="submit" disabled={sending || code.length < 6}>{sending ? t.sending : sendLabel}</SendButton>
      <button type="button" disabled={sending} onClick={onAgain} className="mt-3 min-h-11 cursor-pointer text-title text-muted underline underline-offset-4 hover:text-ink">{t.code_again}</button>
    </form>
  )
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  )
}
