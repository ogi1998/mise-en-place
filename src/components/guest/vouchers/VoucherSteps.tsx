'use client'

import { useEffect, useId, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { zodResolver } from '@hookform/resolvers/zod'
import { Minus, Plus } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { CodeForm, SignIn } from '@/components/guest/SignIn'
import { ChoiceButton, NextButton, RoundButton, scrollToStep, SendButton, STEP_INPUT, StepCheckbox, StepMessage, StepSection } from '@/components/guest/Steps'
import { Field, Input } from '@/components/ui/Field'
import { useGuestLogin } from '@/hooks/guest/useGuestLogin'
import { FORM_TEXTS, type FormError } from '@/lib/i18n/forms'
import { formatMoney, type Language } from '@/lib/i18n/languages'
import { TABLE_TEXTS } from '@/lib/i18n/table-booking'
import { VOUCHER_PAGE_TEXTS } from '@/lib/i18n/voucher-page'
import { VOUCHER_TEXTS } from '@/lib/i18n/vouchers'
import {
  COURSES, DELIVERIES, GLASSES, glassesState, MAX_GUESTS, MAX_NIGHTS, menuPrice, MIN_GUESTS, STAY_GUESTS, voucherPrice,
  type Courses, type Refusal, type VoucherOffer,
} from '@/lib/voucher-settings'
import { addressSchema } from '@/schemas/guest/voucher-order'
import { emailField, nameField } from '@/schemas/guest/fields'
import { orderOf, startValue, type VoucherChoice } from './choice'
import OrderSummary from './OrderSummary'

type StepKey = 'kind' | 'wine' | 'stay' | 'delivery' | 'details' | 'code'

const person = z.object({ first_name: nameField, last_name: nameField, email: emailField })
const withAddress = person.extend(addressSchema.shape)
const withoutAddress = person.extend({ street: z.string(), postal_code: z.string(), city: z.string() })
type Details = z.infer<typeof withAddress>

/** Where the guest chooses again after a refusal. */
const REFUSED_STEP: Record<Refusal | 'price', StepKey> = { menu: 'kind', guests: 'kind', value: 'kind', wine: 'wine', stay: 'stay', post: 'delivery', pickup: 'delivery', price: 'details' }

type Props = {
  restaurantId: string
  restaurantName: string
  offer: VoucherOffer
  language: Language
  choice: VoucherChoice
  onChoice: (choice: VoucherChoice) => void
  /** The server answered with what is on offer now. */
  onOffer: (offer: VoucherOffer) => void
  onClosed: () => void
}

/** Voucher → wine → overnight stay → delivery → details → code from the email (when not signed in). A value voucher skips wine and stay. */
export default function VoucherSteps({ restaurantId, restaurantName, offer, language, choice, onChoice, onOffer, onClosed }: Props) {
  const router = useRouter()
  const t = VOUCHER_PAGE_TEXTS[language]
  const words = TABLE_TEXTS[language]
  const v = VOUCHER_TEXTS[language]
  const id = useId()
  const [consent, setConsent] = useState(false)
  const [consentMissing, setConsentMissing] = useState(false)
  const [newsletter, setNewsletter] = useState(false)
  const [isCodeOpen, setIsCodeOpen] = useState(false)
  const [sending, setSending] = useState(false)
  const [message, setMessage] = useState<{ step: StepKey; text: string } | null>(null)
  /** What the code was sent for. */
  const [details, setDetails] = useState<Details | null>(null)
  /** The connection broke while sending: nothing may change until we know, or the guest could order twice. */
  const [unknown, setUnknown] = useState<string | null>(null)
  /** One for this visit of the page: whatever is sent twice, it is one order. */
  const [requestId] = useState(() => crypto.randomUUID())
  const guestLogin = useGuestLogin(() => setIsCodeOpen(false), language)
  const { login, isGoogleOpen } = guestLogin

  const { register, handleSubmit, reset, getValues, formState: { errors } } = useForm<Details>({
    resolver: zodResolver((choice.delivery === 'physical' ? withAddress : withoutAddress) as typeof withAddress),
    defaultValues: { first_name: '', last_name: '', email: '', street: '', postal_code: '', city: '' },
    mode: 'onTouched',
  })
  useEffect(() => {
    if (!login) return
    const typed = getValues()
    reset({ ...typed, email: login.email, first_name: login.first_name || typed.first_name, last_name: login.last_name || typed.last_name })
  }, [login, getValues, reset])

  const isMenu = choice.kind === 'menu'
  const hasWine = offer.offer_wine && COURSES.some((courses) => offer.pairings[courses].length > 0)
  const steps: StepKey[] = [
    'kind', ...(isMenu && hasWine ? ['wine' as const] : []), ...(isMenu && offer.offer_stay ? ['stay' as const] : []), 'delivery', 'details', ...(isCodeOpen ? ['code' as const] : []),
  ]
  const isDone: Record<StepKey, boolean> = {
    kind: choice.kindDone && (choice.kind === 'value' || !!choice.courses), wine: choice.glasses !== null, stay: choice.stayDone, delivery: !!choice.delivery, details: isCodeOpen, code: false,
  }
  const open = steps.findIndex((key) => !isDone[key])
  const isBusy = sending || !!unknown
  const order = orderOf(choice)
  const money = (cents: number) => formatMoney(cents / 100, language)
  const goTo = (key: StepKey) => scrollToStep(`${id}-${key}`)
  const afterStep = (key: StepKey) => goTo(steps[steps.indexOf(key) + 1])

  function change(changes: Partial<VoucherChoice>, note: { step: StepKey; text: string } | null = null) {
    setMessage(note)
    setIsCodeOpen(false)
    onChoice({ ...choice, ...changes })
  }

  function pickCourses(courses: Courses) {
    const keeps = !choice.glasses || glassesState(offer, courses, choice.glasses) === 'ok'
    change({ courses, ...(!keeps && { glasses: null }) })
  }

  function changeGuests(guests: number) {
    // Wine for everyone stays wine for everyone.
    const wineGuests = choice.wineGuests === choice.guests ? guests : Math.min(choice.wineGuests, guests)
    const losesStay = choice.nights > 0 && guests !== STAY_GUESTS
    change({ guests, wineGuests, ...(losesStay && { nights: 0, stayDone: false }) }, losesStay ? { step: 'kind', text: t.stay_removed } : null)
  }

  function changeNights(nights: number) {
    const setsGuests = nights > 0 && choice.guests !== STAY_GUESTS
    change({ nights, ...(setsGuests && { guests: STAY_GUESTS, wineGuests: Math.min(choice.wineGuests, STAY_GUESTS) }) }, setsGuests ? { step: 'stay', text: t.stay_set } : null)
  }

  async function notMe() {
    await guestLogin.signOut()
    reset({ ...getValues(), email: '', first_name: '', last_name: '' })
  }

  /** `body`: as it was sent before, after a lost connection. */
  async function post(body: string) {
    const token = await guestLogin.getToken()
    const response = await fetch('/api/widget/vouchers', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body,
    }).catch(() => null)
    const answer = await response?.json().catch(() => null)

    // Stays "sending" until the private link has opened, so a second click can't order twice.
    if (response?.ok && answer?.path) {
      await guestLogin.signOut()
      return router.replace(answer.path)
    }
    setSending(false)
    // No answer, or only one from the network in between: the order may have arrived.
    if (!response || response.ok || response.status > 500) {
      setUnknown(body)
      return
    }
    setUnknown(null)
    setIsCodeOpen(false)
    if (response.status === 403) return onClosed()
    if (response.status === 409 && answer?.offer) {
      const reason = answer.reason as Refusal | 'price'
      const now = answer.offer as VoucherOffer
      const step = REFUSED_STEP[reason]
      onOffer(now)
      onChoice({
        ...choice,
        ...(reason === 'menu' && { kind: now.offer_value ? 'value' : null, kindDone: false }),
        ...(reason === 'value' && { kind: now.offer_value ? 'value' : now.offer_menu ? 'menu' : null, value: startValue(now), kindDone: false }),
        ...(reason === 'guests' && { guests: STAY_GUESTS, kindDone: false }),
        ...(reason === 'wine' && { glasses: null, wineGuests: choice.guests }),
        ...(reason === 'stay' && { nights: 0, stayDone: false }),
        ...((reason === 'post' || reason === 'pickup') && { delivery: null }),
      })
      // The step itself may be gone with the option.
      const isGone = (step === 'wine' && !now.offer_wine) || (step === 'stay' && !now.offer_stay)
      setMessage({ step: isGone ? 'details' : step, text: t.refused[reason] })
      return goTo(isGone ? 'details' : step)
    }
    // The login ran out: the next try asks for a code again.
    if (response.status === 401) await guestLogin.signOut()
    setMessage({ step: 'details', text: t.failed })
    goTo('details')
  }

  async function send(values: Details) {
    if (!order || !choice.delivery) return
    const { first_name, last_name, street, postal_code, city } = values
    await post(JSON.stringify({
      ...order, restaurant_id: restaurantId, request_id: requestId, first_name, last_name, consent: true, newsletter, language,
      address: choice.delivery === 'physical' ? { street, postal_code, city } : null, total_cents: voucherPrice(offer, order).total,
    }))
  }

  async function tryAgain() {
    if (!unknown) return
    setSending(true)
    await post(unknown)
  }

  /** Signed in: sends the order. Otherwise a code goes to the email first. */
  async function submit(values: Details) {
    if (!consent) return setConsentMissing(true)
    setDetails(values)
    setMessage(null)
    setSending(true)
    if (login) return send(values)
    const error = await guestLogin.sendCode(values.email)
    setSending(false)
    if (error) return setMessage({ step: 'details', text: words[error] })
    setIsCodeOpen(true)
    goTo('code')
  }

  async function confirm(code: string) {
    if (!details) return
    setSending(true)
    setMessage(null)
    const error = await guestLogin.checkCode(details.email, code)
    if (!error) return send(details)
    setSending(false)
    setMessage({ step: 'code', text: words[error] })
  }

  async function sendAgain() {
    if (!details) return
    const error = await guestLogin.sendCode(details.email)
    setMessage({ step: 'code', text: error ? words[error] : words.code_resent })
  }

  const section = (key: StepKey) => {
    const index = steps.indexOf(key)
    const texts = key === 'code' ? words.code : t.steps[key]
    return { id: `${id}-${key}`, number: index + 1, ...texts, state: index < open ? 'done' as const : index === open ? 'active' as const : 'locked' as const }
  }
  const note = (key: StepKey) => message?.step === key && <div className="mb-4"><StepMessage>{message.text}</StepMessage></div>
  const errorText = (key?: string) => (!key ? undefined : key === 'postal_code_error' ? t.postal_code_error : FORM_TEXTS[language][key as FormError] ?? key)

  return (
    <div>
      <StepSection {...section('kind')}>
        {note('kind')}
        <div role="group" aria-label={t.steps.kind.title} className="grid gap-2 sm:grid-cols-2">
          {offer.offer_menu && <KindButton title={t.menu_kind} hint={t.menu_hint} chosen={isMenu} disabled={isBusy} onClick={() => change({ kind: 'menu', kindDone: false })} />}
          {offer.offer_value && <KindButton title={t.value_kind} hint={t.value_hint} chosen={choice.kind === 'value'} disabled={isBusy} onClick={() => change({ kind: 'value', kindDone: false })} />}
        </div>

        {isMenu && (
          <>
            <Label>{t.courses_label}</Label>
            <div role="group" aria-label={t.courses_label} className="grid grid-cols-3 gap-2">
              {COURSES.map((courses) => <BigChoice key={courses} value={courses} text={`${money(menuPrice(offer, courses))} ${t.per_guest}`} label={`${courses} ${t.courses}`} chosen={choice.courses === courses} disabled={isBusy} onClick={() => pickCourses(courses)} />)}
            </div>
            <Label>{t.guests_label}</Label>
            <Stepper value={choice.guests} min={MIN_GUESTS} max={MAX_GUESTS} less={t.fewer_guests} more={t.more_guests} disabled={isBusy} onChange={changeGuests} />
          </>
        )}
        {choice.kind === 'value' && (
          <>
            <Label>{t.value_label}</Label>
            <Stepper value={choice.value} min={offer.value_min_cents} max={offer.value_max_cents} step={offer.value_step_cents} show={money} less={t.less} more={t.more} disabled={isBusy} onChange={(value) => change({ value })} />
            <p className="mt-3 text-title text-quiet">{t.value_range(money(offer.value_min_cents), money(offer.value_max_cents), money(offer.value_step_cents))}</p>
          </>
        )}
        {choice.kind && !choice.kindDone && <NextButton disabled={isBusy || (isMenu && !choice.courses)} onClick={() => { change({ kindDone: true }); afterStep('kind') }}>{words.next}</NextButton>}
      </StepSection>

      {steps.includes('wine') && (
        <StepSection {...section('wine')}>
          {note('wine')}
          <div role="group" aria-label={t.steps.wine.title} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <ChoiceButton chosen={choice.glasses === 0} disabled={isBusy} onClick={() => { change({ glasses: 0 }); afterStep('wine') }} className="min-h-24">{t.no_wine}</ChoiceButton>
            {GLASSES.map((glasses) => {
              const state = choice.courses ? glassesState(offer, choice.courses, glasses) : 'ok'
              const price = choice.courses && money(menuPrice(offer, choice.courses) + glasses * offer.wine_glass_cents)
              const text = state === 'ok' ? [t.glasses(glasses), price].filter(Boolean).join(' · ') : state === 'off' ? t.not_offered : t.from_courses(state)
              return <BigChoice key={glasses} value={glasses} text={text} label={`${glasses} ${t.glasses(glasses)}`} chosen={choice.glasses === glasses} disabled={isBusy || state !== 'ok'} onClick={() => change({ glasses })} />
            })}
          </div>
          {!!choice.glasses && (
            <>
              <Label>{t.wine_guests_label}</Label>
              <Stepper value={choice.wineGuests} min={1} max={choice.guests} less={t.fewer_guests} more={t.more_guests} disabled={isBusy} onChange={(wineGuests) => change({ wineGuests })} />
              <NextButton disabled={isBusy} onClick={() => afterStep('wine')}>{words.next}</NextButton>
            </>
          )}
          <p className="mt-3 text-title text-quiet">{t.wine_note}</p>
        </StepSection>
      )}

      {steps.includes('stay') && (
        <StepSection {...section('stay')}>
          {note('stay')}
          <p className="font-semibold">{t.stay_name}</p>
          <p className="mb-4 text-muted tabular-nums">{t.per_night(money(offer.night_cents))} · {t.stay_two}</p>
          <p className="-mt-3 mb-4 text-title text-quiet">{v.tourist_tax}</p>
          <Stepper value={choice.nights} min={0} max={MAX_NIGHTS} unit={t.nights(choice.nights)} less={t.fewer_nights} more={t.more_nights} disabled={isBusy} onChange={changeNights} />
          <NextButton disabled={isBusy} onClick={() => { change({ stayDone: true }); afterStep('stay') }}>{choice.nights ? words.next : t.no_stay}</NextButton>
        </StepSection>
      )}

      <StepSection {...section('delivery')}>
        {note('delivery')}
        <div role="group" aria-label={t.steps.delivery.title} className="grid gap-2">
          {DELIVERIES.filter((delivery) => (delivery === 'physical' ? offer.offer_post : delivery === 'pickup' ? offer.offer_pickup : true)).map((delivery) => (
            <ChoiceButton key={delivery} chosen={choice.delivery === delivery} disabled={isBusy} onClick={() => { change({ delivery }); goTo('details') }} className="flex items-center justify-between gap-4 py-3 text-left">
              <span>{v.deliveries[delivery]}<span className="block text-title font-normal text-muted">{v.delivery_hints[delivery]}</span></span>
              <span className="text-title font-semibold whitespace-nowrap">{delivery === 'physical' && offer.post_cents ? `+ ${money(offer.post_cents)}` : t.free}</span>
            </ChoiceButton>
          ))}
        </div>
      </StepSection>

      <StepSection {...section('details')}>
        {note('details')}
        <form noValidate onChange={() => { if (isCodeOpen) setIsCodeOpen(false) }} onSubmit={handleSubmit(submit)} className="max-w-[480px]">
          <SignIn login={guestLogin} language={language} label={t.signed_in} disabled={isBusy} onNotMe={notMe} onError={(text) => setMessage({ step: 'details', text })} />
          <fieldset disabled={isBusy} className="grid min-w-0 gap-4 sm:grid-cols-2">
            <Field label={words.first_name} error={errorText(errors.first_name?.message)}>{(field) => <Input {...field} {...register('first_name')} autoComplete="given-name" maxLength={60} className={STEP_INPUT} />}</Field>
            <Field label={words.last_name} error={errorText(errors.last_name?.message)}>{(field) => <Input {...field} {...register('last_name')} autoComplete="family-name" maxLength={60} className={STEP_INPUT} />}</Field>
            {!login && <Field label={words.email} error={errorText(errors.email?.message)} className="sm:col-span-2">{(field) => <Input {...field} {...register('email')} type="email" inputMode="email" autoComplete="email" maxLength={254} className={STEP_INPUT} />}</Field>}
            {choice.delivery === 'physical' && (
              <>
                <Field label={t.street} error={errorText(errors.street?.message)} className="sm:col-span-2">{(field) => <Input {...field} {...register('street')} autoComplete="street-address" maxLength={120} className={STEP_INPUT} />}</Field>
                <Field label={t.postal_code} error={errorText(errors.postal_code?.message)}>{(field) => <Input {...field} {...register('postal_code')} inputMode="numeric" autoComplete="postal-code" maxLength={4} className={STEP_INPUT} />}</Field>
                <Field label={t.city} error={errorText(errors.city?.message)}>{(field) => <Input {...field} {...register('city')} autoComplete="address-level2" maxLength={120} className={STEP_INPUT} />}</Field>
              </>
            )}
          </fieldset>
          <StepCheckbox id={`${id}-consent`} checked={consent} disabled={isBusy} error={consentMissing ? t.consent_missing : undefined} onChange={(checked) => { setConsent(checked); setConsentMissing(false) }}>{t.consent(restaurantName)}</StepCheckbox>
          <StepCheckbox id={`${id}-newsletter`} checked={newsletter} disabled={isBusy} onChange={setNewsletter}>{words.newsletter}</StepCheckbox>
          {order && <div className="mt-6 lg:hidden"><OrderSummary offer={offer} order={order} language={language} /></div>}
          <p className="mt-4 text-title text-quiet">{t.pay_note}</p>
          {!isCodeOpen && !unknown && <SendButton type="submit" disabled={sending || isGoogleOpen}>{sending ? words.sending : t.order}</SendButton>}
        </form>
      </StepSection>

      {isCodeOpen && details && !unknown && (
        <StepSection {...section('code')}>
          <CodeForm language={language} sentText={t.code_sent(details.email)} sendLabel={t.order} sending={sending} message={message?.step === 'code' && <StepMessage>{message.text}</StepMessage>} onConfirm={confirm} onAgain={sendAgain} />
        </StepSection>
      )}
      {unknown && (
        <div className="max-w-[480px]">
          <StepMessage>{t.uncertain}</StepMessage>
          <SendButton disabled={sending} onClick={tryAgain}>{sending ? words.sending : t.try_again}</SendButton>
        </div>
      )}
    </div>
  )
}

const Label = ({ children }: { children: ReactNode }) => <p className="mt-6 mb-2.5 font-semibold">{children}</p>

function KindButton({ title, hint, ...props }: { title: string; hint: string; chosen: boolean; disabled: boolean; onClick: () => void }) {
  return <ChoiceButton {...props} className="min-h-24 py-4 text-left">{title}<span className="block text-title font-normal text-muted">{hint}</span></ChoiceButton>
}

/** A number as large as the choice it is: courses, glasses. `label` is for screen readers. */
function BigChoice({ value, text, label, ...props }: { value: number; text: string; label: string; chosen: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <ChoiceButton {...props} aria-label={`${label}, ${text}`} className="min-h-24 px-2 text-center disabled:opacity-45">
      <span className="block font-display text-[38px] leading-none">{value}</span>
      <span className="mt-1 block text-title font-normal text-muted">{text}</span>
    </ChoiceButton>
  )
}

type StepperProps = { value: number; min: number; max: number; step?: number; unit?: string; show?: (value: number) => string; less: string; more: string; disabled: boolean; onChange: (value: number) => void }

function Stepper({ value, min, max, step = 1, unit, show = String, less, more, disabled, onChange }: StepperProps) {
  return (
    <div className="grid max-w-[400px] grid-cols-[1fr_auto_1fr] items-center gap-3">
      <RoundButton aria-label={less} disabled={disabled || value <= min} onClick={() => onChange(Math.max(min, value - step))}><Minus size={20} /></RoundButton>
      <p aria-live="polite" className="min-w-21 text-center">
        <span className="block font-display text-[40px] leading-none font-semibold whitespace-nowrap tabular-nums">{show(value)}</span>
        {unit && <span className="text-title text-muted">{unit}</span>}
      </p>
      <RoundButton aria-label={more} disabled={disabled || value >= max} onClick={() => onChange(Math.min(max, value + step))}><Plus size={20} /></RoundButton>
    </div>
  )
}
