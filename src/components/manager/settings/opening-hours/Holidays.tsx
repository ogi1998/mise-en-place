'use client'

import { useState } from 'react'
import { X } from 'lucide-react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import Button from '@/components/ui/Button'
import { Field, Input, Select } from '@/components/ui/Field'
import IconButton from '@/components/ui/IconButton'
import { holidayDate, KNOWN_HOLIDAYS, type Holiday } from '@/lib/opening-hours'
import DayRow from './DayRow'
import MonthDaySelect, { monthDayText } from './MonthDaySelect'

type Props = { today: string; holidays: Holiday[]; onChange: (holidays: Holiday[]) => void }

const OTHER = 'other'
const MOVABLE = ['easter', 'easter-monday']

/** The next time a holiday comes. */
function nextDate(on: string, today: string): string {
  const year = Number(today.slice(0, 4))
  const thisYear = holidayDate(on, year)
  return thisYear >= today ? thisYear : holidayDate(on, year + 1)
}

/** Days of every year with their own hours. Saved together with the week. */
export default function Holidays({ today, holidays, onChange }: Props) {
  const display = useDisplay()
  const [picked, setPicked] = useState('')
  const [day, setDay] = useState(today.slice(5))
  const [name, setName] = useState('')

  const byDate = (a: { on: string }, b: { on: string }) => nextDate(a.on, today).localeCompare(nextDate(b.on, today))
  const isTaken = (on: string) => holidays.some((holiday) => holiday.on === on)
  const on = picked === OTHER ? day : picked
  const newName = picked === OTHER ? name.trim() : KNOWN_HOLIDAYS.find((known) => known.on === picked)?.name ?? ''

  function add() {
    onChange([...holidays, { on, name: newName, services: [] }].sort(byDate))
    setPicked('')
    setName('')
  }

  return (
    <section aria-labelledby="holiday-hours">
      <h2 id="holiday-hours" className="text-title font-semibold text-ink">Holiday hours</h2>
      <p className="mt-0.5 text-label text-quiet">Every year. They replace the hours of the week, also on days that are otherwise closed.</p>
      <ul className="mt-2">
        {[...holidays].sort(byDate).map((holiday) => (
          <DayRow
            key={holiday.on}
            name={holiday.name}
            hint={MOVABLE.includes(holiday.on) ? display.date(nextDate(holiday.on, today)) : monthDayText(holiday.on)}
            services={holiday.services}
            onChange={(services) => onChange(holidays.map((other) => (other.on === holiday.on ? { ...other, services } : other)))}
            action={<IconButton label={`Remove ${holiday.name}`} onClick={() => onChange(holidays.filter((other) => other.on !== holiday.on))}><X size={16} /></IconButton>}
          />
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <Field label="Add a holiday" className="w-60">
          {(control) => (
            <Select {...control} value={picked} onChange={(event) => setPicked(event.target.value)}>
              <option value="">Choose a day</option>
              {KNOWN_HOLIDAYS.filter((known) => !isTaken(known.on)).sort(byDate).map((known) => <option key={known.on} value={known.on}>{known.name}</option>)}
              <option value={OTHER}>Another day …</option>
            </Select>
          )}
        </Field>
        {picked === OTHER && (
          <>
            <MonthDaySelect label="Day of the holiday" value={day} onChange={setDay} />
            <Field label="Name" className="w-52">{(control) => <Input {...control} value={name} maxLength={60} onChange={(event) => setName(event.target.value)} />}</Field>
          </>
        )}
        <Button onClick={add} disabled={!on || !newName || isTaken(on)} className="h-11 md:h-[38px]">Add</Button>
        {picked === OTHER && isTaken(day) && <p role="status" className="w-full text-label text-risk">This day is already in the list.</p>}
      </div>
    </section>
  )
}
