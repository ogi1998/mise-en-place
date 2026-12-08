'use client'

import { useState } from 'react'
import StepPartySize from '@/components/widget/steps/StepPartySize'
import StepDateTime from '@/components/widget/steps/StepDateTime'
import StepOtp from '@/components/widget/steps/StepOtp'
import StepLookup from '@/components/widget/steps/StepLookup'
import StepGuestDetails from '@/components/widget/steps/StepGuestDetails'
import StepConfirmation from '@/components/widget/steps/StepConfirmation'
import GuestShell, { type GuestRestaurant } from '@/components/guest/GuestShell'
import EventsSection from '@/components/widget/EventsSection'
import { useGuestLanguage } from '@/hooks/guest/useGuestLanguage'
import { BOOKING_TEXTS } from '@/lib/i18n/booking'
import type { Language } from '@/lib/i18n/languages'
import type { WidgetServiceArea, WidgetEvent } from '@/services/widget/types'

type Step = 'party-size' | 'datetime' | 'lookup' | 'guest-details' | 'otp' | 'confirmation'

export type BookingState = {
  partySize: number
  serviceAreaId: string
  date: string
  slot: string
  guestUserId: string | null
  firstName: string
  lastName: string
  email: string
  phone: string
  notes: string
  allergens: string[]
  bookingId: string | null
  authMethod: 'google' | 'otp' | null
  googleAccessToken: string | null
}

const INITIAL_STATE: BookingState = {
  partySize: 2,
  serviceAreaId: '',
  date: '',
  slot: '',
  guestUserId: null,
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  notes: '',
  allergens: [],
  bookingId: null,
  authMethod: null,
  googleAccessToken: null,
}

const STEPS: Step[] = ['party-size', 'datetime', 'lookup', 'guest-details', 'otp', 'confirmation']

type Props = {
  restaurantId: string
  restaurant: GuestRestaurant & { slug: string }
  serviceAreas: WidgetServiceArea[]
  events: WidgetEvent[]
  /** Days that can't be picked, 'YYYY-MM-DD'. */
  closedDays: string[]
  languages: Language[]
  initialLanguage: Language
}

export default function BookingWidget({
  restaurantId,
  restaurant,
  serviceAreas,
  events,
  closedDays,
  languages,
  initialLanguage,
}: Props) {
  const [step, setStep] = useState<Step>('party-size')
  const [booking, setBooking] = useState<BookingState>({
    ...INITIAL_STATE,
    serviceAreaId: serviceAreas[0]?.id ?? '',
  })
  const [language, setLanguage] = useGuestLanguage(initialLanguage)

  const t = BOOKING_TEXTS[language]

  const stepLabels: Record<Step, string> = {
    'party-size': t.step_party,
    'datetime': t.step_datetime,
    'lookup': t.step_you,
    'guest-details': t.step_details,
    'otp': t.step_confirm_label,
    'confirmation': t.step_done,
  }

  function updateBooking(updates: Partial<BookingState>) {
    setBooking((prev) => ({ ...prev, ...updates }))
  }

  function nextStep() {
    const idx = STEPS.indexOf(step)
    let nextIdx = idx + 1
    if (STEPS[nextIdx] === 'otp' && booking.authMethod === 'google') nextIdx++
    if (nextIdx < STEPS.length) setStep(STEPS[nextIdx])
  }

  function prevStep() {
    const idx = STEPS.indexOf(step)
    if (idx > 0) setStep(STEPS[idx - 1])
  }

  const stepIndex = STEPS.indexOf(step)
  const isConfirmed = step === 'confirmation' && booking.bookingId !== null
  const displayedSteps = STEPS.filter((s) => s !== 'confirmation')

  return (
    <GuestShell
      restaurant={restaurant}
      language={language}
      languages={languages}
      onLanguageChange={setLanguage}
    >
      <div className="mx-auto w-full max-w-md">
        <h1 className="mb-6 text-center text-page font-semibold">{t.reserve_table}</h1>

        {/* Public events */}
        {step === 'party-size' && (
          <EventsSection events={events} slug={restaurant.slug} language={language} />
        )}

        {/* Step indicator */}
        {!isConfirmed && (
          <div className="flex items-center justify-center gap-2 mb-8">
            {displayedSteps.map((s, i) => {
              const isActive = s === step
              const isDone = STEPS.indexOf(s) < stepIndex
              return (
                <div key={s} className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium transition-colors ${
                        isDone
                          ? 'bg-ok-bg text-ok'
                          : isActive
                            ? 'bg-primary text-on-primary'
                            : 'bg-control text-muted'
                      }`}
                    >
                      {isDone ? '✓' : i + 1}
                    </div>
                    <span
                      className={`text-xs hidden sm:block ${
                        isActive ? 'text-ink font-medium' : 'text-quiet'
                      }`}
                    >
                      {stepLabels[s]}
                    </span>
                  </div>
                  {i < displayedSteps.length - 1 && (
                    <div className="w-6 h-px bg-line-strong" />
                  )}
                </div>
              )
            })}
          </div>
        )}

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-[#e8e4dc] overflow-hidden">
          {step === 'party-size' && (
            <StepPartySize
              booking={booking}
              serviceAreas={serviceAreas}
              onChange={updateBooking}
              onNext={nextStep}
              t={t}
            />
          )}
          {step === 'datetime' && (
            <StepDateTime
              closedDays={closedDays}
              booking={booking}
              language={language}
              restaurantId={restaurantId}
              onChange={updateBooking}
              onNext={nextStep}
              onBack={prevStep}
              t={t}
            />
          )}
          {step === 'lookup' && (
            <StepLookup
              booking={booking}
              language={language}
              onChange={updateBooking}
              onNext={nextStep}
              onBack={prevStep}
              t={t}
            />
          )}
          {step === 'guest-details' && (
            <StepGuestDetails
              booking={booking}
              language={language}
              restaurantId={restaurantId}
              onChange={updateBooking}
              onNext={nextStep}
              onBack={prevStep}
              t={t}
            />
          )}
          {step === 'otp' && (
            <StepOtp
              booking={booking}
              language={language}
              restaurantId={restaurantId}
              onChange={updateBooking}
              onNext={nextStep}
              onBack={prevStep}
              t={t}
            />
          )}
          {step === 'confirmation' && (
            <StepConfirmation
              booking={booking}
              language={language}
              t={t}
            />
          )}
        </div>

      </div>
    </GuestShell>
  )
}
