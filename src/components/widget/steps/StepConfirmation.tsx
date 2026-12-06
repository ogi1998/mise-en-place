'use client'

import { CheckCircle } from 'lucide-react'
import type { BookingState } from '../BookingWidget'
import type { BookingTexts } from '@/lib/i18n/booking'
import { formatDate } from '@/lib/dates'
import { LOCALES, type Language } from '@/lib/i18n/languages'

type Props = {
  booking: BookingState
  language: Language
  t: BookingTexts
}

export default function StepConfirmation({ booking, language, t }: Props) {
  const formattedDate = formatDate(booking.date, LOCALES[language], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div className="p-6 text-center space-y-5">
      <div className="flex justify-center">
        <CheckCircle size={48} className="text-green-500" strokeWidth={1.5} />
      </div>

      <div>
        <h2 className="text-lg font-semibold text-[#1a1a18]">
          {t.received_title}
        </h2>
        <p className="text-sm text-[#7a7060] mt-1">
          {t.received_subtitle}
        </p>
      </div>

      <div className="bg-[#f7f5f2] rounded-xl p-4 text-left space-y-2">
        <div className="flex justify-between gap-4 text-sm">
          <span className="text-[#7a7060]">{t.received_name}</span>
          <span className="text-right text-[#1a1a18] font-medium">{booking.firstName} {booking.lastName}</span>
        </div>
        <div className="flex justify-between gap-4 text-sm">
          <span className="text-[#7a7060]">{t.received_date}</span>
          <span className="text-right text-[#1a1a18] font-medium">{formattedDate}</span>
        </div>
        <div className="flex justify-between gap-4 text-sm">
          <span className="text-[#7a7060]">{t.received_time}</span>
          <span className="text-right text-[#1a1a18] font-medium">{booking.slot}</span>
        </div>
        <div className="flex justify-between gap-4 text-sm">
          <span className="text-[#7a7060]">{t.received_guests}</span>
          <span className="text-right text-[#1a1a18] font-medium">{booking.partySize}</span>
        </div>
        {booking.notes && (
          <div className="flex justify-between gap-4 text-sm">
            <span className="text-[#7a7060]">{t.received_requests}</span>
            <span className="text-right text-[#1a1a18] font-medium">{booking.notes}</span>
          </div>
        )}
      </div>

      <p className="text-xs text-[#a09880]">
        {t.received_footer(booking.email)}
      </p>
    </div>
  )
}
