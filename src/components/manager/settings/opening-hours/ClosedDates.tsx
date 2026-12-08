'use client'

import { useState } from 'react'
import { X } from 'lucide-react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import MonthCalendar from '@/components/manager/ui/MonthCalendar'
import Button from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Field'
import IconButton from '@/components/ui/IconButton'
import { useToast } from '@/components/ui/Toast'
import { HOLDS_PLACE } from '@/lib/bookings'
import { addDays } from '@/lib/dates'
import { MAX_REASON, type ClosedDate } from '@/lib/opening-hours'
import { plural } from '@/lib/plural'
import { supabase } from '@/lib/supabase'
import { addClosedDate, removeClosedDate } from '@/services/opening-hours'

const MAX_DAYS = 366

type Props = { restaurantId: string; today: string; closedDates: ClosedDate[]; onChange: (update: (current: ClosedDate[]) => ClosedDate[]) => void }

const byDate = (a: ClosedDate, b: ClosedDate) => a.date_from.localeCompare(b.date_from)

/** A day or a range when the restaurant is closed. Saved at once, unlike the hours. */
export default function ClosedDates({ restaurantId, today, closedDates, onChange }: Props) {
  const display = useDisplay()
  const toast = useToast()
  const [from, setFrom] = useState<string | null>(null)
  const [to, setTo] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [isBusy, setIsBusy] = useState(false)

  const rangeText = (first: string, last: string) =>
    first === last ? display.date(first, { weekday: 'short' }) : `${display.date(first, { weekday: 'short' })} – ${display.date(last, { weekday: 'short' })}`
  const isClosed = (date: string) => closedDates.some(({ date_from, date_to }) => date >= date_from && date <= date_to)
  const isTooLong = !!from && !!to && to > addDays(from, MAX_DAYS)

  function pick(date: string) {
    const isLast = from && !to && date > from
    setFrom(isLast ? from : date)
    setTo(isLast ? date : null)
  }

  async function add() {
    if (!from || isBusy) return
    setIsBusy(true)
    const range = { date_from: from, date_to: to ?? from }
    const { data, error } = await addClosedDate(supabase, restaurantId, { ...range, reason: reason.trim() || null })
    if (data) {
      onChange((current) => [...current, data].sort(byDate))
      setFrom(null)
      setTo(null)
      setReason('')
      // Closing changes no booking, so staff must know who to call.
      const { count } = await supabase.from('bookings').select('id', { count: 'exact', head: true })
        .eq('restaurant_id', restaurantId).in('status', HOLDS_PLACE).gte('booking_date', range.date_from).lte('booking_date', range.date_to)
      toast({ message: count ? `Closed. There ${count === 1 ? 'is' : 'are'} still ${plural(count, 'booking')} then: please tell the guests.` : 'Closed for online booking.' })
    } else {
      toast({ message: error })
    }
    setIsBusy(false)
  }

  async function remove(closed: ClosedDate) {
    const error = await removeClosedDate(supabase, closed.id)
    if (error) return toast({ message: error })
    onChange((current) => current.filter(({ id }) => id !== closed.id))
    toast({
      message: `${rangeText(closed.date_from, closed.date_to)} is open again.`,
      onUndo: async () => {
        const { data, error } = await addClosedDate(supabase, restaurantId, { date_from: closed.date_from, date_to: closed.date_to, reason: closed.reason })
        if (data) onChange((current) => [...current, data].sort(byDate))
        else toast({ message: error })
      },
    })
  }

  return (
    <section aria-labelledby="closed-dates">
      <h2 id="closed-dates" className="text-title font-semibold text-ink">Closed dates</h2>
      <p className="mt-0.5 mb-4 text-label text-quiet">A holiday, a private event, renovation. Guests can’t book these days online; bookings you already have stay. Saved at once.</p>
      <div className="grid gap-6 sm:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
        <MonthCalendar label="Closed from and until" today={today} selected={[from, to]} isInside={(date) => isClosed(date) || (!!from && !!to && date > from && date < to)} onPick={pick} />
        <div className="flex flex-col gap-4">
          <p aria-live="polite" className="text-ui text-ink">
            {!from ? 'Pick the first day in the calendar.' : !to ? `${display.date(from, { weekday: 'short' })}. For more days, pick the last one too.` : rangeText(from, to)}
          </p>
          <Field label="Reason (optional, only staff see it)">
            {(control) => <Input {...control} value={reason} maxLength={MAX_REASON} placeholder="e.g. Private event" onChange={(event) => setReason(event.target.value)} />}
          </Field>
          {isTooLong && <p role="alert" className="text-label text-risk">Choose at most a year at a time.</p>}
          <Button variant="primary" onClick={add} disabled={!from || isTooLong || isBusy} className="self-start">Add closed date</Button>
        </div>
      </div>
      <ul className="mt-5 border-t border-line">
        {closedDates.filter(({ date_to }) => date_to >= today).map((closed) => (
          <li key={closed.id} className="flex min-h-13 items-center justify-between gap-3 border-b border-line py-2">
            <div className="min-w-0">
              <p className="text-ui font-medium text-ink">{rangeText(closed.date_from, closed.date_to)}</p>
              {closed.reason && <p className="text-label break-words text-quiet">{closed.reason}</p>}
            </div>
            <IconButton label={`Open again: ${rangeText(closed.date_from, closed.date_to)}`} onClick={() => remove(closed)}><X size={16} /></IconButton>
          </li>
        ))}
        {!closedDates.length && <li className="py-4 text-ui text-quiet">No closed dates coming up.</li>}
      </ul>
    </section>
  )
}
