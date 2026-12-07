'use client'

import { useId, useState, type ComponentProps, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { zodResolver } from '@hookform/resolvers/zod'
import { Check, Minus, Plus } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { cn } from '@/components/ui/cn'
import { Field, Input, Textarea } from '@/components/ui/Field'
import { formatDate } from '@/lib/dates'
import { EVENT_BOOKING_TEXTS } from '@/lib/i18n/event-booking'
import { EVENT_TEXTS } from '@/lib/i18n/events'
import { FORM_TEXTS, type FormError } from '@/lib/i18n/forms'
import { formatMoney, LOCALES, type Language } from '@/lib/i18n/languages'
import { signupDetailsSchema } from '@/schemas/guest/event-signup'
import type { BookableEvent } from '@/services/guest/events/booking'

type Details = { first_name: string; last_name: string; email: string; phone: string; note: string | null }
type StepKey = 'places' | 'arrival' | 'details' | 'review'

type Props = {
  event: BookableEvent
  restaurantName: string
  language: Language
  /** The server answered with a newer version of the event: it filled up, or places were taken. The steps may disappear, so the page gets the message too. */
  onChanged: (event: BookableEvent, message: string) => void
}

const INPUT = 'h-13! rounded-[14px]! text-base!'

/** Places → arrival → details → summary. Later steps open one after the other; earlier ones can always be changed. */
export default function BookingSteps({ event, restaurantName, language, onChanged }: Props) {
  const router = useRouter()
  const t = EVENT_BOOKING_TEXTS[language]
  const e = EVENT_TEXTS[language]
  const isWaiting = event.offer === 'wait'
  const isFree = event.price_mode === 'free'
  const steps: StepKey[] = event.arrivals.length > 1 ? ['places', 'arrival', 'details', 'review'] : ['places', 'details', 'review']

  const [open, setOpen] = useState(0)
  const [wanted, setWanted] = useState(Math.max(2, event.minPlaces))
  const [arrival, setArrival] = useState(event.arrivals[0] ?? null)
  const [consent, setConsent] = useState(false)
  const [consentMissing, setConsentMissing] = useState(false)
  const [sending, setSending] = useState(false)
  const [message, setMessage] = useState('')
  const id = useId()
  const consentId = `${id}-consent`
  // The limits can shrink while the guest is here.
  const places = Math.min(Math.max(wanted, event.minPlaces), event.maxPlaces)
  const total = places * (event.price_cents ?? 0)

  const { register, handleSubmit, formState: { errors } } = useForm<Details>({
    resolver: zodResolver(signupDetailsSchema as never),
    defaultValues: { first_name: '', last_name: '', email: '', phone: '', note: '' },
    mode: 'onTouched',
  })
  const errorText = (key?: string) => (key ? FORM_TEXTS[language][key as FormError] ?? key : undefined)

  function goTo(step: StepKey) {
    setOpen((current) => Math.max(current, steps.indexOf(step)))
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // After the step has opened.
    setTimeout(() => document.getElementById(`${id}-${step}`)?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' }), 60)
  }

  async function send(details: Details) {
    if (!consent) return setConsentMissing(true)
    setSending(true)
    setMessage('')
    const response = await fetch(`/api/widget/events/${event.id}/signups`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...details, intent: isWaiting ? 'wait' : 'book', places, arrival_time: arrival, language, consent: true }),
    }).catch(() => null)
    const answer = await response?.json().catch(() => null)

    // Stays "sending" until the private link has opened, so a second click can't book twice.
    if (response?.status === 201 && answer?.path) return router.replace(answer.path)
    setSending(false)
    if (response?.status === 409 && answer?.event) {
      const now = answer.event as BookableEvent
      const filled = !isWaiting && now.offer !== 'book'
      const text =
        filled && now.offer === 'wait' ? t.just_filled
          : filled && now.offer === 'full' ? t.just_filled_no_waiting
            : now.offer === 'book' && !isWaiting && now.placesLeft !== null && now.placesLeft < places ? t.only_left(now.placesLeft)
              : t.changed
      setMessage(text)
      return onChanged(now, now.offer === 'full' && filled ? text : '')
    }
    setMessage(response?.status === 404 ? t.closed : t.failed)
  }

  const step = (key: StepKey, title: string, question: string, children: ReactNode) => {
    const index = steps.indexOf(key)
    return (
      <StepSection key={key} id={`${id}-${key}`} number={index + 1} title={title} question={question} state={index < open ? 'done' : index === open ? 'active' : 'locked'}>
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
              <button
                key={time}
                type="button"
                aria-pressed={time === arrival}
                disabled={sending}
                onClick={() => setArrival(time)}
                className={cn(
                  'min-h-13 min-w-22 cursor-pointer rounded-[14px] border-2 px-4 text-[17px] font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                  time === arrival ? 'border-ink bg-selected' : 'border-line-strong bg-surface hover:bg-hover',
                )}
              >
                {time}
              </button>
            ))}
          </div>
          <NextButton onClick={() => goTo('details')}>{t.next}</NextButton>
        </>
      ))}

      {step('details', t.details.title, t.details.question, (
        <form noValidate onSubmit={handleSubmit(() => goTo('review'))}>
          <fieldset disabled={sending} className="grid max-w-[480px] gap-4 sm:grid-cols-2">
            <Field label={t.first_name} error={errorText(errors.first_name?.message)}>{(field) => <Input {...field} {...register('first_name')} autoComplete="given-name" maxLength={60} className={INPUT} />}</Field>
            <Field label={t.last_name} error={errorText(errors.last_name?.message)}>{(field) => <Input {...field} {...register('last_name')} autoComplete="family-name" maxLength={60} className={INPUT} />}</Field>
            <Field label={t.email} error={errorText(errors.email?.message)} className="sm:col-span-2">{(field) => <Input {...field} {...register('email')} type="email" inputMode="email" autoComplete="email" maxLength={254} className={INPUT} />}</Field>
            <Field label={t.phone} error={errorText(errors.phone?.message)} className="sm:col-span-2">{(field) => <Input {...field} {...register('phone')} type="tel" autoComplete="tel" maxLength={26} className={INPUT} />}</Field>
            <Field label={t.note} className="sm:col-span-2">{(field) => <Textarea {...field} {...register('note')} rows={3} maxLength={2000} placeholder={t.note_hint} className="rounded-[14px]! text-base!" />}</Field>
          </fieldset>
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

          <div className="mt-5 flex items-start gap-3">
            <input
              id={consentId}
              type="checkbox"
              checked={consent}
              disabled={sending}
              aria-invalid={consentMissing}
              aria-describedby={consentMissing ? `${consentId}-error` : undefined}
              onChange={(change) => { setConsent(change.target.checked); setConsentMissing(false) }}
              className="mt-0.5 size-6 shrink-0 cursor-pointer accent-ok-edge focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            />
            <label htmlFor={consentId} className={cn('cursor-pointer', consentMissing && 'text-risk')}>{t.consent(restaurantName)}</label>
          </div>
          {consentMissing && <p id={`${consentId}-error`} role="alert" className="mt-2 text-title text-risk">{t.consent_missing}</p>}
          {message && <p role="alert" className="mt-4 rounded-card bg-wait-bg px-4 py-3 font-medium text-wait">{message}</p>}

          <button
            type="button"
            disabled={sending}
            onClick={handleSubmit(send, () => goTo('details'))}
            className="mt-5 flex min-h-14 w-full cursor-pointer items-center justify-center rounded-2xl bg-primary px-6 text-[17px] font-semibold tracking-[0.06em] text-on-primary uppercase transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-default disabled:opacity-45"
          >
            {sending ? t.sending : isWaiting ? t.join_waiting : isFree ? t.sign_up : t.book(formatMoney(total / 100, language))}
          </button>
        </div>
      ))}
    </div>
  )
}

type SectionProps = { id: string; number: number; title: string; question: string; state: 'done' | 'active' | 'locked'; children: ReactNode }

function StepSection({ id, number, title, question, state, children }: SectionProps) {
  return (
    <section id={id} aria-label={title} inert={state === 'locked'} className={cn('scroll-mt-4 border-t border-line py-7 transition-opacity first-of-type:border-t-0 first-of-type:pt-0', state === 'locked' && 'opacity-30')}>
      <h2 className="mb-5 flex items-start gap-3.5 font-display text-[27px] leading-[1.08] font-semibold md:text-[32px]">
        <span className={cn('flex size-[30px] shrink-0 items-center justify-center rounded-full font-sans text-title tabular-nums', state === 'active' ? 'bg-primary text-on-primary' : state === 'done' ? 'bg-ok-bg text-ok' : 'bg-control text-muted')}>
          {state === 'done' ? <Check size={16} aria-hidden /> : number}
        </span>
        <span>{title}. <span className="text-quiet">{question}</span></span>
      </h2>
      {children}
    </section>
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

function RoundButton(props: ComponentProps<'button'>) {
  return (
    <button
      type="button"
      className="flex h-14 cursor-pointer items-center justify-center rounded-2xl border border-line-strong bg-surface transition-colors enabled:hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-default disabled:opacity-30"
      {...props}
    />
  )
}

function NextButton(props: ComponentProps<'button'>) {
  return (
    <button
      type="button"
      className="mt-5 inline-flex min-h-13 cursor-pointer items-center rounded-[14px] bg-selected px-6 text-base font-semibold transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      {...props}
    />
  )
}
