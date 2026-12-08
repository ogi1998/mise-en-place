'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { PressButton, PriceInput } from '@/components/manager/events/form/FormParts'
import { sendChange } from '@/components/manager/send'
import Button from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Field'
import Segmented from '@/components/ui/Segmented'
import { useToast } from '@/components/ui/Toast'
import Toggle from '@/components/ui/Toggle'
import { formatMoney } from '@/lib/i18n/languages'
import { COURSES, possibleGlasses, voucherNumber, type Courses, type Glasses } from '@/lib/voucher-settings'
import { voucherSettingsSchema, type VoucherSettingsInput } from '@/schemas/manager/settings/vouchers'
import type { VoucherNumbers } from '@/services/vouchers/settings'
import { SettingRow, SettingsPanel } from './SettingsParts'

type Key = keyof VoucherSettingsInput
type SwitchKey = { [K in Key]: VoucherSettingsInput[K] extends boolean ? K : never }[Key]
type PriceKey = Extract<Key, `${string}_cents`>

const OFFER: { key: SwitchKey; label: string; hint: string }[] = [
  { key: 'offer_menu', label: 'Tasting menu', hint: '5, 7 or 9 courses, for 2 to 4 guests' },
  { key: 'offer_wine', label: 'Wine with the menu', hint: 'The glasses per menu are set below' },
  { key: 'offer_stay', label: 'Overnight stay with breakfast', hint: 'For 2 guests, 1 to 3 nights' },
  { key: 'offer_value', label: 'Value voucher', hint: 'An amount between the limits below' },
  { key: 'offer_post', label: 'Envelope by post', hint: 'Printed and posted by you' },
  { key: 'offer_pickup', label: 'Pickup at the desk', hint: 'Free' },
]

const PRICES: { key: PriceKey; label: string }[] = [
  { key: 'menu_5_cents', label: '5 courses, per guest (€)' },
  { key: 'menu_7_cents', label: '7 courses, per guest (€)' },
  { key: 'menu_9_cents', label: '9 courses, per guest (€)' },
  { key: 'wine_glass_cents', label: 'Wine, per glass and guest (€)' },
  { key: 'night_cents', label: 'Room, per night (€)' },
  { key: 'post_cents', label: 'Envelope by post (€)' },
]

const VALUES: { key: PriceKey; label: string }[] = [
  { key: 'value_min_cents', label: 'Value voucher, lowest (€)' },
  { key: 'value_max_cents', label: 'Value voucher, highest (€)' },
  { key: 'value_step_cents', label: 'In steps of (€)' },
]

const RECEIPTS = [{ value: 'racun', label: 'RAČUN' }, { value: 'predracun', label: 'PREDRAČUN' }] as const

type Props = { initial: VoucherSettingsInput; initialNumbers: VoucherNumbers; /** The bank details are complete. */ canPay: boolean; year: string }

/** Everything is saved together with one button, because prices and numbers must not change by a slip. */
export default function VoucherSettings({ initial, initialNumbers, canPay, year }: Props) {
  const toast = useToast()
  const [saved, setSaved] = useState(initial)
  const [values, setValues] = useState(initial)
  const [numbers, setNumbers] = useState(initialNumbers)
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({})
  const [problem, setProblem] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  // The price fields remember what was typed; a new round starts them again.
  const [round, setRound] = useState(0)

  const hasChanges = JSON.stringify(values) !== JSON.stringify(saved)

  function change(changes: Partial<VoucherSettingsInput>) {
    setValues((current) => ({ ...current, ...changes }))
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !(key in changes))))
    setProblem('')
  }

  function cancel() {
    setValues(saved)
    setErrors({})
    setProblem('')
    setRound(round + 1)
  }

  async function save() {
    const parsed = voucherSettingsSchema.safeParse(values)
    if (!parsed.success) {
      setErrors(Object.fromEntries([...parsed.error.issues].reverse().map(({ path, message }) => [path[0], message])))
      return setProblem('Please check the fields marked in red.')
    }
    setIsBusy(true)
    const result = await sendChange<VoucherNumbers>('/api/manager/voucher-settings', 'PUT', parsed.data)
    setIsBusy(false)
    if (result.error !== undefined) return setProblem(result.error)
    const now = { ...parsed.data, first_number: result.first_number }
    setSaved(now)
    setValues(now)
    setNumbers(result)
    toast({ message: 'Voucher settings saved. New prices count for new orders.' })
  }

  const toggle = ({ key, label, hint }: { key: SwitchKey; label: string; hint: string }) => (
    <SettingRow key={key} label={label} hint={hint}>
      <Toggle label={label} checked={values[key]} onChange={(on) => change({ [key]: on })} />
    </SettingRow>
  )
  const price = ({ key, label }: { key: PriceKey; label: string }) => (
    <Field key={key} label={label} error={errors[key]}>
      {/* An empty field is no price; the check says so. */}
      {(control) => <PriceInput {...control} cents={values[key]} onChange={(cents) => change({ [key]: cents as number })} />}
    </Field>
  )

  return (
    <SettingsPanel title="Gift vouchers" description="What guests can order on your website, prices, numbers and receipts. Save at the bottom.">
      {!canPay && (
        <p role="status" className="rounded-field bg-wait-bg px-3 py-2 text-ui text-wait">
          Your bank details are not complete, so guests can’t order yet. Fill them in under <Link href="/settings/general" className="font-medium underline underline-offset-2">Settings › General</Link>.
        </p>
      )}

      <fieldset disabled={isBusy} className="min-w-0 space-y-9">
        <Section title="Website">
          {toggle({ key: 'enabled', label: 'Sell vouchers on the website', hint: 'Off: the voucher page says that orders open soon.' })}
        </Section>

        <Section title="Offer" hint="Guests don’t see what is switched off. You can still issue everything yourself.">
          {OFFER.map(toggle)}
        </Section>

        <Section title="Prices" hint="VAT included. Orders that are already placed keep their price.">
          <div key={round} className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">{PRICES.map(price)}</div>
            <div className="grid gap-4 sm:grid-cols-3">{VALUES.map(price)}</div>
          </div>
          <h3 className="mt-6 text-label font-medium text-muted">Glasses of wine guests can add</h3>
          {COURSES.map((courses) => <PairingRow key={courses} courses={courses} values={values} onChange={change} />)}
        </Section>

        <Section title="Numbers">
          <div className="mt-4 grid items-start gap-4 sm:grid-cols-2">
            <Field
              label={`First voucher number in this app (DM-${year}-…)`}
              error={errors.first_number}
              hint={numbers.can_change ? 'Look up the last number you issued and enter the next one. For a fresh start enter 1.' : 'Can’t change any more, because a voucher has been issued.'}
            >
              {(control) => (
                <Input
                  {...control}
                  type="number"
                  min={1}
                  placeholder="e.g. 36"
                  disabled={!numbers.can_change}
                  value={values.first_number ?? ''}
                  onChange={(event) => change({ first_number: event.target.value === '' ? saved.first_number : Number(event.target.value) })}
                />
              )}
            </Field>
            <p role="status" className="text-ui text-muted sm:pt-7">
              {!numbers.can_change || values.first_number === saved.first_number
                ? numbers.next ? <>The next voucher is <strong className="font-semibold text-ink tabular-nums">{numbers.next}</strong>.</> : 'Not set yet. Until then no voucher can be issued or marked paid.'
                : <>The first voucher will be <strong className="font-semibold text-ink tabular-nums">{voucherNumber(year, values.first_number ?? 0)}</strong>.</>}
            </p>
          </div>
          <p className="mt-3 text-label text-quiet">Numbers start again at 1 every January. Vouchers are valid for 6 months from payment. Gifts from the house get the last number with a letter, like {voucherNumber(year, 35)}A.</p>
        </Section>

        <Section title="Payment and receipt">
          <SettingRow label="Unpaid orders stay open for" hint="From 7 to 14 days.">
            <Field label="Days" error={errors.order_days} className="w-28">
              {(control) => <Input {...control} type="number" min={7} max={14} value={Number.isNaN(values.order_days) ? '' : values.order_days} onChange={(event) => change({ order_days: event.target.value === '' ? NaN : Number(event.target.value) })} />}
            </Field>
          </SettingRow>
          <SettingRow label="Receipt title" hint={values.receipt_title === 'racun' ? 'The guest gets a receipt when the payment is recorded.' : 'No separate receipt: the pro-forma, marked paid, is the receipt.'}>
            <Segmented label="Receipt title" value={values.receipt_title} options={RECEIPTS} onChange={(receipt_title) => change({ receipt_title })} />
          </SettingRow>
        </Section>

        <Section title="Emails">
          {toggle({ key: 'mail_buyer', label: 'Email to the buyer after a website order', hint: 'With the order number and how to pay.' })}
          <p className="mt-3 text-label text-quiet">Emails to you are under <Link href="/settings/notifications" className="underline underline-offset-2">Settings › Notifications</Link>.</p>
        </Section>

        <Section title="Practice mode">
          {toggle({ key: 'practice', label: 'Practice mode', hint: 'New vouchers are samples with their own numbers (VZOREC), marked everywhere, and can always be deleted.' })}
          {values.practice && values.enabled && <p role="status" className="mt-3 rounded-field bg-wait-bg px-3 py-2 text-ui text-wait">Guests can order on your website while you practise. Their orders are samples too, and the page tells them not to pay.</p>}
        </Section>

        <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-2 border-t border-line bg-panel py-3">
          <p role="alert" className="min-w-0 flex-1 text-ui text-risk">{problem}</p>
          {hasChanges && !problem && <p className="text-label text-muted">Not saved yet</p>}
          <Button onClick={cancel} disabled={!hasChanges}>Cancel</Button>
          <Button variant="primary" onClick={save} disabled={!hasChanges}>{isBusy ? 'Saving …' : 'Save settings'}</Button>
        </div>
      </fieldset>
    </SettingsPanel>
  )
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="text-heading font-semibold tracking-tight text-ink">{title}</h2>
      {hint && <p className="mt-0.5 text-label text-quiet">{hint}</p>}
      {children}
    </section>
  )
}

function PairingRow({ courses, values, onChange }: { courses: Courses; values: VoucherSettingsInput; onChange: (changes: Partial<VoucherSettingsInput>) => void }) {
  const chosen = values.pairings[courses]
  const pick = (glasses: Glasses) => {
    const next = chosen.includes(glasses) ? chosen.filter((other) => other !== glasses) : [...chosen, glasses].sort((a, b) => a - b)
    onChange({ pairings: { ...values.pairings, [courses]: next } })
  }
  const menu = values[`menu_${courses}_cents`] || 0
  const glass = Number.isFinite(values.wine_glass_cents) && values.wine_glass_cents !== null ? values.wine_glass_cents : 0

  return (
    <SettingRow label={`${courses} courses`} hint={chosen.length ? chosen.map((count) => `with ${count} glasses ${formatMoney((menu + count * glass) / 100, 'en')} per guest`).join(' · ') : 'No wine with this menu'}>
      <div role="group" aria-label={`Glasses with ${courses} courses`} className="flex gap-1.5">
        {possibleGlasses(courses).map((glasses) => (
          <PressButton key={glasses} pressed={chosen.includes(glasses)} disabled={!values.offer_wine} aria-label={`${glasses} glasses`} onClick={() => pick(glasses)}>{glasses}</PressButton>
        ))}
      </div>
    </SettingRow>
  )
}
