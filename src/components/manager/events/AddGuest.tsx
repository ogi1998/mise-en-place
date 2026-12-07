'use client'

import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useDisplay } from '@/components/manager/layout/Preferences'
import Button from '@/components/ui/Button'
import { Field, Input, Select, Textarea } from '@/components/ui/Field'
import { formatMoney } from '@/lib/i18n/languages'
import { signupSchema, type SignupInput } from '@/schemas/manager/signups'
import { paymentChoices } from '@/services/manager/events/signups'
import type { EventWithTotals } from '@/services/manager/events/types'
import { asNumber } from './form/FormParts'
import { send } from './send'

const PAYMENTS: Record<SignupInput['payment_method'], string> = { bank_transfer: 'Bank transfer', invoice: 'Invoice', none: 'No charge' }
const LANGUAGES: Record<SignupInput['language'], string> = { sl: 'Slovenian', en: 'English', it: 'Italian', de: 'German' }

type Props = { event: EventWithTotals; onAdded: (name: string) => void; onClose: () => void }

export default function AddGuest({ event, onAdded, onClose }: Props) {
  const display = useDisplay()
  const payments = paymentChoices(event)
  const arrivals = event.arrival_times.map((time) => time.slice(0, 5))
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: '', email: '', phone: '', places: 1, note: '', language: 'sl', payment_method: payments[0], arrival_time: arrivals[0] ?? null },
  })
  const [error, setError] = useState('')

  async function add(guest: SignupInput) {
    setError('')
    const result = await send(`/${event.id}/signups`, 'POST', guest)
    if (result.error !== undefined) return setError(result.error)
    onAdded(guest.name)
  }

  return (
    <form noValidate onSubmit={handleSubmit(add)} aria-label="Add a guest" className="grid grid-cols-2 gap-3 rounded-card bg-surface p-4">
      <Field label="Name" error={errors.name?.message} className="col-span-2">
        {(control) => <Input {...control} {...register('name')} autoFocus autoComplete="off" maxLength={150} />}
      </Field>
      <Field label="Email (optional)" error={errors.email?.message} className="col-span-2">
        {(control) => <Input {...control} {...register('email')} type="email" autoComplete="off" maxLength={254} />}
      </Field>
      <Field label="Phone (optional)" error={errors.phone?.message}>
        {(control) => <Input {...control} {...register('phone')} type="tel" autoComplete="off" maxLength={26} />}
      </Field>
      <Field label="Places" error={errors.places?.message}>
        {(control) => <Input {...control} {...register('places', asNumber)} type="number" min={1} max={8} />}
      </Field>
      {arrivals.length > 1 && (
        <Field label="Arrives at" className="col-span-2">
          {(control) => <Select {...control} {...register('arrival_time')}>{arrivals.map((time) => <option key={time} value={time}>{display.time(time)}</option>)}</Select>}
        </Field>
      )}
      <Field label="Language of emails">
        {(control) => <Select {...control} {...register('language')}>{Object.entries(LANGUAGES).map(([code, label]) => <option key={code} value={code}>{label}</option>)}</Select>}
      </Field>
      <Field label="Pays by">
        {(control) => <Select {...control} {...register('payment_method')}>{payments.map((method) => <option key={method} value={method}>{PAYMENTS[method]}</option>)}</Select>}
      </Field>
      <Field label="Note (optional)" error={errors.note?.message} className="col-span-2">
        {(control) => <Textarea {...control} {...register('note')} rows={2} maxLength={2000} />}
      </Field>
      <p className="col-span-2 text-label text-quiet">
        {event.price_mode === 'free' ? 'The event is free.' : event.price_cents ? `${formatMoney(event.price_cents / 100, 'en')} per place.` : 'The event has no price yet, so the guest pays nothing.'} The place is confirmed at once. No email is sent.
      </p>
      {error && <p role="alert" className="col-span-2 text-ui text-risk">{error}</p>}
      <div className="col-span-2 flex justify-end gap-2">
        <Button onClick={onClose} disabled={isSubmitting}>Close</Button>
        <Button type="submit" variant="primary" disabled={isSubmitting}>{isSubmitting ? 'Adding…' : 'Add guest'}</Button>
      </div>
    </form>
  )
}
