'use client'

import { useState, type ReactNode } from 'react'
import {
  ArrowLeft, ArrowRight, Check, Banknote, UtensilsCrossed,
  Wine, Building2, Mail, Package, Printer, CheckCircle2, type LucideIcon,
} from 'lucide-react'
import GuestShell, { type GuestRestaurant } from '@/components/guest/GuestShell'
import { useGuestLanguage } from '@/hooks/guest/useGuestLanguage'
import { formatMoney, type Language } from '@/lib/i18n/languages'
import { FORM_TEXTS, type FormError } from '@/lib/i18n/forms'
import { VOUCHER_TEXTS, voucherItem, type VoucherTexts } from '@/lib/i18n/vouchers'
import { voucherBuyerSchema } from '@/schemas/guest/voucher-order'
import VoucherTemplate from '@/components/manager/vouchers/VoucherTemplate'
import BankTransferBlock from '@/components/payments/BankTransferBlock'
import type { Payee } from '@/lib/payments/bank-transfer'
import { voucherPayment } from '@/services/manager/vouchers/payment'
import type { VoucherType, DeliveryType, Voucher } from '@/services/manager/vouchers/types'
import { today } from '@/lib/dates'
import { isOfferedValue, type VoucherOffer } from '@/lib/voucher-settings'

type Props = {
  restaurantId: string
  restaurant: GuestRestaurant
  /** Off = the page only says that online ordering is not available. */
  enabled: boolean
  offer: VoucherOffer
  /** Practice mode: orders are samples. */
  isPractice: boolean
  payee: Payee | null
  languages: Language[]
  initialLanguage: Language
}

type OrderState = {
  type: VoucherType
  amount: number | null
  courses: number | null
  wine_guests: number | null
  hotel_addon: boolean
  delivery_type: DeliveryType
  delivery_address: { street: string; city: string; postal_code: string; country: string } | null
  buyer_name: string
  buyer_email: string
  buyer_phone: string
  recipient_name: string
  dedication: string
}

type Step = 'type' | 'configure' | 'delivery' | 'details' | 'summary' | 'done'

const DEFAULT_ORDER: OrderState = {
  type: 'value',
  amount: null,
  courses: null,
  wine_guests: null,
  hotel_addon: false,
  delivery_type: 'digital',
  delivery_address: null,
  buyer_name: '',
  buyer_email: '',
  buyer_phone: '',
  recipient_name: '',
  dedication: '',
}

function getStepFlow(type: VoucherType): Step[] {
  if (type === 'hotel_addon') return ['type', 'delivery', 'details', 'summary', 'done']
  return ['type', 'configure', 'delivery', 'details', 'summary', 'done']
}

const inputClass = 'w-full px-3 py-2.5 text-sm border border-[#d8d3ca] rounded-lg bg-white text-[#1a1a18] placeholder:text-[#a09880] focus:outline-none focus:border-[#1a1a18] transition-colors'

type StepProps = {
  order: OrderState
  update: <K extends keyof OrderState>(key: K, value: OrderState[K]) => void
  t: VoucherTexts
  offer: VoucherOffer
}

// ─── Step: Type ───────────────────────────────────────────────────────────────

const TYPE_ICONS: Record<VoucherType, LucideIcon> = {
  value: Banknote,
  experience_menu: UtensilsCrossed,
  wine_pairing: Wine,
  hotel_addon: Building2,
}

function TypeStep({ order, update, t, offer }: StepProps) {
  return (
    <div className="p-6 space-y-4">
      <div>
        <h2 className="font-serif text-xl font-normal text-[#1a1a18]">{t.type_title}</h2>
        <p className="text-[13px] text-[#7a7060] mt-1">{t.type_subtitle}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {offer.types.map(type => {
          const Icon = TYPE_ICONS[type]
          const selected = order.type === type
          return (
            <button
              key={type}
              type="button"
              aria-pressed={selected}
              onClick={() => update('type', type)}
              className={`text-left p-4 rounded-xl border-2 transition-all ${
                selected
                  ? 'border-[#1a1a18] bg-[#1a1a18]'
                  : 'border-[#e8e4dc] bg-white hover:border-[#1a1a18]/40'
              }`}
            >
              <Icon size={20} className={selected ? 'text-[#c9a96e]' : 'text-[#7a7060]'} />
              <p className={`text-[13px] font-semibold mt-2 ${selected ? 'text-[#f5f0e8]' : 'text-[#1a1a18]'}`}>
                {t.types[type].label}
              </p>
              <p className={`text-[11px] mt-0.5 leading-snug ${selected ? 'text-[#f5f0e8]/60' : 'text-[#7a7060]'}`}>
                {t.types[type].description}
              </p>
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ─── Step: Configure ──────────────────────────────────────────────────────────

function ConfigureStep({ order, update, t, offer, language }: StepProps & { language: Language }) {
  const [min, max, step] = [offer.value.min, offer.value.max, offer.value.step].map((cents) => cents / 100)
  return (
    <div className="p-6 space-y-5">
      <div>
        <h2 className="font-serif text-xl font-normal text-[#1a1a18]">{t.configure_title}</h2>
        <p className="text-[13px] text-[#7a7060] mt-1">{t.types[order.type].label}</p>
      </div>

      {order.type === 'value' && (
        <div>
          <label className="block text-xs font-medium text-[#7a7060] mb-1.5">{t.amount}</label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[#7a7060] font-medium">
              €
            </span>
            <input
              type="number"
              min={min}
              max={max}
              step={step}
              placeholder={String(min)}
              value={order.amount ?? ''}
              onChange={e => update('amount', e.target.value ? Number(e.target.value) : null)}
              className={`${inputClass} pl-8`}
            />
          </div>
          <p className="text-[11px] text-[#a09880] mt-1.5">{t.amount_range(formatMoney(min, language), formatMoney(max, language), formatMoney(step, language))}</p>
        </div>
      )}

      {order.type === 'experience_menu' && (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#7a7060] mb-2">{t.courses}</label>
            <div className="flex gap-2">
              {[5, 7, 9].map(n => (
                <button
                  key={n}
                  type="button"
                  onClick={() => update('courses', n)}
                  className={`flex-1 py-3 text-sm font-medium rounded-xl border-2 transition-all ${
                    order.courses === n
                      ? 'border-[#1a1a18] bg-[#1a1a18] text-[#f5f0e8]'
                      : 'border-[#e8e4dc] bg-white text-[#1a1a18] hover:border-[#1a1a18]/40'
                  }`}
                >
                  {t.courses_option(n)}
                </button>
              ))}
            </div>
          </div>

          {offer.canAddStay && <div className="flex items-center justify-between p-4 bg-[#faf9f6] rounded-xl border border-[#e8e4dc]">
            <div>
              <p className="text-[13px] font-medium text-[#1a1a18]">{t.hotel}</p>
              <p className="text-[11px] text-[#7a7060] mt-0.5">{t.hotel_note}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={order.hotel_addon}
              aria-label={t.hotel}
              onClick={() => update('hotel_addon', !order.hotel_addon)}
              className={`relative inline-flex h-[26px] w-[46px] shrink-0 rounded-full border-2 border-transparent transition-colors ${
                order.hotel_addon ? 'bg-[#1a1a18]' : 'bg-[#d8d3ca]'
              }`}
            >
              <span className={`inline-block h-[18px] w-[18px] mt-0.5 rounded-full bg-white shadow transition-transform ${
                order.hotel_addon ? 'translate-x-5' : 'translate-x-0.5'
              }`} />
            </button>
          </div>}
        </div>
      )}

      {order.type === 'wine_pairing' && (
        <div>
          <label className="block text-xs font-medium text-[#7a7060] mb-1.5">{t.wine_guests} ({t.optional})</label>
          <input
            type="number"
            min={1}
            placeholder="2"
            value={order.wine_guests ?? ''}
            onChange={e => update('wine_guests', e.target.value ? Number(e.target.value) : null)}
            className={inputClass}
          />
        </div>
      )}
    </div>
  )
}

// ─── Step: Delivery ───────────────────────────────────────────────────────────

const DELIVERY_ICONS: Record<DeliveryType, LucideIcon> = { digital: Mail, print: Printer, physical: Package }

function DeliveryStep({ order, update, t, offer }: StepProps) {
  return (
    <div className="p-6 space-y-4">
      <div>
        <h2 className="font-serif text-xl font-normal text-[#1a1a18]">{t.delivery_title}</h2>
        <p className="text-[13px] text-[#7a7060] mt-1">{t.delivery_subtitle}</p>
      </div>

      <div className="space-y-2">
        {offer.deliveries.map(type => {
          const Icon = DELIVERY_ICONS[type]
          const selected = order.delivery_type === type
          return (
            <button
              key={type}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                update('delivery_type', type)
                if (type !== 'physical') update('delivery_address', null)
              }}
              className={`w-full flex items-center gap-4 p-4 rounded-xl border-2 text-left transition-all ${
                selected
                  ? 'border-[#1a1a18] bg-[#faf9f6]'
                  : 'border-[#e8e4dc] bg-white hover:border-[#1a1a18]/40'
              }`}
            >
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                selected ? 'bg-[#1a1a18]' : 'bg-[#f0ede6]'
              }`}>
                <Icon size={16} className={selected ? 'text-[#c9a96e]' : 'text-[#7a7060]'} />
              </div>
              <div>
                <p className="text-[13px] font-semibold text-[#1a1a18]">{t.deliveries[type].label}</p>
                <p className="text-[11px] text-[#7a7060]">{t.deliveries[type].description}</p>
              </div>
              <div className={`ml-auto w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center ${
                selected ? 'border-[#1a1a18] bg-[#1a1a18]' : 'border-[#d8d3ca]'
              }`}>
                {selected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
              </div>
            </button>
          )
        })}
      </div>

      {order.delivery_type === 'physical' && (
        <div className="space-y-3 pt-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#a09880]">{t.address}</p>
          <input
            placeholder={t.street}
            value={order.delivery_address?.street ?? ''}
            onChange={e => update('delivery_address', { ...(order.delivery_address ?? { city: '', postal_code: '', country: '' }), street: e.target.value })}
            className={inputClass}
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              placeholder={t.city}
              value={order.delivery_address?.city ?? ''}
              onChange={e => update('delivery_address', { ...(order.delivery_address ?? { street: '', postal_code: '', country: '' }), city: e.target.value })}
              className={inputClass}
            />
            <input
              placeholder={t.postal_code}
              value={order.delivery_address?.postal_code ?? ''}
              onChange={e => update('delivery_address', { ...(order.delivery_address ?? { street: '', city: '', country: '' }), postal_code: e.target.value })}
              className={inputClass}
            />
          </div>
          <input
            placeholder={t.country}
            value={order.delivery_address?.country ?? ''}
            onChange={e => update('delivery_address', { ...(order.delivery_address ?? { street: '', city: '', postal_code: '' }), country: e.target.value })}
            className={inputClass}
          />
        </div>
      )}
    </div>
  )
}

// ─── Step: Details ────────────────────────────────────────────────────────────

type DetailErrors = Partial<Record<'buyer_name' | 'buyer_email' | 'buyer_phone' | 'recipient_name', string>>

function FieldError({ message }: { message?: string }) {
  return message ? <p role="alert" className="mt-1 text-xs text-red-500">{message}</p> : null
}

function DetailsStep({ order, update, t, errors }: Omit<StepProps, 'offer'> & { errors: DetailErrors }) {
  return (
    <div className="p-6 space-y-4">
      <div>
        <h2 className="font-serif text-xl font-normal text-[#1a1a18]">{t.details_title}</h2>
        <p className="text-[13px] text-[#7a7060] mt-1">{t.details_subtitle}</p>
      </div>

      <div className="space-y-3">
        <div>
          <label className="block text-xs font-medium text-[#7a7060] mb-1.5">{t.name} <span className="text-red-400">*</span></label>
          <input
            aria-label={t.name}
            autoComplete="name"
            value={order.buyer_name}
            onChange={e => update('buyer_name', e.target.value)}
            className={inputClass}
          />
          <FieldError message={errors.buyer_name} />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#7a7060] mb-1.5">{t.email} <span className="text-red-400">*</span></label>
          <input
            type="email"
            aria-label={t.email}
            autoComplete="email"
            value={order.buyer_email}
            onChange={e => update('buyer_email', e.target.value)}
            className={inputClass}
          />
          <FieldError message={errors.buyer_email} />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#7a7060] mb-1.5">{t.phone} <span className="text-[#a09880] font-normal">({t.optional})</span></label>
          <input
            type="tel"
            aria-label={t.phone}
            placeholder="+386 41 123 456"
            value={order.buyer_phone}
            onChange={e => update('buyer_phone', e.target.value)}
            className={inputClass}
          />
          <FieldError message={errors.buyer_phone} />
        </div>
      </div>

      <div className="border-t border-[#e8e4dc] pt-4 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#a09880]">{t.recipient} ({t.optional})</p>
        <div>
          <label className="block text-xs font-medium text-[#7a7060] mb-1.5">{t.recipient_name}</label>
          <input
            aria-label={t.recipient_name}
            placeholder={t.recipient_hint}
            value={order.recipient_name}
            onChange={e => update('recipient_name', e.target.value)}
            className={inputClass}
          />
          <FieldError message={errors.recipient_name} />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#7a7060] mb-1.5">{t.message}</label>
          <textarea
            aria-label={t.message}
            placeholder={t.message_hint}
            value={order.dedication}
            onChange={e => update('dedication', e.target.value)}
            maxLength={500}
            rows={3}
            className={`${inputClass} resize-none`}
          />
        </div>
      </div>
    </div>
  )
}

// ─── Step: Summary ────────────────────────────────────────────────────────────

function SummaryStep({ order, item, previewVoucher, restaurantName, t }: {
  order: OrderState
  item: string
  previewVoucher: Voucher
  restaurantName: string
  t: VoucherTexts
}) {
  return (
    <div className="p-6 space-y-5">
      <div>
        <h2 className="font-serif text-xl font-normal text-[#1a1a18]">{t.summary_title}</h2>
        <p className="text-[13px] text-[#7a7060] mt-1">{t.summary_subtitle}</p>
      </div>

      {/* Voucher preview — scaled down */}
      <div className="flex justify-center overflow-hidden">
        <div style={{ transform: 'scale(0.62)', transformOrigin: 'top center', marginBottom: '-160px' }}>
          <VoucherTemplate voucher={previewVoucher} restaurantName={restaurantName} />
        </div>
      </div>

      {/* Order summary */}
      <div className="bg-[#faf9f6] rounded-xl border border-[#e8e4dc] divide-y divide-[#e8e4dc]">
        {[
          { label: t.summary_type, value: item },
          { label: t.summary_delivery, value: t.deliveries[order.delivery_type].label },
          { label: t.summary_for, value: order.recipient_name || order.buyer_name },
          { label: t.summary_email, value: order.buyer_email },
        ].map(row => (
          <div key={row.label} className="flex items-center justify-between px-4 py-2.5">
            <p className="text-xs text-[#7a7060]">{row.label}</p>
            <p className="text-sm text-[#1a1a18] font-medium text-right max-w-[240px] truncate">{row.value}</p>
          </div>
        ))}
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
        <p className="text-[12px] text-amber-800 leading-relaxed">
          {t.summary_payment}
        </p>
      </div>
    </div>
  )
}

// ─── Step: Confirmation ───────────────────────────────────────────────────────

function ConfirmationStep({ voucher, payee, language }: {
  voucher: Voucher
  payee: Payee | null
  language: Language
}) {
  const t = VOUCHER_TEXTS[language]

  return (
    <div className="flex flex-col items-center">
      <div className="w-full max-w-md space-y-6">
        <h1 className="text-center text-page font-semibold">{t.title}</h1>

        <div className="bg-white rounded-2xl border border-[#e8e4dc] p-8 text-center space-y-5">
          <div className="w-14 h-14 rounded-full bg-green-50 flex items-center justify-center mx-auto">
            <CheckCircle2 size={28} className="text-green-600" />
          </div>

          <div>
            <h2 className="font-serif text-2xl font-normal text-[#1a1a18]">{t.done_title}</h2>
            <p className="text-[13px] text-[#7a7060] mt-1">{t.done_subtitle}</p>
          </div>

          <div className="bg-[#1a1a18] rounded-xl px-6 py-4">
            <p className="text-[10px] text-[#c9a96e] uppercase tracking-[0.2em] mb-1">{t.code}</p>
            <p className="font-mono text-2xl font-semibold text-[#c9a96e] tracking-wider">{voucher.code}</p>
            <p className="mt-1.5 text-[11px] text-[#f5f0e8]/70">{t.valid_note}</p>
          </div>

          {payee ? (
            <div className="text-left space-y-3">
              <p className="text-[12px] font-semibold text-[#1a1a18] uppercase tracking-wide">
                {t.pay_title}
              </p>
              <p className="text-[12px] text-[#7a7060]">
                {t.pay_how}
              </p>
              <BankTransferBlock payee={payee} payerName={voucher.buyer_name} language={language} {...voucherPayment(voucher)} />
              <p className="text-[11px] text-[#a09880]">
                {t.pay_after}
              </p>
            </div>
          ) : (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-4 text-left space-y-2">
              <p className="text-[12px] font-semibold text-amber-800 uppercase tracking-wide">{t.next_title}</p>
              <ol className="text-[12px] text-amber-800 space-y-1.5 list-none">
                {t.next_steps(voucher.buyer_email).map((text, index) => (
                  <li key={text} className="flex gap-2"><span className="font-bold">{index + 1}.</span><span>{text}</span></li>
                ))}
              </ol>
            </div>
          )}

          <div className="border-t border-[#e8e4dc] pt-4 space-y-1.5 text-left">
            <p className="text-[11px] text-[#7a7060]">
              <span className="text-[#a09880]">{t.done_email}</span> {voucher.buyer_email}
            </p>
          </div>
        </div>

        <p className="text-center text-[12px] text-[#a09880]">{t.questions}</p>
      </div>
    </div>
  )
}

// ─── Main shell ───────────────────────────────────────────────────────────────

export default function VoucherOrderShell({ restaurantId, restaurant, enabled, offer, isPractice, payee, languages, initialLanguage }: Props) {
  const [language, setLanguage] = useGuestLanguage(initialLanguage)
  const t = VOUCHER_TEXTS[language]
  const [step, setStep] = useState<Step>('type')
  const [order, setOrder] = useState<OrderState>({ ...DEFAULT_ORDER, type: offer.types[0] ?? 'value' })
  const [createdVoucher, setCreatedVoucher] = useState<Voucher | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [failed, setFailed] = useState(false)
  const [showErrors, setShowErrors] = useState(false)
  const steps = getStepFlow(order.type)
  const visibleSteps = steps.filter(s => s !== 'done')
  const stepIndex = steps.indexOf(step)
  const progress = step === 'done' ? visibleSteps.length : visibleSteps.indexOf(step as Exclude<Step, 'done'>)

  function update<K extends keyof OrderState>(key: K, value: OrderState[K]) {
    setOrder(prev => ({ ...prev, [key]: value }))
  }

  // Errors show once the guest tries to continue, then follow the typing.
  const details = voucherBuyerSchema.safeParse(order)
  const detailErrors: DetailErrors = {}
  if (showErrors && !details.success) {
    for (const { path, message } of details.error.issues) {
      detailErrors[path[0] as keyof DetailErrors] ??= FORM_TEXTS[language][message as FormError]
    }
  }

  function next() {
    if (step === 'details' && !details.success) {
      setShowErrors(true)
      return
    }
    const idx = steps.indexOf(step)
    if (idx < steps.length - 1) setStep(steps[idx + 1])
  }

  function back() {
    const idx = steps.indexOf(step)
    if (idx > 0) setStep(steps[idx - 1])
  }

  function canProceed(): boolean {
    switch (step) {
      case 'type': return true
      case 'configure':
        if (order.type === 'value') return isOfferedValue(offer.value, Math.round((order.amount ?? 0) * 100))
        if (order.type === 'experience_menu') return !!order.courses
        return true
      case 'delivery':
        if (order.delivery_type === 'physical') {
          return !!(order.delivery_address?.street?.trim() && order.delivery_address?.city?.trim())
        }
        return true
      case 'details':
      case 'summary':
      case 'done':
      default: return true
    }
  }

  async function handleSubmit() {
    setSubmitting(true)
    setFailed(false)

    try {
      const res = await fetch('/api/widget/vouchers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          restaurant_id: restaurantId,
          type: order.type,
          amount: order.type === 'value' ? order.amount : null,
          courses: order.type === 'experience_menu' ? order.courses : null,
          wine_guests: order.type === 'wine_pairing' ? order.wine_guests : null,
          hotel_addon: order.type === 'experience_menu' ? order.hotel_addon : false,
          delivery_type: order.delivery_type,
          delivery_address: order.delivery_type === 'physical' ? order.delivery_address : null,
          buyer_name: order.buyer_name,
          buyer_email: order.buyer_email,
          buyer_phone: order.buyer_phone || null,
          recipient_name: order.recipient_name || null,
          dedication: order.dedication || null,
          language,
        }),
      })
      if (!res.ok) throw new Error(`voucher order ${res.status}`)
      setCreatedVoucher((await res.json()).voucher)
      setStep('done')
    } catch {
      setFailed(true)
    }
    setSubmitting(false)
  }

  const previewVoucher: Voucher = {
    id: 'preview',
    restaurant_id: restaurantId,
    type: order.type,
    amount: order.amount,
    courses: order.courses,
    wines: null,
    wine_guests: order.wine_guests,
    hotel_addon: order.hotel_addon,
    delivery_type: order.delivery_type,
    delivery_address: order.delivery_address,
    buyer_name: order.buyer_name,
    buyer_email: order.buyer_email,
    buyer_phone: order.buyer_phone || null,
    recipient_name: order.recipient_name || null,
    dedication: order.dedication || null,
    code: `PR-${today().slice(0, 4)}-…`,
    order_number: null,
    voucher_number: null,
    is_gift: false,
    is_practice: isPractice,
    paid_on: null,
    voided_at: null,
    void_reason: null,
    language,
    status: 'awaiting_payment',
    issued_at: null,
    expires_at: null,
    redeemed_at: null,
    redeemed_by_guest_id: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }

  function page(content: ReactNode) {
    return (
      <GuestShell restaurant={restaurant} language={language} languages={languages} onLanguageChange={setLanguage}>
        {isPractice && <p role="status" className="mx-auto mb-6 w-full max-w-md rounded-card bg-wait-bg px-4 py-3 text-center font-semibold text-wait">{t.sample_note}</p>}
        {content}
      </GuestShell>
    )
  }

  if (!enabled || !offer.types.length) {
    return page(
      <div className="m-auto max-w-sm text-center">
        <h1 className="mb-4 text-page font-semibold">{t.title}</h1>
        <p className="text-title text-muted">{t.not_available}</p>
        <p className="mt-1 text-title text-quiet">{t.contact_us}</p>
      </div>,
    )
  }

  if (step === 'done' && createdVoucher) {
    return page(<ConfirmationStep voucher={createdVoucher} payee={payee} language={language} />)
  }

  return page(
    <div className="flex flex-col items-center">
      <div className="w-full max-w-md">
        <h1 className="mb-6 text-center text-page font-semibold">{t.title}</h1>

        {/* Step progress */}
        <div className="flex items-center mb-6">
          {visibleSteps.map((s, i) => (
            <div key={s} className="flex items-center flex-1 last:flex-none">
              <div className="flex flex-col items-center gap-1">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-semibold transition-colors ${
                  i < progress
                    ? 'bg-[#1a1a18] text-[#f5f0e8]'
                    : i === progress
                      ? 'bg-[#1a1a18] text-[#f5f0e8]'
                      : 'bg-[#e8e4dc] text-[#a09880]'
                }`}>
                  {i < progress ? <Check size={12} /> : i + 1}
                </div>
                <span className={`text-[10px] font-medium ${i === progress ? 'text-[#1a1a18]' : 'text-[#a09880]'}`}>
                  {t.steps[s]}
                </span>
              </div>
              {i < visibleSteps.length - 1 && (
                <div className={`flex-1 h-px mx-2 mb-4 ${i < progress ? 'bg-[#1a1a18]' : 'bg-[#e8e4dc]'}`} />
              )}
            </div>
          ))}
        </div>

        {/* Content card */}
        <div className="bg-white rounded-2xl border border-[#e8e4dc] overflow-hidden shadow-sm">
          {step === 'type' && <TypeStep order={order} update={update} t={t} offer={offer} />}
          {step === 'configure' && <ConfigureStep order={order} update={update} t={t} offer={offer} language={language} />}
          {step === 'delivery' && <DeliveryStep order={order} update={update} t={t} offer={offer} />}
          {step === 'details' && <DetailsStep order={order} update={update} t={t} errors={detailErrors} />}
          {step === 'summary' && (
            <SummaryStep
              order={order}
              item={voucherItem(order, language)}
              previewVoucher={previewVoucher}
              restaurantName={restaurant.name}
              t={t}
            />
          )}
        </div>

        {/* Navigation */}
        <div className="flex items-center justify-between mt-5">
          <button
            onClick={back}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm text-[#7a7060] hover:text-[#1a1a18] transition-colors rounded-lg ${
              stepIndex === 0 ? 'invisible' : ''
            }`}
          >
            <ArrowLeft size={14} />
            {t.back}
          </button>

          {step === 'summary' ? (
            <div className="flex flex-col items-end gap-1.5">
              {failed && <p role="alert" className="text-xs text-red-500">{t.error}</p>}
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="flex items-center gap-2 px-6 py-2.5 text-sm bg-[#1a1a18] text-[#f5f0e8] rounded-lg hover:bg-[#2a2a26] disabled:opacity-50 transition-colors font-medium"
              >
                {submitting ? t.submitting : t.submit}
                {!submitting && <ArrowRight size={14} />}
              </button>
            </div>
          ) : (
            <button
              onClick={next}
              disabled={!canProceed()}
              className="flex items-center gap-2 px-6 py-2.5 text-sm bg-[#1a1a18] text-[#f5f0e8] rounded-lg hover:bg-[#2a2a26] disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium"
            >
              {t.continue}
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>
    </div>,
  )
}
