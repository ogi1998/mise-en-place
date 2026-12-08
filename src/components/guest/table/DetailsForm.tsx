'use client'

import { useEffect, useId, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { SignIn } from '@/components/guest/SignIn'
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
export default function DetailsForm({ restaurantName, language, login: guestLogin, sending, isCodeOpen, onChanged, onSubmit, onError }: Props) {
  const { login, isGoogleOpen, signOut } = guestLogin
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
      <SignIn login={guestLogin} language={language} label={t.signed_in} disabled={sending} onNotMe={notMe} onError={onError} />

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
