'use client'

import type { z } from 'zod'
import { useEffect, useId, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { zodResolver } from '@hookform/resolvers/zod'
import { Minus, Plus } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { CodeForm, SignIn } from '@/components/guest/SignIn'
import { ChoiceButton, NextButton, RoundButton, scrollToStep, SendButton, STEP_INPUT, StepCheckbox, StepMessage, StepSection } from '@/components/guest/Steps'
import { cn } from '@/components/ui/cn'
import { Field, Input, Textarea } from '@/components/ui/Field'
import { useGuestLogin } from '@/hooks/guest/useGuestLogin'
import { formatDate } from '@/lib/dates'
import { EVENT_BOOKING_TEXTS } from '@/lib/i18n/event-booking'
import { EVENT_TEXTS } from '@/lib/i18n/events'
import { FORM_TEXTS, type FormError } from '@/lib/i18n/forms'
import { formatMoney, LOCALES, type Language } from '@/lib/i18n/languages'
import { TABLE_TEXTS } from '@/lib/i18n/table-booking'
import { signupDetailsSchema } from '@/schemas/guest/event-signup'
import type { BookableEvent } from '@/services/guest/events/booking'

type Details = { first_name: string; last_name: string; email: string; phone: string; note: string | null }
type StepKey = 'places' | 'arrival' | 'details' | 'review' | 'code'

type Props = {
  event: BookableEvent
  restaurantName: string
  language: Language
  /** The server answered with a newer version of the event: it filled up, or places were taken. The steps may disappear, so the page gets the message too. */
  onChanged: (event: BookableEvent, message: string) => void
}

/** Places → arrival → details → summary → code from the email (when not signed in). Later steps open one after the other; earlier ones can always be changed. */
export default function BookingSteps({ event, restaurantName, language, onChanged }: Props) {
  const router = useRouter()
  const t = EVENT_BOOKING_TEXTS[language]
  const e = EVENT_TEXTS[language]
  const isWaiting = event.offer === 'wait'
  const isFree = event.price_mode === 'free'
  const words = TABLE_TEXTS[language]
  const [isCodeOpen, setIsCodeOpen] = useState(false)
  const steps: StepKey[] = ['places', ...(event.arrivals.length > 1 ? ['arrival' as const] : []), 'details', 'review', ...(isCodeOpen ? ['code' as const] : [])]

  const [open, setOpen] = useState(0)
  const [wanted, setWanted] = useState(Math.max(2, event.minPlaces))
  const [arrival, setArrival] = useState(event.arrivals[0] ?? null)
  const [consent, setConsent] = useState(false)
  const [consentMissing, setConsentMissing] = useState(false)
  const [sending, setSending] = useState(false)
  const [message, setMessage] = useState<{ step: StepKey; text: string } | null>(null)
  /** What the code was sent for. */
  const [details, setDetails] = useState<Details | null>(null)
  const guestLogin = useGuestLogin(() => setIsCodeOpen(false), language)
  const { login, isGoogleOpen } = guestLogin
  const id = useId()
  const consentId = `${id}-consent`
  // The limits can shrink while the guest is here.
  const places = Math.min(Math.max(wanted, event.minPlaces), event.maxPlaces)
  const total = places * (event.price_cents ?? 0)

  const { register, handleSubmit, reset, getValues, formState: { errors } } = useForm<z.input<typeof signupDetailsSchema>, unknown, Details>({
    resolver: zodResolver(signupDetailsSchema),
    defaultValues: { first_name: '', last_name: '', email: '', phone: '', note: '' },
    mode: 'onTouched',
  })
  const errorText = (key?: string) => (key ? FORM_TEXTS[language][key as FormError] ?? key : undefined)

  // Signed in: fill in what is known, keep what was typed.
  useEffect(() => {
    if (!login) return
    const typed = getValues()
    reset({ ...typed, email: login.email, first_name: login.first_name || typed.first_name, last_name: login.last_name || typed.last_name, phone: login.phone ?? typed.phone })
  }, [login, getValues, reset])

  function goTo(step: StepKey) {
    setOpen((current) => Math.max(current, steps.indexOf(step)))
    scrollToStep(`${id}-${step}`)
  }

  async function notMe() {
    await guestLogin.signOut()
    reset({ ...getValues(), email: '', first_name: '', last_name: '', phone: '' })
  }

  async function send(values: Details) {
    const token = await guestLogin.getToken()
    const { first_name, last_name, phone, note } = values
    const response = !token ? null : await fetch(`/api/widget/events/${event.id}/signups`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ first_name, last_name, phone, note, intent: isWaiting ? 'wait' : 'book', places, arrival_time: arrival, language, consent: true }),
    }).catch(() => null)
    const answer = await response?.json().catch(() => null)

    // Stays "sending" until the private link has opened, so a second click can't book twice.
    if (response?.status === 201 && answer?.path) {
      await guestLogin.signOut()
      return router.replace(answer.path)
    }
    setSending(false)
    setIsCodeOpen(false)
    scrollToStep(`${id}-review`)
    if (response?.status === 409 && answer?.event) {
      const now = answer.event as BookableEvent
      const filled = !isWaiting && now.offer !== 'book'
      const text =
        filled && now.offer === 'wait' ? t.just_filled
          : filled && now.offer === 'full' ? t.just_filled_no_waiting
            : now.offer === 'book' && !isWaiting && now.placesLeft !== null && now.placesLeft < places ? t.only_left(now.placesLeft)
              : t.changed
      setMessage({ step: 'review', text })
      return onChanged(now, now.offer === 'full' && filled ? text : '')
    }
    // The login ran out: the next try asks for a code again.
    if (!token || response?.status === 401) await guestLogin.signOut()
    setMessage({ step: 'review', text: response?.status === 404 ? t.closed : t.failed })
  }

  /** Signed in: sends the signup. Otherwise a code goes to the email first. */
  async function book(values: Details) {
    if (!consent) return setConsentMissing(true)
    setDetails(values)
    setMessage(null)
    setSending(true)
    if (login) return send(values)
    const error = await guestLogin.sendCode(values.email)
    setSending(false)
    if (error) return setMessage({ step: 'review', text: words[error] })
    setIsCodeOpen(true)
    scrollToStep(`${id}-code`)
  }

  async function confirm(code: string) {
    if (!details) return
    setSending(true)
    setMessage(null)
    const error = await guestLogin.checkCode(details.email, code)
    if (!error) return send(details)
    setSending(false)
    setMessage({ step: 'code', text: words[error] })
  }

  async function sendAgain() {
    if (!details) return
    const error = await guestLogin.sendCode(details.email)
    setMessage({ step: 'code', text: error ? words[error] : words.code_resent })
  }

  const note = (key: StepKey) => message?.step === key && <StepMessage>{message.text}</StepMessage>
  const active = isCodeOpen ? steps.length - 1 : open
  const sendLabel = isWaiting ? t.join_waiting : isFree ? t.sign_up : t.book(formatMoney(total / 100, language))

  const step = (key: StepKey, title: string, question: string, children: ReactNode) => {
    const index = steps.indexOf(key)
    return (
      <StepSection key={key} id={`${id}-${key}`} number={index + 1} title={title} question={question} state={index < active ? 'done' : index === active ? 'active' : 'locked'}>
        {children}
      </StepSection>
    )
  }

  return (
    <div>
      {isWaiting && !message && <p className="mb-5 rounded-card bg-wait-bg px-4 py-3 font-medium text-wait">{t.full_waiting}</p>}

      {step('places', t.places, e.question[event.price_mode], (
        <>
          <div className="grid max-w-[360px] grid-cols-[1fr_auto_1fr] items-center gap-3">
            <RoundButton aria-label={t.fewer} disabled={sending || places <= event.minPlaces} onClick={() => setWanted(places - 1)}><Minus size={20} /></RoundButton>
            <p aria-live="polite" className="min-w-21 text-center">
              <span className="block font-display text-[44px] leading-none font-semibold tabular-nums">{places}</span>
              <span className="text-title text-muted">{event.price_mode === 'menu' ? t.menus(places) : t.people(places)}</span>
            </p>
            <RoundButton aria-label={t.more} disabled={sending || places >= event.maxPlaces} onClick={() => setWanted(places + 1)}><Plus size={20} /></RoundButton>
          </div>
          <p className="mt-3 text-title text-quiet">{t.range(event.minPlaces, event.maxPlaces)}</p>
          <NextButton onClick={() => goTo(steps[1])}>{t.next}</NextButton>
        </>
      ))}

      {event.arrivals.length > 1 && step('arrival', t.arrival.title, t.arrival.question, (
        <>
          <div role="group" aria-label={t.arrival.title} className="flex flex-wrap gap-2.5">
            {event.arrivals.map((time) => (
              <ChoiceButton key={time} chosen={time === arrival} disabled={sending} onClick={() => setArrival(time)} className="min-w-22">{time}</ChoiceButton>
            ))}
          </div>
          <NextButton onClick={() => goTo('details')}>{t.next}</NextButton>
        </>
      ))}

      {step('details', t.details.title, t.details.question, (
        <form noValidate onChange={() => setIsCodeOpen(false)} onSubmit={handleSubmit(() => goTo('review'))} className="max-w-[480px]">
          <SignIn login={guestLogin} language={language} label={t.signed_in} disabled={sending} onNotMe={notMe} onError={(text) => setMessage({ step: 'details', text })} />
          <fieldset disabled={sending} className="grid min-w-0 gap-4 sm:grid-cols-2">
            <Field label={t.first_name} error={errorText(errors.first_name?.message)}>{(field) => <Input {...field} {...register('first_name')} autoComplete="given-name" maxLength={60} className={STEP_INPUT} />}</Field>
            <Field label={t.last_name} error={errorText(errors.last_name?.message)}>{(field) => <Input {...field} {...register('last_name')} autoComplete="family-name" maxLength={60} className={STEP_INPUT} />}</Field>
            {!login && <Field label={t.email} error={errorText(errors.email?.message)} className="sm:col-span-2">{(field) => <Input {...field} {...register('email')} type="email" inputMode="email" autoComplete="email" maxLength={254} className={STEP_INPUT} />}</Field>}
            <Field label={t.phone} error={errorText(errors.phone?.message)} className="sm:col-span-2">{(field) => <Input {...field} {...register('phone')} type="tel" autoComplete="tel" maxLength={26} className={STEP_INPUT} />}</Field>
            <Field label={t.note} className="sm:col-span-2">{(field) => <Textarea {...field} {...register('note')} rows={3} maxLength={2000} placeholder={t.note_hint} className="rounded-[14px]! text-base!" />}</Field>
          </fieldset>
          {note('details')}
          <NextButton type="submit">{t.next}</NextButton>
        </form>
      ))}

      {step('review', t.review.title, t.review.question, (
        <div className="max-w-[480px]">
          <dl className="rounded-card border border-line-strong bg-surface px-4 py-1">
            <SummaryRow label={formatDate(event.date, LOCALES[language], { weekday: 'long', day: 'numeric', month: 'long' })} value={arrival ?? event.time} />
            <SummaryRow
              label={`${places} ${event.price_mode === 'menu' ? t.menus(places) : t.people(places)}`}
              value={isFree ? e.freeEntry : `${places} × ${formatMoney((event.price_cents ?? 0) / 100, language)}`}
            />
            {!isFree && <SummaryRow label={t.total} value={formatMoney(total / 100, language)} strong />}
          </dl>
          <p className="mt-4 text-title text-muted">
            {isWaiting ? t.waiting_info : event.payUntil ? t.pay_until(formatDate(event.payUntil, LOCALES[language], { day: 'numeric', month: 'long', year: 'numeric' })) : t.nothing_to_pay}
          </p>

          <StepCheckbox id={consentId} checked={consent} disabled={sending} error={consentMissing ? t.consent_missing : undefined} onChange={(checked) => { setConsent(checked); setConsentMissing(false); setIsCodeOpen(false) }}>
            {t.consent(restaurantName)}
          </StepCheckbox>
          {note('review')}

          {!isCodeOpen && <SendButton disabled={sending || isGoogleOpen} onClick={handleSubmit(book, () => goTo('details'))}>{sending ? t.sending : sendLabel}</SendButton>}
        </div>
      ))}

      {isCodeOpen && details && step('code', words.code.title, words.code.question, (
        <CodeForm language={language} sentText={t.code_sent(details.email)} sendLabel={sendLabel} sending={sending} message={note('code')} onConfirm={confirm} onAgain={sendAgain} />
      ))}
    </div>
  )
}

function SummaryRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-4 border-t border-line py-2.5 first:border-t-0">
      <dt className={strong ? 'font-semibold' : 'text-muted'}>{label}</dt>
      <dd className={cn('text-right font-semibold tabular-nums', strong && 'text-[20px]')}>{value}</dd>
    </div>
  )
}
