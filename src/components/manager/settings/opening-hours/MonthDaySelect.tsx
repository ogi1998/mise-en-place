'use client'

import { Select } from '@/components/ui/Field'
import { daysInMonth, formatDate } from '@/lib/dates'

// A leap year, so 29 February can be picked.
const YEAR = 2024
const MONTHS = Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, '0'))

/** '07-01' → '1 July' */
export const monthDayText = (value: string) => formatDate(`${YEAR}-${value}`, 'en-GB', { day: 'numeric', month: 'long' })

/** A day of every year, 'MM-DD'. */
export default function MonthDaySelect({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const [month, day] = value.split('-')

  function changeMonth(next: string) {
    onChange(`${next}-${String(Math.min(Number(day), daysInMonth(YEAR, Number(next)))).padStart(2, '0')}`)
  }

  return (
    <div role="group" aria-label={label} className="flex gap-1.5">
      <div className="w-[72px]">
        <Select aria-label={`${label}, day`} value={day} onChange={(event) => onChange(`${month}-${event.target.value}`)}>
          {Array.from({ length: daysInMonth(YEAR, Number(month)) }, (_, index) => (
            <option key={index} value={String(index + 1).padStart(2, '0')}>{index + 1}</option>
          ))}
        </Select>
      </div>
      <div className="w-[124px]">
        <Select aria-label={`${label}, month`} value={month} onChange={(event) => changeMonth(event.target.value)}>
          {MONTHS.map((option) => <option key={option} value={option}>{formatDate(`${YEAR}-${option}-01`, 'en-GB', { month: 'long' })}</option>)}
        </Select>
      </div>
    </div>
  )
}
