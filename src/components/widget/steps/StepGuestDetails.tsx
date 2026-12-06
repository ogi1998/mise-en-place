'use client'

import { useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { supabaseWidget } from '@/lib/supabase-widget'
import type { BookingState } from '../BookingWidget'
import type { BookingTexts } from '@/lib/i18n/booking'
import { formatDate } from '@/lib/dates'
import { LOCALES, type Language } from '@/lib/i18n/languages'

type ErrorKey = 'error_required' | 'error_email' | 'error_phone'

// Messages are keys of BookingTexts, so a shown error changes with the language.
const guestSchema = z.object({
  firstName: z.string().min(1, 'error_required' satisfies ErrorKey),
  lastName:  z.string().min(1, 'error_required' satisfies ErrorKey),
  email:     z.email('error_email' satisfies ErrorKey),
  phone:     z.string().min(6, 'error_phone' satisfies ErrorKey),
  notes:     z.string().optional(),
})

type GuestFormData = z.infer<typeof guestSchema>

const DIETARY_OPTIONS = [
  'Vegetarian', 'Vegan', 'Pescatarian', 'Halal', 'Kosher',
]

const EU_ALLERGENS = [
  'Gluten', 'Crustaceans', 'Eggs', 'Fish', 'Peanuts',
  'Soybeans', 'Milk/Lactose', 'Tree nuts', 'Celery',
  'Mustard', 'Sesame', 'Sulphites', 'Lupin', 'Molluscs',
]

type Props = {
  booking: BookingState
  language: Language
  restaurantId: string
  onChange: (updates: Partial<BookingState>) => void
  onNext: () => void
  onBack: () => void
  t: BookingTexts
}

export default function StepGuestDetails({ booking, language, restaurantId, onChange, onNext, onBack, t }: Props) {
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')

  const isGoogle = booking.authMethod === 'google'

  const { register, handleSubmit, formState: { errors } } = useForm<GuestFormData>({
    resolver: zodResolver(guestSchema),
    defaultValues: {
      firstName: booking.firstName,
      lastName:  booking.lastName,
      email:     booking.email,
      phone:     booking.phone,
      notes:     booking.notes,
    },
  })

  function toggleAllergen(allergen: string) {
    const next = booking.allergens.includes(allergen)
      ? booking.allergens.filter(a => a !== allergen)
      : [...booking.allergens, allergen]
    onChange({ allergens: next })
  }

  async function onSubmit(data: GuestFormData) {
    setSubmitting(true)
    setSubmitError('')

    onChange({
      firstName: data.firstName,
      lastName:  data.lastName,
      email:     data.email,
      phone:     data.phone,
      notes:     data.notes ?? '',
    })

    if (isGoogle && booking.googleAccessToken) {
      try {
        const res = await fetch('/api/widget/book', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${booking.googleAccessToken}`,
          },
          body: JSON.stringify({
            restaurant_id:   restaurantId,
            service_area_id: booking.serviceAreaId,
            party_size:      booking.partySize,
            booking_date:    booking.date,
            slot_time:       booking.slot,
            first_name:      data.firstName,
            last_name:       data.lastName,
            email:           data.email,
            phone:           data.phone,
            notes:           data.notes || null,
            allergens:       booking.allergens,
            language,
          }),
        })
        const json = await res.json()
        if (!res.ok) {
          setSubmitError(res.status === 409 ? t.error_slot_taken : t.error_generic)
        } else {
          onChange({ bookingId: json.bookingId })
          onNext()
        }
      } catch {
        setSubmitError(t.error_network)
      }
      setSubmitting(false)
      return
    }

    // OTP path
    const { error: err } = await supabaseWidget.auth.signInWithOtp({ email: data.email })
    setSubmitting(false)
    if (err) {
      setSubmitError(err.status === 429 ? t.error_too_many : t.error_generic)
    } else {
      onNext()
    }
  }

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center gap-3">
        <button onClick={onBack} aria-label={t.back} className="text-[#a09880] hover:text-[#1a1a18] transition-colors">
          <ChevronLeft size={18} />
        </button>
        <div>
          <h2 className="text-lg font-semibold text-[#1a1a18]">
            {t.details_title}
          </h2>
          <p className="text-sm text-[#7a7060]">
            {booking.partySize} {t.guests(booking.partySize)} · {formatDate(booking.date, LOCALES[language], { day: 'numeric', month: 'long' })} · {booking.slot}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-[#7a7060] mb-1">{t.details_first_name}</label>
          <input
            {...register('firstName')}
            className="w-full px-3 py-2.5 text-sm border border-[#e8e4dc] rounded-xl bg-white text-[#1a1a18] focus:outline-none focus:border-[#1a1a18]"
          />
          {errors.firstName && <p className="mt-1 text-xs text-red-500">{t[errors.firstName.message as ErrorKey]}</p>}
        </div>
        <div>
          <label className="block text-xs font-medium text-[#7a7060] mb-1">{t.details_last_name}</label>
          <input
            {...register('lastName')}
            className="w-full px-3 py-2.5 text-sm border border-[#e8e4dc] rounded-xl bg-white text-[#1a1a18] focus:outline-none focus:border-[#1a1a18]"
          />
          {errors.lastName && <p className="mt-1 text-xs text-red-500">{t[errors.lastName.message as ErrorKey]}</p>}
        </div>
        {isGoogle ? (
          <input type="hidden" {...register('email')} />
        ) : (
          <div className="col-span-2">
            <label className="block text-xs font-medium text-[#7a7060] mb-1">{t.details_email}</label>
            <input
              {...register('email')}
              type="email"
              className="w-full px-3 py-2.5 text-sm border border-[#e8e4dc] rounded-xl bg-white text-[#1a1a18] focus:outline-none focus:border-[#1a1a18]"
            />
            {errors.email && <p className="mt-1 text-xs text-red-500">{t[errors.email.message as ErrorKey]}</p>}
          </div>
        )}
        <div className="col-span-2">
          <label className="block text-xs font-medium text-[#7a7060] mb-1">{t.details_phone}</label>
          <input
            {...register('phone')}
            type="tel"
            placeholder="+386"
            className="w-full px-3 py-2.5 text-sm border border-[#e8e4dc] rounded-xl bg-white text-[#1a1a18] focus:outline-none focus:border-[#1a1a18]"
          />
          {errors.phone && <p className="mt-1 text-xs text-red-500">{t[errors.phone.message as ErrorKey]}</p>}
        </div>
        <div className="col-span-2">
          <label className="block text-xs font-medium text-[#7a7060] mb-1">
            {t.details_notes} <span className="text-[#a09880] font-normal">({t.optional})</span>
          </label>
          <textarea
            {...register('notes')}
            rows={2}
            className="w-full px-3 py-2.5 text-sm border border-[#e8e4dc] rounded-xl bg-white text-[#1a1a18] focus:outline-none focus:border-[#1a1a18] resize-none"
          />
        </div>
      </div>

      {/* Dietary preferences */}
      <div>
        <label className="block text-xs font-medium text-[#7a7060] mb-2">
          {t.details_dietary} <span className="text-[#a09880] font-normal">({t.optional})</span>
        </label>
        <div className="flex flex-wrap gap-2">
          {DIETARY_OPTIONS.map(opt => {
            const selected = booking.allergens.includes(opt)
            return (
              <button
                key={opt}
                type="button"
                onClick={() => toggleAllergen(opt)}
                className={`px-3 py-1.5 text-xs rounded-full border transition-colors ${
                  selected
                    ? 'bg-[#1a1a18] text-[#f5f0e8] border-[#1a1a18]'
                    : 'bg-white text-[#5a5545] border-[#e8e4dc] hover:border-[#1a1a18]'
                }`}
              >
                {t.dietary_labels[opt] ?? opt}
              </button>
            )
          })}
        </div>
      </div>

      {/* EU 14 allergens */}
      <div>
        <div className="flex items-center gap-1.5 mb-2">
          <label className="block text-xs font-medium text-[#7a7060]">
            {t.details_allergens} <span className="text-[#a09880] font-normal">({t.optional})</span>
          </label>
        </div>
        <p className="text-xs text-[#a09880] mb-2">ⓘ {t.details_allergens_note}</p>
        <div className="flex flex-wrap gap-2">
          {EU_ALLERGENS.map(allergen => {
            const selected = booking.allergens.includes(allergen)
            return (
              <button
                key={allergen}
                type="button"
                onClick={() => toggleAllergen(allergen)}
                className={`px-3 py-1.5 text-xs rounded-full border transition-colors ${
                  selected
                    ? 'bg-[#1a1a18] text-[#f5f0e8] border-[#1a1a18]'
                    : 'bg-white text-[#5a5545] border-[#e8e4dc] hover:border-[#1a1a18]'
                }`}
              >
                {t.allergen_labels[allergen] ?? allergen}
              </button>
            )
          })}
        </div>
      </div>

      {submitError && <p className="text-xs text-red-500">{submitError}</p>}

      <button
        onClick={handleSubmit(onSubmit)}
        disabled={submitting}
        className="w-full py-3 bg-[#1a1a18] text-[#f5f0e8] rounded-xl text-sm font-medium hover:bg-[#2a2a26] disabled:opacity-50 transition-colors"
      >
        {submitting ? t.details_sending : isGoogle ? t.otp_confirm : t.details_send_code}
      </button>
    </div>
  )
}
