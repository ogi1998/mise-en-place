import { useState } from 'react'
import { useWatch, type UseFormReturn } from 'react-hook-form'
import Button from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Field'
import { getPayee, missingForBankTransfer } from '@/lib/payments/bank-transfer'
import type { GeneralFormData } from '@/schemas/manager/settings/general'
import QrTestPanel from './QrTestPanel'

/** The one set of business and bank details; vouchers, event payments and receipts all read from it (#44). */
export default function BusinessSection({ form }: { form: UseFormReturn<GeneralFormData> }) {
  const { register, control, formState: { errors } } = form
  const [testing, setTesting] = useState(false)
  const values = useWatch({ control }) as GeneralFormData
  const missing = missingForBankTransfer(values)

  function text(name: keyof GeneralFormData, label: string, options: { hint?: string; className?: string; maxLength?: number; type?: string } = {}) {
    return (
      <Field label={label} hint={options.hint} error={errors[name]?.message} className={options.className}>
        {(props) => <Input {...props} type={options.type ?? 'text'} maxLength={options.maxLength ?? 120} {...register(name)} />}
      </Field>
    )
  }

  return (
    <section aria-labelledby="business-title" className="rounded-card border border-line bg-panel p-5">
      <h2 id="business-title" className="text-title font-semibold text-ink">Business and bank</h2>
      <p className="mt-1 mb-4 text-ui text-muted">
        Used for every payment and document: vouchers, events and receipts. Address, email and phone are also shown at the bottom of the guest pages.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        {text('business_name', 'Business name', { hint: 'The registered name, as on invoices.', className: 'sm:col-span-2' })}
        {text('address', 'Street and number', { className: 'sm:col-span-2' })}
        {text('postal_code', 'Postal code', { maxLength: 10 })}
        {text('city', 'City')}
        {text('email', 'Email', { type: 'email', hint: 'New bookings and voucher orders are sent here, and guests’ replies. Empty = no notices.' })}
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

      <Button className="mt-3" disabled={missing.length > 0} onClick={() => setTesting(true)}>Test the QR code</Button>
      <QrTestPanel open={testing} onClose={() => setTesting(false)} payee={getPayee(values)} />
    </section>
  )
}
