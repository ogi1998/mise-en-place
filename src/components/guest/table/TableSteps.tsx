'use client'

import { useId, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Minus, Plus } from 'lucide-react'
import EventRow from '@/components/guest/events/EventRow'
import type { GuestRestaurant } from '@/components/guest/GuestShell'
import { CodeForm } from '@/components/guest/SignIn'
import { ChoiceButton, NextButton, RoundButton, scrollToStep, StepMessage, StepSection } from '@/components/guest/Steps'
import { useGuestLogin } from '@/hooks/guest/useGuestLogin'
import { ONLINE_MAX_PARTY, type AreaWish } from '@/lib/bookings'
import { formatDate } from '@/lib/dates'
import { BOOKING_TEXTS } from '@/lib/i18n/booking'
import { LOCALES, type Language } from '@/lib/i18n/languages'
import { TABLE_TEXTS } from '@/lib/i18n/table-booking'
import { mostPackages, packagesFor, type GuestPackage } from '@/lib/packages'
import type { Availability } from '@/services/guest/table/availability'
import DateStrip from './DateStrip'
import DetailsForm, { type TableDetails } from './DetailsForm'
import PackageStep, { type PackageChoice } from './PackageStep'
import { CallUs } from './TablePage'

export type TableChoice = {
  party: number
  partyChosen: boolean
  date: string | null
  time: string | null
  /** 'any' = either; null = not chosen yet, or not asked */
  area: AreaWish | 'any' | null
  /** null = not chosen yet, or none on offer */
  package: PackageChoice | null
}

type StepKey = 'party' | 'date' | 'time' | 'area' | 'package' | 'details' | 'code'

type Props = {
  slug: string
  restaurantId: string
  restaurant: GuestRestaurant
  days: string[]
  eventDays: string[]
  today: string
  language: Language
  choice: TableChoice
  onChoice: (choice: TableChoice) => void
}

/** Guests → date → time → inside or terrace (when asked) → package (when there is one) → details → code from the email (when not signed in). */
export default function TableSteps({ slug, restaurantId, restaurant, days, eventDays, today, language, choice, onChoice }: Props) {
  const router = useRouter()
  const t = TABLE_TEXTS[language]
  const words = BOOKING_TEXTS[language]
  const id = useId()
  const [offer, setOffer] = useState<Availability | 'loading' | 'failed' | null>(null)
  const [details, setDetails] = useState<TableDetails | null>(null)
  const [isCodeOpen, setIsCodeOpen] = useState(false)
  const [sending, setSending] = useState(false)
  const [message, setMessage] = useState<{ step: StepKey; text: string } | null>(null)
  const request = useRef(0)
  const login = useGuestLogin(() => setIsCodeOpen(false), language)

  const found = offer && typeof offer === 'object' ? offer : null
  const asksArea = !!found?.areas.length
  const packages = packagesFor(found?.packages ?? [], choice.party, choice.time)
  const steps: StepKey[] = ['party', 'date', 'time', ...(asksArea ? ['area' as const] : []), ...(packages.length ? ['package' as const] : []), 'details', ...(isCodeOpen ? ['code' as const] : [])]
  const isDone: Record<StepKey, boolean> = {
    party: choice.partyChosen, date: !!choice.date, time: !!choice.time, area: !!choice.area, package: !!choice.package, details: isCodeOpen, code: false,
  }
  const open = steps.findIndex((key) => !isDone[key])

  const goTo = (key: StepKey) => scrollToStep(`${id}-${key}`)

  /** The free times of a day. Keeps what was chosen when it is still possible. */
  async function load(next: TableChoice): Promise<Availability | null> {
    onChoice(next)
    if (!next.date) return null
    const turn = ++request.current
    setOffer('loading')
    const response = await fetch(`/api/widget/slots?date=${next.date}&restaurantId=${restaurantId}&partySize=${next.party}`).catch(() => null)
    const answer: Availability | null = response?.ok ? await response.json().catch(() => null) : null
    // The guest has picked another day or number in the meantime.
    if (turn !== request.current) return null
    setOffer(answer ?? 'failed')
    const isStillFree = !!answer?.meals.some(({ times }) => next.time && times.includes(next.time))
    const isStillAsked = !!answer?.areas.length
    const time = isStillFree ? next.time : null
    onChoice({ ...next, time, area: isStillAsked ? next.area : null, package: keepPackage(next.package, answer?.packages ?? [], next.party, time) })
    return answer
  }

  function change(changes: Partial<TableChoice>) {
    setMessage(null)
    return load({ ...choice, ...changes })
  }

  function pickTime(time: string) {
    setMessage(null)
    const offered = found?.packages ?? []
    onChoice({ ...choice, time, package: keepPackage(choice.package, offered, choice.party, time) })
    if (asksArea && choice.area) return
    goTo(asksArea ? 'area' : packagesFor(offered, choice.party, time).length ? 'package' : 'details')
  }

  async function send(values: TableDetails) {
    const token = await login.getToken()
    const { date, time, party, area, package: ordered } = choice
    const response = !token ? null : await fetch('/api/widget/book', {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        ...values.booking, restaurant_id: restaurantId, party_size: party, booking_date: date, slot_time: time,
        area_wish: area === 'any' ? null : area, language,
        package: ordered && ordered !== 'none' ? { id: ordered.package.id, count: ordered.count, price_cents: ordered.package.priceCents } : null,
      }),
    }).catch(() => null)
    const answer = await response?.json().catch(() => null)

    // Stays "sending" until the private link has opened, so a second click can't book twice.
    if (response?.status === 201 && answer?.path) {
      await login.signOut()
      return router.replace(answer.path)
    }
    setSending(false)
    setIsCodeOpen(false)
    if (response?.status === 409) {
      if (answer?.reason === 'package') {
        const now = await load({ ...choice, package: null })
        const step = packagesFor(now?.packages ?? [], party, time).length ? 'package' : 'details'
        setMessage({ step, text: t.package_changed })
        return goTo(step)
      }
      // The times load again; a full day or a page that was switched off says so there by itself.
      await load({ ...choice, time: null })
      if (answer?.reason === 'taken') setMessage({ step: 'time', text: t.time_taken })
      return goTo(answer?.reason === 'full' ? 'date' : 'time')
    }
    // The login ran out: the next try asks for a code again.
    const isSignedOut = !token || response?.status === 401
    if (isSignedOut) await login.signOut()
    setMessage({ step: 'details', text: response || isSignedOut ? t.error_failed : t.error_network })
    goTo('details')
  }

  async function book(values: TableDetails) {
    setDetails(values)
    setMessage(null)
    setSending(true)
    if (login.login) return send(values)
    const error = await login.sendCode(values.email)
    setSending(false)
    if (error) return setMessage({ step: 'details', text: t[error] })
    setIsCodeOpen(true)
    goTo('code')
  }

  async function confirm(code: string) {
    if (!details || sending) return
    setSending(true)
    setMessage(null)
    const error = await login.checkCode(details.email, code)
    if (!error) return send(details)
    setSending(false)
    setMessage({ step: 'code', text: t[error] })
  }

  async function sendAgain() {
    if (!details) return
    const error = await login.sendCode(details.email)
    setMessage({ step: 'code', text: error ? t[error] : t.code_resent })
  }

  const section = (key: StepKey) => {
    const index = steps.indexOf(key)
    return {
      id: `${id}-${key}`, number: index + 1, ...t[key], state: index < open ? 'done' as const : index === open ? 'active' as const : 'locked' as const,
    }
  }
  const note = (key: StepKey) => message?.step === key && <StepMessage>{message.text}</StepMessage>

  return (
    <div>
      <StepSection {...section('party')}>
        <div className="grid max-w-[360px] grid-cols-[1fr_auto_1fr] items-center gap-3">
          <RoundButton aria-label={t.fewer} disabled={sending || choice.party <= 1} onClick={() => change({ party: choice.party - 1 })}><Minus size={20} /></RoundButton>
          <p aria-live="polite" className="min-w-21 text-center">
            <span className="block font-display text-[44px] leading-none font-semibold tabular-nums">{choice.party}</span>
            <span className="text-title text-muted">{words.guests(choice.party)}</span>
          </p>
          <RoundButton aria-label={t.more} disabled={sending || choice.party >= ONLINE_MAX_PARTY} onClick={() => change({ party: choice.party + 1 })}><Plus size={20} /></RoundButton>
        </div>
        {restaurant.phone && <div className="mt-3 flex flex-wrap gap-x-1.5 text-title text-quiet"><p>{t.larger(ONLINE_MAX_PARTY)}</p><CallUs phone={restaurant.phone} label={t.call} /></div>}
        {!choice.partyChosen && <NextButton onClick={() => { onChoice({ ...choice, partyChosen: true }); goTo('date') }}>{t.next}</NextButton>}
      </StepSection>

      <StepSection {...section('date')}>
        <DateStrip days={days} eventDays={eventDays} today={today} chosen={choice.date} language={language} disabled={sending} onPick={(date) => { change({ date }); goTo('time') }} />
      </StepSection>

      <StepSection {...section('time')} question={choice.date ? formatDate(choice.date, LOCALES[language], { weekday: 'long', day: 'numeric', month: 'long' }) : t.time.question}>
        {note('time')}
        <div aria-live="polite" className="mt-4 min-h-13 first:mt-0">
          {offer === 'loading' && <p className="text-muted">{t.loading}</p>}
          {offer === 'failed' && <><p className="text-muted">{t.load_failed}</p><NextButton onClick={() => change({})}>{t.retry}</NextButton></>}
          {!!found?.events.length && (
            <div className={found.meals.length ? 'mb-6' : undefined}>
              <p className="mb-3 text-muted">{found.meals.length ? t.event_and_tables : t.event_day}</p>
              <ul className="flex flex-col gap-2.5">{found.events.map((event) => <EventRow key={event.id} slug={slug} event={event} language={language} showsPlaces />)}</ul>
            </div>
          )}
          {found && !found.meals.length && !(found.events.length && found.reason === 'event') && <NoTimes reason={found.reason} phone={restaurant.phone} language={language} />}
          {found?.meals.map((meal, index) => (
            <div key={meal.from} className={index ? 'mt-5' : undefined}>
              <p className="mb-2 flex justify-between gap-4 text-title font-semibold">
                {/* A day with one service shows just its hours. */}
                {found.meals.length > 1 && <span>{meal.from < '16:00' ? t.lunch : t.dinner}</span>}
                <span className="font-normal text-quiet tabular-nums">{meal.from}–{meal.to}</span>
              </p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {meal.times.map((time) => <ChoiceButton key={time} chosen={time === choice.time} disabled={sending} onClick={() => pickTime(time)}>{time}</ChoiceButton>)}
              </div>
            </div>
          ))}
        </div>
      </StepSection>

      {asksArea && (
        <StepSection {...section('area')}>
          <div role="group" aria-label={t.area.title} className="grid gap-2 sm:grid-cols-3">
            {([...found.areas, 'any'] as const).map((area) => (
              <ChoiceButton key={area} chosen={area === choice.area} disabled={sending} onClick={() => { onChoice({ ...choice, area }); goTo(packages.length ? 'package' : 'details') }} className="py-3 text-left">
                {area === 'any' ? t.any_area : words.areas[area]}
                <span className="block text-title font-normal text-muted">{t.area_hints[area]}</span>
              </ChoiceButton>
            ))}
          </div>
          <p className="mt-3 text-title text-quiet">{t.weather}</p>
        </StepSection>
      )}

      {packages.length > 0 && (
        <StepSection {...section('package')}>
          {note('package')}
          <div className="mt-4 first:mt-0">
            <PackageStep packages={packages} party={choice.party} language={language} choice={choice.package} disabled={sending} onChoice={(chosen) => { setMessage(null); onChoice({ ...choice, package: chosen }) }} onNext={() => goTo('details')} />
          </div>
        </StepSection>
      )}

      <StepSection {...section('details')}>
        <DetailsForm restaurantName={restaurant.name} language={language} login={login} sending={sending} isCodeOpen={isCodeOpen} onChanged={() => setIsCodeOpen(false)} onSubmit={book} onError={(text) => setMessage({ step: 'details', text })} />
        {note('details')}
      </StepSection>

      {isCodeOpen && details && (
        <StepSection {...section('code')}>
          <CodeForm language={language} sentText={t.code_sent(details.email)} sendLabel={t.code_send} sending={sending} message={note('code')} onConfirm={confirm} onAgain={sendAgain} />
        </StepSection>
      )}
    </div>
  )
}

/** Keeps the choice while it is still on offer like this; otherwise the guest is asked again. */
function keepPackage(choice: PackageChoice | null, packages: GuestPackage[], party: number, time: string | null): PackageChoice | null {
  const offered = packagesFor(packages, party, time)
  if (!choice || choice === 'none') return offered.length ? choice : null
  const now = offered.find(({ id }) => id === choice.package.id)
  return now && now.priceCents === choice.package.priceCents && choice.count <= mostPackages(now, party) ? { package: now, count: choice.count } : null
}

function NoTimes({ reason, phone, language }: { reason: Availability['reason']; phone: string | null; language: Language }) {
  const t = TABLE_TEXTS[language]
  return (
    <div className="rounded-card bg-wait-bg px-4 py-3 font-medium text-wait">
      <p>{reason === 'full' ? t.day_full : reason === 'closed' ? t.day_closed : reason === 'event' ? t.day_event : reason === 'off' ? t.off : t.no_times}</p>
      {(reason === 'full' || reason === 'off') && <CallUs phone={phone} label={t.call} />}
    </div>
  )
}
