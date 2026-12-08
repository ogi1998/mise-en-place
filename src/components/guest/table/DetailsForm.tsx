'use client'

import { useEffect, useId, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { ChoiceButton, SendButton, STEP_INPUT, StepCheckbox } from '@/components/guest/Steps'
import { cn } from '@/components/ui/cn'
import { Field, Input, Select, Textarea } from '@/components/ui/Field'
import type { useGuestLogin } from '@/hooks/guest/useGuestLogin'
import { EU_ALLERGENS } from '@/lib/allergens'
import { DIAL_CODES } from '@/lib/dial-codes'
import { BOOKING_TEXTS } from '@/lib/i18n/booking'
import { FORM_TEXTS, type FormError } from '@/lib/i18n/forms'
import type { Language } from '@/lib/i18n/languages'
import { TABLE_TEXTS } from '@/lib/i18n/table-booking'
import { bookingNotes, fullPhone, MAX_NOTES } from '@/schemas/guest/booking'
import { emailField, nameField, phoneField } from '@/schemas/guest/fields'

const schema = z
  .object({ first_name: nameField, last_name: nameField, email: emailField, dial: z.string(), phone: z.string(), allergy_note: z.string(), note: z.string() })
  .superRefine(({ dial, phone }, context) => {
    if (phone.trim() && !phoneField.safeParse(fullPhone(dial, phone)).success) context.addIssue({ code: 'custom', path: ['phone'], message: 'error_phone' })
  })

type Values = z.infer<typeof schema>

export type TableDetails = {
  /** For the code; the booking itself uses the email of the login. */
  email: string
  booking: { first_name: string; last_name: string; phone: string; notes: string | null; allergens: string[]; consent: true; newsletter: boolean }
}

type Props = {
  restaurantName: string
  language: Language
  login: ReturnType<typeof useGuestLogin>
  sending: boolean
  /** The code was sent: its step has the button now. */
  isCodeOpen: boolean
  /** Something changed after the code was sent. */
  onChanged: () => void
  onSubmit: (details: TableDetails) => void
  onError: (text: string) => void
}

/** Who books, allergies, a note and consent. Signed-in guests find what they gave last time. */
export default function DetailsForm({ restaurantName, language, login: { login, isGoogleOpen, openGoogle, signOut }, sending, isCodeOpen, onChanged, onSubmit, onError }: Props) {
  const t = TABLE_TEXTS[language]
  const words = BOOKING_TEXTS[language]
  const id = useId()
  const [hasAllergy, setHasAllergy] = useState(false)
  const [allergens, setAllergens] = useState<string[]>([])
  const [consent, setConsent] = useState(false)
  const [newsletter, setNewsletter] = useState(false)
  const [tried, setTried] = useState(false)

  const { register, handleSubmit, control, reset, getValues, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { first_name: '', last_name: '', email: '', dial: '+386', phone: '', allergy_note: '', note: '' },
    mode: 'onTouched',
  })
  const [allergyNote, note] = useWatch({ control, name: ['allergy_note', 'note'] })
  const usedByAllergy = hasAllergy ? allergyNote.length : 0
  const left = MAX_NOTES - usedByAllergy - note.length
  const isAllergyMissing = hasAllergy && !allergens.length && !allergyNote.trim()
  const errorText = (key?: string) => (key ? FORM_TEXTS[language][key as FormError] ?? key : undefined)

  // Signed in (again): fill in what is known, keep what was typed about this visit.
  const [filledFor, setFilledFor] = useState<string | null>(null)
  if (login && login.email !== filledFor) {
    setFilledFor(login.email)
    const known = login.allergens.filter((allergen) => EU_ALLERGENS.includes(allergen))
    if (known.length) {
      setHasAllergy(true)
      setAllergens(known)
    }
  }
  useEffect(() => {
    if (!login) return
    const typed = getValues()
    reset({ ...typed, email: login.email, first_name: login.first_name || typed.first_name, last_name: login.last_name || typed.last_name, phone: login.phone ?? typed.phone })
  }, [login, getValues, reset])

  async function notMe() {
    await signOut()
    setFilledFor(null)
    setHasAllergy(false)
    setAllergens([])
    reset({ ...getValues(), email: '', first_name: '', last_name: '', phone: '' })
  }

  async function google() {
    const error = await openGoogle()
    if (error) onError(t[error])
  }

  function submit(values: Values) {
    if (isAllergyMissing || !consent) return
    onSubmit({
      email: values.email,
      booking: {
        first_name: values.first_name, last_name: values.last_name, phone: fullPhone(values.dial, values.phone),
        notes: bookingNotes(hasAllergy ? values.allergy_note : '', values.note),
        allergens: hasAllergy ? allergens : [], consent: true, newsletter,
      },
    })
  }

  return (
    <form
      noValidate
      onChange={() => { if (isCodeOpen) onChanged() }}
      onSubmit={(event) => { setTried(true); handleSubmit(submit)(event) }}
      className="max-w-[480px]"
    >
      {login ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-card border border-line-strong bg-surface px-4 py-3">
          <p className="min-w-0"><span className="block text-title text-muted">{t.signed_in}</span><span className="font-semibold break-all">{login.email}</span></p>
          <button type="button" disabled={sending} onClick={notMe} className="min-h-11 cursor-pointer text-title underline underline-offset-4">{t.not_you}</button>
        </div>
      ) : (
        <>
          <button
            type="button"
            disabled={sending || isGoogleOpen}
            onClick={google}
            className="flex min-h-13 w-full cursor-pointer items-center justify-center gap-3 rounded-[14px] border border-line-strong bg-surface px-4 font-semibold transition-colors enabled:hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-default disabled:opacity-45"
          >
            <GoogleMark /> {isGoogleOpen ? t.google_waiting : t.google}
          </button>
          <div className="my-4 flex items-center gap-3 text-title text-quiet before:h-px before:flex-1 before:bg-line-strong after:h-px after:flex-1 after:bg-line-strong">{t.or}</div>
        </>
      )}

      <fieldset disabled={sending} className="grid min-w-0 gap-4 sm:grid-cols-2">
        <Field label={t.first_name} error={errorText(errors.first_name?.message)}>{(field) => <Input {...field} {...register('first_name')} autoComplete="given-name" maxLength={60} className={STEP_INPUT} />}</Field>
        <Field label={t.last_name} error={errorText(errors.last_name?.message)}>{(field) => <Input {...field} {...register('last_name')} autoComplete="family-name" maxLength={60} className={STEP_INPUT} />}</Field>
        {!login && <Field label={t.email} error={errorText(errors.email?.message)} className="sm:col-span-2">{(field) => <Input {...field} {...register('email')} type="email" inputMode="email" autoComplete="email" maxLength={254} className={STEP_INPUT} />}</Field>}
        <Field label={t.phone} error={errorText(errors.phone?.message)} className="sm:col-span-2">
          {(field) => (
            <div className="grid grid-cols-[112px_minmax(0,1fr)] gap-2">
              <Select {...register('dial')} aria-label={t.dial_code} className={STEP_INPUT}>
                {DIAL_CODES.map(([country, code]) => <option key={country} value={code}>{country} {code}</option>)}
              </Select>
              <Input {...field} {...register('phone')} type="tel" autoComplete="tel" maxLength={26} className={STEP_INPUT} />
            </div>
          )}
        </Field>

        <div className="sm:col-span-2">
          <div className="flex items-center justify-between gap-4">
            <p id={`${id}-allergy`}>{t.allergy_question}<span className="block text-title text-quiet">{t.allergy_hint}</span></p>
            <div role="group" aria-labelledby={`${id}-allergy`} className="flex shrink-0 gap-2">
              {[false, true].map((answer) => (
                <ChoiceButton key={String(answer)} chosen={answer === hasAllergy} onClick={() => { setHasAllergy(answer); if (isCodeOpen) onChanged() }} className="min-h-11 text-base">{answer ? t.yes : t.no}</ChoiceButton>
              ))}
            </div>
          </div>
          {hasAllergy && (
            <div className="mt-4">
              <div role="group" aria-label={t.allergens} className="mb-4 flex flex-wrap gap-2">
                {EU_ALLERGENS.map((allergen) => {
                  const isPicked = allergens.includes(allergen)
                  return (
                    <button
                      key={allergen}
                      type="button"
                      aria-pressed={isPicked}
                      onClick={() => { setAllergens(isPicked ? allergens.filter((other) => other !== allergen) : [...allergens, allergen]); if (isCodeOpen) onChanged() }}
                      className={cn('min-h-11 cursor-pointer rounded-full border px-4 text-title font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent', isPicked ? 'border-ink bg-primary text-on-primary' : 'border-line-strong hover:bg-hover')}
                    >
                      {words.allergen_labels[allergen]}
                    </button>
                  )
                })}
              </div>
              <Field label={t.allergy_note} error={tried && isAllergyMissing ? t.allergy_missing : undefined}>
                {(field) => <Textarea {...field} {...register('allergy_note')} rows={2} maxLength={MAX_NOTES - note.length} placeholder={t.allergy_note_hint} className="rounded-[14px]! text-base!" />}
              </Field>
            </div>
          )}
        </div>
        <Field label={t.note} hint={left < 100 ? t.characters_left(left) : undefined} className="sm:col-span-2">
          {(field) => <Textarea {...field} {...register('note')} rows={2} maxLength={MAX_NOTES - usedByAllergy} placeholder={t.note_hint} className="rounded-[14px]! text-base!" />}
        </Field>
      </fieldset>

      <StepCheckbox id={`${id}-consent`} checked={consent} disabled={sending} error={tried && !consent ? t.consent_missing : undefined} onChange={setConsent}>{t.consent(restaurantName)}</StepCheckbox>
      <StepCheckbox id={`${id}-newsletter`} checked={newsletter} disabled={sending} onChange={setNewsletter}>{t.newsletter}</StepCheckbox>
      <p className="mt-4 text-title text-quiet lg:hidden">{t.hold}</p>
      {!isCodeOpen && <SendButton type="submit" disabled={sending || isGoogleOpen}>{sending ? t.sending : t.book}</SendButton>}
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
