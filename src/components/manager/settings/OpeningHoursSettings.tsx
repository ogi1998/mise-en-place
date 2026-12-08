'use client'

import { useState } from 'react'
import HoursList from '@/components/guest/HoursList'
import { sendChange } from '@/components/manager/send'
import Button from '@/components/ui/Button'
import { Field, Select } from '@/components/ui/Field'
import Segmented from '@/components/ui/Segmented'
import { useToast } from '@/components/ui/Toast'
import { hoursError, isSummer, publishedHours, SLOT_INTERVALS, WEEKDAYS, type OpeningHours } from '@/lib/opening-hours'
import type { RestaurantHours } from '@/services/opening-hours'
import ClosedDates from './opening-hours/ClosedDates'
import DayRow from './opening-hours/DayRow'
import Holidays from './opening-hours/Holidays'
import MonthDaySelect from './opening-hours/MonthDaySelect'
import { SettingsPanel } from './SettingsParts'

const SEASONS = [{ value: 'summer', label: 'Summer' }, { value: 'rest', label: 'Rest of year' }] as const

type Props = { restaurantId: string; today: string; initial: RestaurantHours }

export default function OpeningHoursSettings({ restaurantId, today, initial }: Props) {
  const toast = useToast()
  const [saved, setSaved] = useState(initial.hours)
  const [isSaved, setIsSaved] = useState(initial.isSaved)
  const [hours, setHours] = useState(initial.hours)
  const [closedDates, setClosedDates] = useState(initial.closedDates)
  const [season, setSeason] = useState<'summer' | 'rest'>(isSummer(initial.hours, today) ? 'summer' : 'rest')
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Cancel also forgets what the rows remember of a day that was switched off.
  const [round, setRound] = useState(0)

  const hasChanges = JSON.stringify(hours) !== JSON.stringify(saved)

  function change(changes: Partial<OpeningHours>) {
    setHours((current) => ({ ...current, ...changes }))
    setError(null)
  }

  function cancel() {
    setHours(saved)
    setError(null)
    setRound(round + 1)
  }

  async function save() {
    const problem = hoursError(hours)
    if (problem) return setError(problem)
    setIsBusy(true)
    const result = await sendChange<OpeningHours>('/api/manager/opening-hours', 'PUT', hours)
    setIsBusy(false)
    if (result.error !== undefined) return setError(result.error)
    setSaved(result)
    setHours(result)
    setIsSaved(true)
    toast({ message: 'Opening hours saved. Online booking follows them now.' })
  }

  return (
    <SettingsPanel title="Opening hours" description="Guests can book online from opening until the last booking. Staff can add bookings at any time.">
      {!isSaved && (
        <p role="status" className="rounded-field bg-wait-bg px-3 py-2 text-ui text-wait">
          These are starting hours, and online booking already uses them. Please check and save them; only then does your public page show them.
        </p>
      )}

      <fieldset disabled={isBusy} className="min-w-0 space-y-8">
        <section aria-label="Hours of the week" key={`${season}-${round}`}>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <Segmented label="Season" value={season} options={SEASONS} onChange={setSeason} />
            {season === 'summer' ? (
              <div className="flex flex-wrap items-center gap-2 text-ui text-muted">
                from <MonthDaySelect label="Summer starts" value={hours.summer_from} onChange={(summer_from) => change({ summer_from })} />
                to <MonthDaySelect label="Summer ends" value={hours.summer_to} onChange={(summer_to) => change({ summer_to })} />
                every year
              </div>
            ) : <p className="text-ui text-muted">Every day outside summer.</p>}
          </div>
          <ul className="mt-3 border-t border-line">
            {WEEKDAYS.map((name, day) => (
              <DayRow key={name} name={name} services={hours[season][day]} onChange={(services) => change({ [season]: hours[season].map((old, index) => (index === day ? services : old)) })} />
            ))}
          </ul>
          <Field label="Guests can book a table" className="mt-5 w-60">
            {(control) => (
              <Select {...control} value={hours.slot_interval} onChange={(event) => change({ slot_interval: Number(event.target.value) })}>
                {SLOT_INTERVALS.map((minutes) => <option key={minutes} value={minutes}>{minutes === 60 ? 'every hour' : `every ${minutes} minutes`}</option>)}
              </Select>
            )}
          </Field>
        </section>

        <Holidays key={round} today={today} holidays={hours.holidays} onChange={(holidays) => change({ holidays })} />

        <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-2 border-t border-line bg-panel py-3">
          <p role="alert" className="min-w-0 flex-1 text-ui text-risk">{error}</p>
          {hasChanges && !error && <p className="text-label text-muted">Not saved yet</p>}
          <Button onClick={cancel} disabled={!hasChanges}>Cancel</Button>
          <Button variant="primary" onClick={save} disabled={isSaved && !hasChanges}>{isBusy ? 'Saving …' : 'Save hours'}</Button>
        </div>
      </fieldset>

      <ClosedDates restaurantId={restaurantId} today={today} closedDates={closedDates} onChange={setClosedDates} />

      {isSaved && (
        <section aria-labelledby="published-hours">
          <h2 id="published-hours" className="text-title font-semibold text-ink">Published opening hours</h2>
          <p className="mt-0.5 mb-4 text-label text-quiet">What guests see on your public page, in their language. It follows the saved hours by itself.</p>
          <div className="max-w-[400px] rounded-card border border-line p-5 text-ui">
            <HoursList hours={publishedHours(saved, closedDates, today)} language="en" />
          </div>
        </section>
      )}
    </SettingsPanel>
  )
}
