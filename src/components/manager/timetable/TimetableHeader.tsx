'use client'

import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import { addDays, today } from '@/lib/dates'

const BUTTON = 'flex h-7 items-center justify-center rounded-md border border-black/8 text-black/40 transition-colors hover:border-black/15 hover:text-black/70'

/** Date of the Bookings list, in the old look until that screen is rebuilt. The Timetable has its own since #75. */
export default function TimetableHeader({ date, onDateChange }: { date: string; onDateChange: (date: string) => void }) {
  const display = useDisplay()
  return (
    <div className="flex min-h-12 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-black/6 bg-white px-6 py-2">
      <button type="button" aria-label="Previous day" onClick={() => onDateChange(addDays(date, -1))} className={`${BUTTON} w-7`}><ChevronLeft className="h-3.5 w-3.5" /></button>
      <button type="button" aria-label="Next day" onClick={() => onDateChange(addDays(date, 1))} className={`${BUTTON} w-7`}><ChevronRight className="h-3.5 w-3.5" /></button>
      <p className="text-[13px] font-medium text-[#1a1a18]">{display.date(date, { weekday: 'long', month: 'long' })}</p>
      {date !== today() && <button type="button" onClick={() => onDateChange(today())} className={`${BUTTON} gap-1.5 px-2.5 text-[11px]`}><CalendarDays className="h-3 w-3" /> Today</button>}
    </div>
  )
}
