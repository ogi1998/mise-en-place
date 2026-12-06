'use client'

import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import Button from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Field'
import { useToast } from '@/components/ui/Toast'
import { getPayee, missingForBankTransfer } from '@/lib/payments/bank-transfer'
import { formatIban } from '@/lib/payments/iban'
import { supabase } from '@/lib/supabase'
import { businessSchema, type BusinessFormData } from '@/schemas/manager/settings/business'
import { updateSettings } from '@/services/manager/settings/general/queries'
import type { RestaurantSettings } from '@/services/manager/settings/general/types'
import QrTestPanel from './QrTestPanel'

/**
 * The one set of business and bank details; vouchers, event payments and receipts all read from it (#44). Saved with
 * a button, unlike the other settings, so a half-typed IBAN never reaches a guest.
 */
export default function BusinessForm({ restaurantId, initial }: { restaurantId: string; initial: RestaurantSettings }) {
  const { register, control, handleSubmit, reset, formState: { errors, isSubmitting, isDirty } } = useForm<BusinessFormData>({
    resolver: zodResolver(businessSchema),
    defaultValues: {
      business_name: initial.business_name ?? '',
      address: initial.address ?? '',
      postal_code: initial.postal_code ?? '',
      city: initial.city ?? '',
      email: initial.email ?? '',
      phone: initial.phone ?? '',
      vat_id: initial.vat_id ?? '',
      bank_name: initial.bank_name ?? '',
      bank_iban: formatIban(initial.bank_iban ?? ''),
      upn_purpose_code: initial.upn_purpose_code,
    },
  })
  const toast = useToast()
  const [testing, setTesting] = useState(false)
  const values = useWatch({ control }) as BusinessFormData
  const missing = missingForBankTransfer(values)

  async function save(data: BusinessFormData) {
    const { upn_purpose_code, ...details } = data
    const orNull = Object.fromEntries(Object.entries(details).map(([key, value]) => [key, value || null]))
    const { error } = await updateSettings(supabase, restaurantId, { ...orNull, upn_purpose_code })
    if (!error) reset({ ...data, bank_iban: formatIban(data.bank_iban) })
    toast({ message: error ?? 'Business details saved' })
  }

  function text(name: keyof BusinessFormData, label: string, options: { hint?: string; className?: string; maxLength?: number; type?: string } = {}) {
    return (
      <Field label={label} hint={options.hint} error={errors[name]?.message} className={options.className}>
        {(props) => <Input {...props} type={options.type ?? 'text'} maxLength={options.maxLength ?? 120} {...register(name)} />}
      </Field>
    )
  }

  return (
    <form onSubmit={handleSubmit(save)} noValidate aria-labelledby="business-title" className="rounded-card border border-line bg-panel p-5">
      <h2 id="business-title" className="text-title font-semibold text-ink">Business and bank</h2>
      <p className="mt-1 mb-4 text-ui text-muted">
        Used for every payment and document: vouchers, events and receipts. Address, email and phone are also shown at the bottom of the guest pages.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        {text('business_name', 'Business name', { hint: 'The registered name, as on invoices.', className: 'sm:col-span-2' })}
        {text('address', 'Street and number', { className: 'sm:col-span-2' })}
        {text('postal_code', 'Postal code', { maxLength: 10 })}
        {text('city', 'City')}
        {text('email', 'Email', { type: 'email', hint: 'Guests’ replies and your notifications go here. Empty = no notifications.' })}
        {text('phone', 'Phone', { type: 'tel', maxLength: 30 })}
        {text('vat_id', 'VAT ID', { hint: 'Optional, e.g. SI12345678', maxLength: 20 })}
        {text('bank_name', 'Bank', { hint: 'Optional' })}
        {text('bank_iban', 'IBAN', { hint: 'Checked for typing mistakes', maxLength: 42 })}
        {text('upn_purpose_code', 'UPN purpose code', { hint: 'OTHR unless your accountant says otherwise', maxLength: 4 })}
      </div>

      <p role="status" className={`mt-4 rounded-field px-3 py-2 text-ui ${missing.length ? 'bg-wait-bg text-wait' : 'bg-ok-bg text-ok'}`}>
        {missing.length
          ? `Guests can't pay by bank transfer yet. Still needed: ${missing.join(', ')}.`
          : 'Bank transfer is ready: guests see your bank details and a QR code to scan.'}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button type="submit" variant="primary" disabled={isSubmitting || !isDirty}>{isSubmitting ? 'Saving…' : 'Save details'}</Button>
        <Button disabled={missing.length > 0} onClick={() => setTesting(true)}>Test the QR code</Button>
      </div>
      <QrTestPanel open={testing} onClose={() => setTesting(false)} payee={getPayee(values)} />
    </form>
  )
}
