'use client'

import { Field, Input, Select } from '@/components/ui/Field'
import { ONLINE_MAX_PARTY } from '@/lib/bookings'
import { EVENT_TEXTS } from '@/lib/i18n/events'
import { VAT_RATES, type EventInput } from '@/schemas/manager/events'
import { defaultPlaces, receiptLine } from '@/services/manager/events/form'
import { asNumber, Choices, PriceInput, Step, type SectionProps } from './FormParts'

type PriceMode = EventInput['price_mode']

const MODES: { value: PriceMode; label: string; note: string }[] = [
  { value: 'person', label: 'Price per person', note: 'Entry fee or workshop' },
  { value: 'menu', label: 'With a menu', note: 'One price per menu' },
  { value: 'free', label: 'Free', note: 'Sign-up only' },
]

const CHANGED = { shouldDirty: true, shouldValidate: true }

/** 'A group of 4 can take up to 2.' */
const examples = (people: number) => (Number.isInteger(people) && people >= 1 && people <= 4 ? `A group of 4 can take up to ${Math.floor(4 / people)}.` : '')

/** With signups, free stays free and paid stays paid; the price itself can still change. */
export default function PriceStep({ form, values, number, freeLocked }: SectionProps & { number: number; freeLocked: boolean }) {
  const { register, setValue, formState: { errors } } = form
  const isPackage = values.kind === 'package'
  const mode: PriceMode = isPackage ? 'person' : values.price_mode
  const isFree = mode === 'free'
  const samplePlaces = isPackage ? 1 : Math.max(values.min_places || 1, Math.min(2, values.max_places || 2))
  const line = receiptLine({ ...values, price_mode: mode }, samplePlaces)

  function pickMode(next: PriceMode) {
    if (next === mode) return
    const places = defaultPlaces(next)
    setValue('price_mode', next, CHANGED)
    setValue('min_places', places.min_places, CHANGED)
    setValue('max_places', places.max_places, CHANGED)
    if (next === 'menu' && !values.courses) setValue('courses', 5, CHANGED)
  }

  return (
    <Step number={number} title="Price" done={isFree || (!!values.price_cents && (mode !== 'menu' || !!values.courses))}>
      {!isPackage && (
        <Choices
          label="Price"
          value={mode}
          options={MODES.map((option) => ({ ...option, disabled: freeLocked && (option.value === 'free') !== isFree }))}
          onChange={pickMode}
        />
      )}
      {freeLocked && <p className="text-label text-quiet">Guests have signed up, so it can’t change between free and paid. A new price counts only for new signups.</p>}

      {isPackage && (
        <Field label="People per package" hint={`The price is for all of them together. ${examples(values.people_per_package)}`} error={errors.people_per_package?.message}>
          {(control) => <Input {...control} {...register('people_per_package', asNumber)} type="number" min={1} max={ONLINE_MAX_PARTY} className="max-w-40" />}
        </Field>
      )}
      {!isFree && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Field label={isPackage ? 'Price of one package (€)' : mode === 'menu' ? 'Price per menu (€)' : 'Price per person (€)'} error={errors.price_cents?.message}>
            {(control) => <PriceInput {...control} cents={values.price_cents} onChange={(cents) => setValue('price_cents', cents, CHANGED)} />}
          </Field>
          {mode === 'menu' && (
            <Field label="Courses" error={errors.courses?.message}>
              {(control) => <Input {...control} {...register('courses', asNumber)} type="number" min={1} max={20} />}
            </Field>
          )}
          <Field label="VAT, included in the price">
            {(control) => (
              <Select {...control} {...register('vat_rate', asNumber)}>
                {VAT_RATES.map((rate) => <option key={rate} value={rate}>{rate} %</option>)}
              </Select>
            )}
          </Field>
          {mode === 'menu' && (
            <Field label="Name of the menu (optional)" className="col-span-2 sm:col-span-3" error={errors.texts?.sl?.menu?.message}>
              {(control) => <Input {...control} {...register('texts.sl.menu')} maxLength={180} placeholder={EVENT_TEXTS.sl.menu} />}
            </Field>
          )}
          <Field label="Days to pay by bank transfer" hint={isPackage ? 'From the day you accept the request. Not paid by then: the table and the package are free again.' : 'The place is held until then.'} error={errors.payment_days?.message}>
            {(control) => <Input {...control} {...register('payment_days', asNumber)} type="number" min={1} max={30} />}
          </Field>
        </div>
      )}

      {!isPackage && (
        <div className="grid grid-cols-2 gap-4 sm:max-w-sm">
          <Field label={mode === 'menu' ? 'Menus per booking, from' : 'People per booking, from'} error={errors.min_places?.message}>
            {(control) => <Input {...control} {...register('min_places', asNumber)} type="number" min={1} max={8} />}
          </Field>
          <Field label="to" error={errors.max_places?.message}>
            {(control) => <Input {...control} {...register('max_places', asNumber)} type="number" min={1} max={8} />}
          </Field>
        </div>
      )}

      <dl className="text-ui">
        {!isPackage && (
          <div className="border-t border-line py-2.5">
            <dt className="text-label font-medium text-muted">How guests are asked</dt>
            <dd lang="sl" className="mt-0.5 text-ink">{EVENT_TEXTS.sl.question[mode]}</dd>
          </div>
        )}
        <div className="border-t border-line pt-2.5">
          <dt className="text-label font-medium text-muted">On the receipt</dt>
          <dd className="mt-0.5 break-words text-ink tabular-nums">{isFree ? 'No receipt for a free event.' : line ?? 'Shows once there is a price.'}</dd>
        </div>
      </dl>
    </Step>
  )
}
