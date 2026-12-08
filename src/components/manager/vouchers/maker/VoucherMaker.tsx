'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Minus, Plus, RotateCcw } from 'lucide-react'
import { Choices } from '@/components/manager/events/form/FormParts'
import { sendChange } from '@/components/manager/send'
import Button from '@/components/ui/Button'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { Field, Input, Textarea } from '@/components/ui/Field'
import IconButton from '@/components/ui/IconButton'
import Segmented from '@/components/ui/Segmented'
import { useToast } from '@/components/ui/Toast'
import Toggle from '@/components/ui/Toggle'
import { formatMoney, LANGUAGE_NAMES, LANGUAGES } from '@/lib/i18n/languages'
import { VOUCHER_CARD_TEXTS } from '@/lib/i18n/voucher-card'
import { openPath } from '@/lib/open-link'
import { COURSES, GLASSES, MAX_GUESTS, MAX_NIGHTS, menuPrice, MIN_GUESTS, possibleGlasses, voucherPrice, type Courses, type Delivery, type Glasses, type VoucherOffer } from '@/lib/voucher-settings'
import type { VoucherDraft } from '@/schemas/manager/voucher-draft'
import { changeDraft, draftOrder, emptyDraft, missingParts } from '@/services/manager/vouchers/draft'
import { voucherLines } from '@/services/manager/vouchers/list'
import type { Voucher } from '@/services/manager/vouchers/types'
import DraftPreview from './DraftPreview'
import { draftSaver, type SaveState } from './draft-saver'

type Props = {
  /** null: a new one */
  saved: { id: string; draft: VoucherDraft } | null
  /** Everything staff can sell, with the prices from the settings */
  offer: VoucherOffer
  today: string
  /** 'DM-2026-36' */
  nextNumber: string | null
  isPractice: boolean
  hasBankDetails: boolean
  hasOwnerEmail: boolean
}

const money = (cents: number) => formatMoney(cents / 100, 'en')
const SAVE_STATES: Record<SaveState, string> = { new: 'Saves as you type', saving: 'Saving…', saved: 'Draft saved', failed: 'Not saved yet. Trying again…' }

/** Staff make a voucher for a customer or a gift from the house (#74). It is a draft until it is issued. */
export default function VoucherMaker({ saved, offer, today, nextNumber, isPractice, hasBankDetails, hasOwnerEmail }: Props) {
  const router = useRouter()
  const toast = useToast()
  const [id] = useState(() => saved?.id ?? crypto.randomUUID())
  const [draft, setDraft] = useState(() => saved?.draft ?? emptyDraft(offer, today))
  const [saveState, setSaveState] = useState<SaveState>(saved ? 'saved' : 'new')
  const [saver] = useState(() => draftSaver(id, setSaveState))
  const [isBusy, setIsBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)

  const { is_gift: isGift, delivery, language } = draft
  const price = voucherPrice(offer, draftOrder(draft))
  const missing = missingParts(draft, offer, today)
  // The voucher number comes with the payment, so an unpaid order can be made before the first number is set.
  const needsFirstNumber = !nextNumber && !isPractice && (isGift || draft.is_paid)
  const greeting = VOUCHER_CARD_TEXTS[language].greeting
  const [first, second] = draft.lines ?? greeting
  const lines = voucherLines({ courses: draft.courses, guests: draft.guests, wines: draft.glasses || null, wine_guests: draft.glasses ? draft.wine_guests : null, nights: draft.nights, price_parts: price.parts })

  useEffect(() => {
    const onHide = () => { if (document.hidden) saver.flush() }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      // Left by the menu: the next page may already have loaded the draft as it was.
      saver.flush().then((hadChanges) => { if (hadChanges) router.refresh() })
    }
  }, [saver, router])

  function change(changes: Partial<VoucherDraft>) {
    const next = changeDraft(draft, changes)
    setDraft(next)
    setProblem('')
    saver.change(next)
    // Reloading the page then opens this draft.
    if (saveState === 'new') window.history.replaceState(null, '', `/vouchers/drafts/${id}`)
  }
  const field = (key: 'name' | 'email' | 'phone' | 'street' | 'postal_code' | 'city' | 'gift_for' | 'note') => ({ value: draft[key], onChange: (event: { target: { value: string } }) => change({ [key]: event.target.value }) })

  async function leave() {
    await saver.flush()
    router.push('/vouchers')
  }

  async function issue() {
    setIsBusy(true)
    setProblem('')
    await saver.stop()
    const result = await sendChange<Voucher>('/api/manager/vouchers', 'POST', { request_id: id, draft, total_cents: isGift ? 0 : price.total })
    if (result.error !== undefined) {
      setIsBusy(false)
      saver.change(draft)
      return setProblem(result.error)
    }
    toast({ message: `Issued: ${result.code}` })
    router.push(openPath('/vouchers', result.id, new Date().getTime()))
  }

  async function remove() {
    setIsBusy(true)
    await saver.stop()
    const result = await sendChange<{ id: string }>(`/api/manager/voucher-drafts/${id}`, 'DELETE')
    setIsBusy(false)
    setIsDeleting(false)
    if (result.error !== undefined) return setProblem(result.error)
    router.push('/vouchers')
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <IconButton label="Back to the vouchers" onClick={leave}><ArrowLeft size={18} /></IconButton>
          <div>
            <h1 className="text-[22px] leading-tight font-semibold tracking-tight text-ink">{isGift ? 'New gift from the house' : 'New voucher'}</h1>
            <p role="status" className={`text-label ${saveState === 'failed' ? 'text-risk' : 'text-quiet'}`}>{SAVE_STATES[saveState]}</p>
          </div>
        </div>
        <div className="flex gap-2">
          {saveState !== 'new' && <Button disabled={isBusy} onClick={() => setIsDeleting(true)}>Delete draft</Button>}
          <Button variant="primary" disabled={isBusy || missing.length > 0 || needsFirstNumber} onClick={issue}>{isBusy && !isDeleting ? 'Issuing…' : isGift ? 'Issue gift' : 'Issue voucher'}</Button>
        </div>
      </header>

      {problem && <p role="alert" className="rounded-card bg-risk-bg px-4 py-3 text-ui text-risk">{problem}</p>}
      {missing.length > 0 && <p className="rounded-card bg-surface px-4 py-3 text-ui text-muted">This draft still needs: {missing.join(', ')}.</p>}
      {needsFirstNumber && <p className="rounded-card bg-wait-bg px-4 py-3 text-ui text-wait">First set your first voucher number in Settings › Gift vouchers.</p>}
      {isPractice && <p className="rounded-card bg-info-bg px-4 py-3 text-ui text-info">Practice mode is on: this becomes a sample (VZOREC) that doesn’t count.</p>}

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex flex-col gap-6">
          <Choices
            label="Who it is for"
            value={isGift ? 'gift' : 'customer'}
            onChange={(value) => change({ is_gift: value === 'gift' })}
            options={[
              { value: 'customer', label: 'For a customer', note: 'With payment and receipt' },
              { value: 'gift', label: 'Gift from the house', note: 'No payment, receipt or email' },
            ]}
          />

          <Section title="The voucher">
            <Segmented label="Kind" value={draft.kind} onChange={(kind) => change({ kind })} options={[{ value: 'menu', label: 'Tasting menu' }, { value: 'value', label: 'Value voucher' }]} />
            {draft.kind === 'menu' ? (
              <>
                <Row label="Courses" hint={`${money(menuPrice(offer, draft.courses))} per guest`}>
                  <Segmented label="Courses" value={String(draft.courses)} onChange={(value) => change({ courses: Number(value) as Courses })} options={COURSES.map((courses) => ({ value: String(courses), label: String(courses) }))} />
                </Row>
                <Row label="Guests" hint={draft.nights > 0 ? 'The room is for two' : undefined}>
                  <Counter label="guests" value={draft.guests} min={MIN_GUESTS} max={draft.nights > 0 ? MIN_GUESTS : MAX_GUESTS} onChange={(guests) => change({ guests })} />
                </Row>
                <Row label="Glasses of wine" hint={`${money(offer.wine_glass_cents)} a glass`}>
                  <Segmented
                    label="Glasses of wine"
                    value={String(draft.glasses)}
                    onChange={(value) => change({ glasses: Number(value) as Glasses | 0 })}
                    options={[{ value: '0', label: 'None' }, ...GLASSES.filter((glasses) => possibleGlasses(draft.courses).includes(glasses)).map((glasses) => ({ value: String(glasses), label: String(glasses) }))]}
                  />
                </Row>
                {draft.glasses > 0 && <Row label="Guests with wine"><Counter label="guests with wine" value={draft.wine_guests} min={1} max={draft.guests} onChange={(wine_guests) => change({ wine_guests })} /></Row>}
                <Row label="Nights with breakfast" hint={`${money(offer.night_cents)} a night, for two. Tourist tax is paid on arrival.`}>
                  <Counter label="nights" value={draft.nights} min={0} max={MAX_NIGHTS} onChange={(nights) => change({ nights })} />
                </Row>
              </>
            ) : (
              <Field label="Value in euros" hint={`${money(offer.value_min_cents)} to ${money(offer.value_max_cents)}, in steps of ${money(offer.value_step_cents)}`} className="max-w-60">
                {(control) => (
                  <Input
                    {...control}
                    type="number"
                    inputMode="numeric"
                    min={offer.value_min_cents / 100}
                    max={offer.value_max_cents / 100}
                    step={offer.value_step_cents / 100}
                    value={draft.value_cents ? draft.value_cents / 100 : ''}
                    onChange={(event) => change({ value_cents: Math.min(10_000_000, Math.max(0, Math.round(Number(event.target.value) * 100) || 0)) })}
                  />
                )}
              </Field>
            )}
          </Section>

          <Section title={isGift ? 'Format and language' : 'Delivery and language'}>
            <Segmented<Delivery>
              label={isGift ? 'Format' : 'Delivery'}
              value={delivery}
              onChange={(value) => change({ delivery: value })}
              options={isGift ? [{ value: 'digital', label: 'A4 to fold' }, { value: 'pickup', label: 'Card to cut out' }] : [{ value: 'digital', label: 'Email' }, { value: 'physical', label: `Post, ${money(offer.post_cents)}` }, { value: 'pickup', label: 'Pickup' }]}
            />
            <Segmented label="Language" value={language} onChange={(value) => change({ language: value })} options={LANGUAGES.map((value) => ({ value, label: LANGUAGE_NAMES[value] }))} />
            <p className="text-label text-quiet">The voucher{isGift ? ' is' : ' and the emails to the buyer are'} in this language.</p>
          </Section>

          <Section title="Text on the voucher">
            <div className="flex items-end gap-2">
              <div className="grid flex-1 gap-3 sm:grid-cols-2">
                <Field label="First line">{(control) => <Input {...control} maxLength={140} value={first} onChange={(event) => change({ lines: [event.target.value, second] })} />}</Field>
                <Field label="Second line">{(control) => <Input {...control} maxLength={140} value={second} onChange={(event) => change({ lines: [first, event.target.value] })} />}</Field>
              </div>
              <IconButton label="Use our greeting again" disabled={!draft.lines} onClick={() => change({ lines: null })}><RotateCcw size={16} /></IconButton>
            </div>
          </Section>

          <Section title={isGift ? 'Only for you' : 'Buyer'}>
            {!isGift && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Name" className="sm:col-span-2">{(control) => <Input {...control} maxLength={150} autoComplete="off" {...field('name')} />}</Field>
                <Field label={draft.mail_buyer ? 'Email' : 'Email (optional)'}>{(control) => <Input {...control} type="email" maxLength={254} autoComplete="off" {...field('email')} />}</Field>
                <Field label="Phone (optional)">{(control) => <Input {...control} type="tel" maxLength={40} autoComplete="off" {...field('phone')} />}</Field>
                {delivery === 'physical' && (
                  <>
                    <Field label="Street and number" className="sm:col-span-2">{(control) => <Input {...control} maxLength={160} autoComplete="off" {...field('street')} />}</Field>
                    <Field label="Postcode">{(control) => <Input {...control} maxLength={20} autoComplete="off" {...field('postal_code')} />}</Field>
                    <Field label="Town">{(control) => <Input {...control} maxLength={100} autoComplete="off" {...field('city')} />}</Field>
                  </>
                )}
              </div>
            )}
            <Field label="Gift for (optional, not printed)">{(control) => <Input {...control} maxLength={150} autoComplete="off" {...field('gift_for')} />}</Field>
            <Field label="Note (optional, not printed)">{(control) => <Textarea {...control} maxLength={280} {...field('note')} />}</Field>
          </Section>

          {!isGift && (
            <Section title="Payment">
              <Segmented label="Payment" value={draft.is_paid ? 'paid' : 'open'} onChange={(value) => change({ is_paid: value === 'paid', paid_on: today })} options={[{ value: 'open', label: 'Waiting for the transfer' }, { value: 'paid', label: 'Already paid' }]} />
              {draft.is_paid && <Field label="Paid on" className="max-w-60">{(control) => <Input {...control} type="date" max={today} value={draft.paid_on} onChange={(event) => change({ paid_on: event.target.value })} />}</Field>}
              {!draft.is_paid && !hasBankDetails && <p className="text-ui text-wait">Your business or bank details are missing, so there is no pro-forma and no payment QR code. Add them in Settings › General.</p>}
            </Section>
          )}

          {!isGift && (
            <Section title="Emails">
              <Switch label="Email to the buyer" hint={draft.is_paid ? 'The voucher and the receipt, with their private link' : 'The payment details and the pro-forma, with their private link'} checked={draft.mail_buyer} onChange={(mail_buyer) => change({ mail_buyer })} />
              <Switch label="Email to the restaurant" hint={hasOwnerEmail ? 'The same notice as for an order from the website' : 'Add your email address in Settings › General first'} checked={draft.mail_owner && hasOwnerEmail} disabled={!hasOwnerEmail} onChange={(mail_owner) => change({ mail_owner })} />
            </Section>
          )}
        </div>

        <aside className="flex flex-col gap-5 lg:sticky lg:top-4">
          <section aria-label="Price" className="rounded-card bg-surface px-[18px] py-4">
            {lines.map(({ text, cents }) => <div key={text} className="flex justify-between gap-4 py-1 text-ui"><span className="text-muted">{text}</span><span className="text-ink tabular-nums">{money(cents)}</span></div>)}
            <div className="mt-1 flex justify-between gap-4 border-t border-line pt-2.5 text-title font-semibold text-ink"><span>{isGift ? 'Value, not charged' : 'Total'}</span><span className="tabular-nums">{money(price.total)}</span></div>
            <p className="mt-2 text-label text-quiet">
              {isPractice ? 'It gets a sample number.' : isGift ? 'It gets the last voucher number plus a letter.' : draft.is_paid ? `It gets the next voucher number${nextNumber ? `, now ${nextNumber}` : ''}.` : 'It gets an order number now, and the voucher number when it is paid.'}
            </p>
          </section>
          <DraftPreview draft={draft} />
        </aside>
      </div>

      <ConfirmDialog open={isDeleting} onClose={() => setIsDeleting(false)} onConfirm={remove} title="Delete this draft?" confirmLabel="Delete draft" cancelLabel="Keep it" danger busy={isBusy}>
        <p>What you entered is gone for good.</p>
      </ConfirmDialog>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col items-stretch gap-3.5 border-t border-line pt-5">
      <h2 className="text-title font-semibold text-ink">{title}</h2>
      {children}
    </section>
  )
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div><p className="text-ui font-medium text-ink">{label}</p>{hint && <p className="text-label text-quiet">{hint}</p>}</div>
      {children}
    </div>
  )
}

function Counter({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  return (
    <div role="group" aria-label={label} className="flex items-center rounded-control bg-control">
      <IconButton label={`Fewer ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}><Minus size={16} /></IconButton>
      <output aria-live="polite" className="w-8 text-center text-title font-semibold text-ink tabular-nums">{value}</output>
      <IconButton label={`More ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}><Plus size={16} /></IconButton>
    </div>
  )
}

function Switch({ label, hint, checked, disabled, onChange }: { label: string; hint: string; checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void }) {
  return <Row label={label} hint={hint}><Toggle label={label} checked={checked} disabled={disabled} onChange={onChange} /></Row>
}
