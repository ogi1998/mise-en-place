'use client'

import { useState, useEffect } from 'react'
import { ChevronLeft } from 'lucide-react'
import DatePicker from '@/components/ui/DatePicker'
import type { BookingState } from '../BookingWidget'
import type { BookingTexts } from '@/lib/i18n/booking'
import type { Language } from '@/lib/i18n/languages'
import { ONLINE_DAYS, type AreaWish } from '@/lib/bookings'
import { addDays, today } from '@/lib/dates'

type Props = {
  booking: BookingState
  language: Language
  restaurantId: string
  closedDays: string[]
  onChange: (updates: Partial<BookingState>) => void
  onNext: () => void
  onBack: () => void
  t: BookingTexts
}

export default function StepDateTime({ booking, language, restaurantId, closedDays, onChange, onNext, onBack, t }: Props) {
  const [slots, setSlots] = useState<string[]>([])
  const [areas, setAreas] = useState<AreaWish[]>([])
  const [loading, setLoading] = useState(false)
  const [closed, setClosed] = useState(false)
  const [error, setError] = useState('')

  async function fetchSlots(date: string) {
    setLoading(true)
    setSlots([])
    setAreas([])
    setClosed(false)
    setError('')
    onChange({ slot: '', areaWish: null })

    try {
      const res = await fetch(
        `/api/widget/slots?date=${date}&restaurantId=${restaurantId}&partySize=${booking.partySize}`
      )
      if (!res.ok) throw new Error(`slots ${res.status}`)
      const json = await res.json()
      if (json.closed) {
        setClosed(true)
      } else {
        setSlots(json.slots ?? [])
        setAreas(json.areas ?? [])
      }
    } catch {
      setError(t.error_slots)
    }
    setLoading(false)
  }

  useEffect(() => {
    if (!booking.date) return
    // This step is rebuilt in #66; left as is apart from what blocks CI.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchSlots(booking.date)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking.date, booking.partySize])

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center gap-3">
        <button onClick={onBack} aria-label={t.back} className="text-[#a09880] hover:text-[#1a1a18] transition-colors">
          <ChevronLeft size={18} />
        </button>
        <div>
          <h2 className="text-lg font-semibold text-[#1a1a18]">
            {t.date_title}
          </h2>
          <p className="text-sm text-[#7a7060]">{booking.partySize} {t.guests(booking.partySize)}</p>
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-[#7a7060] mb-1.5">{t.date_label}</label>
        <DatePicker
          value={booking.date}
          onChange={(date) => onChange({ date })}
          min={today()}
          max={addDays(today(), ONLINE_DAYS)}
          closed={closedDays}
          placeholder={t.date_select_placeholder}
          theme="widget"
          language={language}
        />
      </div>

      {booking.date && (
        <div>
          <label className="block text-xs font-medium text-[#7a7060] mb-1.5">{t.date_available_times}</label>
          {loading && (
            <p className="text-sm text-[#a09880] py-2">{t.date_loading}</p>
          )}
          {!loading && closed && (
            <p className="text-sm text-[#a09880] py-2">{t.date_closed}</p>
          )}
          {!loading && !closed && slots.length === 0 && (
            <p className="text-sm text-[#a09880] py-2">{t.date_no_slots}</p>
          )}
          {!loading && slots.length > 0 && (
            <div className="grid grid-cols-4 gap-2">
              {slots.map(slot => (
                <button
                  key={slot}
                  onClick={() => onChange({ slot })}
                  className={`py-2 text-sm rounded-lg border transition-colors ${
                    booking.slot === slot
                      ? 'bg-[#1a1a18] text-[#f5f0e8] border-[#1a1a18]'
                      : 'bg-white text-[#3a3528] border-[#e8e4dc] hover:border-[#1a1a18]'
                  }`}
                >
                  {slot}
                </button>
              ))}
            </div>
          )}
          {error && <p className="text-xs text-red-500 mt-2">{error}</p>}
        </div>
      )}

      {slots.length > 0 && areas.length > 0 && (
        <div role="group" aria-label={t.preferred_area}>
          <p className="block text-xs font-medium text-[#7a7060] mb-1.5">{t.preferred_area}</p>
          <div className="grid grid-cols-2 gap-2">
            {areas.map(area => (
              <button
                key={area}
                aria-pressed={booking.areaWish === area}
                onClick={() => onChange({ areaWish: area })}
                className={`py-2 text-sm rounded-lg border transition-colors ${
                  booking.areaWish === area
                    ? 'bg-[#1a1a18] text-[#f5f0e8] border-[#1a1a18]'
                    : 'bg-white text-[#3a3528] border-[#e8e4dc] hover:border-[#1a1a18]'
                }`}
              >
                {t.areas[area]}
              </button>
            ))}
          </div>
        </div>
      )}

      <button
        onClick={onNext}
        disabled={!booking.date || !booking.slot || (areas.length > 0 && !booking.areaWish)}
        className="w-full py-3 bg-[#1a1a18] text-[#f5f0e8] rounded-xl text-sm font-medium hover:bg-[#2a2a26] disabled:opacity-40 transition-colors"
      >
        {t.continue}
      </button>
    </div>
  )
}
