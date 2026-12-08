'use client'

import { useState } from 'react'
import { sendChange } from '@/components/manager/send'
import Button from '@/components/ui/Button'
import { Field, Input, Textarea } from '@/components/ui/Field'
import { VOUCHER_CARD_TEXTS } from '@/lib/i18n/voucher-card'
import type { VoucherContact } from '@/schemas/manager/vouchers'
import type { Voucher } from '@/services/manager/vouchers/types'

type Props = { voucher: Voucher; onClose: () => void; onSaved: () => void }

/** Corrects names, address and texts, inside the panel. What was bought stays: for that, cancel it and make a new one. */
export default function VoucherEdit({ voucher, onClose, onSaved }: Props) {
  const address = voucher.delivery_address
  const [firstText, ...otherTexts] = (voucher.dedication ?? VOUCHER_CARD_TEXTS[voucher.language].greeting.join('\n')).split('\n').filter((line) => line.trim())
  const [values, setValues] = useState({
    name: voucher.buyer_name, email: voucher.buyer_email, phone: voucher.buyer_phone ?? '', street: address?.street ?? '', postal_code: address?.postal_code ?? '', city: address?.city ?? '', country: address?.country ?? '',
    gift_for: voucher.recipient_name ?? '', note: voucher.buyer_note ?? '', first: firstText ?? '', second: otherTexts.join(' '),
  })
  const [isSaving, setIsSaving] = useState(false)
  const [problem, setProblem] = useState('')
  const isPosted = voucher.delivery_type === 'physical' && !voucher.is_gift
  const field = (key: keyof typeof values) => ({ value: values[key], onChange: (event: { target: { value: string } }) => setValues({ ...values, [key]: event.target.value }) })

  async function save() {
    const { name, email, phone, street, postal_code, city, country, gift_for, note, first, second } = values
    setIsSaving(true)
    setProblem('')
    const body: VoucherContact = { name, email, phone, gift_for, note, lines: [first, second], address: isPosted ? { street, postal_code, city, country } : null }
    const result = await sendChange<Voucher>(`/api/manager/vouchers/${voucher.id}`, 'PUT', body)
    setIsSaving(false)
    if (result.error !== undefined) return setProblem(result.error)
    onSaved()
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); save() }}>
      {!voucher.is_gift && (
        <>
          <Field label="Buyer">{(control) => <Input {...control} required maxLength={150} {...field('name')} />}</Field>
          <Field label="Email">{(control) => <Input {...control} type="email" required={!!voucher.buyer_email} maxLength={254} {...field('email')} />}</Field>
          <Field label="Phone">{(control) => <Input {...control} type="tel" maxLength={40} {...field('phone')} />}</Field>
        </>
      )}
      {isPosted && (
        <>
          <Field label="Street and number">{(control) => <Input {...control} required maxLength={160} {...field('street')} />}</Field>
          <div className="grid grid-cols-[110px_1fr] gap-3">
            <Field label="Postcode">{(control) => <Input {...control} required maxLength={20} {...field('postal_code')} />}</Field>
            <Field label="Town">{(control) => <Input {...control} required maxLength={100} {...field('city')} />}</Field>
          </div>
        </>
      )}
      <Field label="Text on the voucher, first line">{(control) => <Input {...control} maxLength={500} {...field('first')} />}</Field>
      <Field label="Second line" hint="Leave both empty for your greeting. The voucher PDF is made again.">{(control) => <Input {...control} maxLength={500} {...field('second')} />}</Field>
      <Field label="Gift for (not printed)">{(control) => <Input {...control} maxLength={150} {...field('gift_for')} />}</Field>
      <Field label="Note (not printed)">{(control) => <Textarea {...control} maxLength={280} {...field('note')} />}</Field>
      <p className="text-label text-quiet">What was bought can’t be changed here. If it is wrong, cancel this voucher and make a new one. A receipt that was issued stays as it is.</p>
      {problem && <p role="alert" className="text-ui text-risk">{problem}</p>}
      <div className="flex justify-end gap-2">
        <Button size="lg" disabled={isSaving} onClick={onClose}>Back</Button>
        <Button size="lg" type="submit" variant="primary" disabled={isSaving}>Save</Button>
      </div>
    </form>
  )
}
