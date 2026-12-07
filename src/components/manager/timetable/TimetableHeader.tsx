'use client'

import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import GuestMeter from '@/components/manager/ui/GuestMeter'
import { addDays, today } from '@/lib/dates'

type TimetableHeaderProps = {
  date: string
  onDateChange: (date: string) => void
  /** Guests of the day and the most it may have; without a limit nothing is shown. */
  guests?: number
  limit?: number | null
  specialDayLabel?: string
  isClosed?: boolean
  eventNames?: string[]
}

export default function TimetableHeader({ date, onDateChange, guests = 0, limit = null, specialDayLabel, isClosed, eventNames }: TimetableHeaderProps) {
  const display = useDisplay()

  return (
    <div className="flex h-12 shrink-0 items-center gap-3 border-b border-black/6 bg-white px-6">
      <button
        onClick={() => onDateChange(addDays(date, -1))}
        className="flex h-7 w-7 items-center justify-center rounded-md border border-black/8 text-black/40 transition-colors hover:border-black/15 hover:text-black/70"
      >
        <ChevronLeft className="h-3.5 w-3.5" />
      </button>

      <button
        onClick={() => onDateChange(addDays(date, 1))}
        className="flex h-7 w-7 items-center justify-center rounded-md border border-black/8 text-black/40 transition-colors hover:border-black/15 hover:text-black/70"
      >
        <ChevronRight className="h-3.5 w-3.5" />
      </button>

      <p className="text-[13px] font-medium text-[#1a1a18]">
        {display.date(date, { weekday: 'long', month: 'long' })}
      </p>

      {specialDayLabel && (
        <span className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
          isClosed
            ? 'bg-red-50 text-red-600'
            : 'bg-amber-50 text-amber-700'
        }`}>
          {isClosed ? `Closed · ${specialDayLabel}` : `Modified hours · ${specialDayLabel}`}
        </span>
      )}

      {eventNames && eventNames.length > 0 && (
        <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-blue-50 text-blue-700">
          {eventNames.length === 1 ? eventNames[0] : `${eventNames.length} events`}
        </span>
      )}

      {date !== today() && (
        <button
          onClick={() => onDateChange(today())}
          className="flex items-center gap-1.5 rounded-md border border-black/8 px-2.5 py-1 text-[11px] text-black/40 transition-colors hover:border-black/15 hover:text-black/70"
        >
          <CalendarDays className="h-3 w-3" />
          Today
        </button>
      )}

      {limit !== null && <GuestMeter guests={guests} limit={limit} />}
    </div>
  )
}