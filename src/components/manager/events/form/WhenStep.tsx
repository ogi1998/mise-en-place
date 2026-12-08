'use client'

import { useDisplay } from '@/components/manager/layout/Preferences'
import MonthCalendar from '@/components/manager/ui/MonthCalendar'
import { Field, Input } from '@/components/ui/Field'
import Segmented from '@/components/ui/Segmented'
import TimePicker from '@/components/ui/TimePicker'
import { dayOfWeek, instantAt } from '@/lib/dates'
import { endsNextDay } from '@/schemas/manager/events'
import type { GuestLimits } from '@/services/bookings/guest-limit'
import { chosenArrivals, dayPlaces, possibleArrivals } from '@/services/manager/events/form'
import { asNumber, PressButton, Step, type SectionProps } from './FormParts'

const SPANS = [
  { value: 'day', label: 'Whole day' },
  { value: 'lunch', label: 'Lunch only' },
  { value: 'dinner', label: 'Dinner only' },
] as const

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const CHANGED = { shouldDirty: true, shouldValidate: true }

type Props = SectionProps & { number: number; today: string; marks: Record<string, string[]>; limits: GuestLimits }

export default function WhenStep(props: Props) {
  return props.values.kind === 'package' ? <PackageDays {...props} /> : <EventDay {...props} />
}

function ErrorText({ children }: { children?: string }) {
  return children ? <p role="alert" className="mt-1.5 text-label text-risk">{children}</p> : null
}

function EventDay({ form, values, number, today, marks, limits }: Props) {
  const display = useDisplay()
  const { setValue, formState: { errors } } = form
  const { date, time_start: start, time_end: end } = values
  const arrivals = chosenArrivals(values)

  function pickDate(day: string) {
    // The places follow the guest limit of the day until staff choose their own number.
    if (values.kind === 'restaurant' && values.capacity === dayPlaces(limits, date)) setValue('capacity', dayPlaces(limits, day), CHANGED)
    setValue('date', day, CHANGED)
  }

  function toggleArrival(time: string) {
    const next = arrivals.includes(time) ? arrivals.filter((t) => t !== time) : [...arrivals, time]
    if (next.length) setValue('arrival_times', next, CHANGED)
  }

  return (
    <Step number={number} title="When" done={!!date && !!start && !!end && !errors.date && !errors.time_end}>
      <div className="grid gap-5 sm:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
        <div>
          <MonthCalendar label="Date" today={today} selected={[date]} marks={marks} onPick={pickDate} />
          <p className="mt-1.5 px-1 text-label text-quiet">A dot marks a day that already has an event.</p>
          <ErrorText>{errors.date?.message}</ErrorText>
        </div>
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Starts">
              {(control) => <TimePicker {...control} value={start ?? ''} onChange={(time) => setValue('time_start', time, CHANGED)} />}
            </Field>
            <Field label="Ends" error={errors.time_end?.message} hint={start && end && endsNextDay(start, end) ? 'The next day' : undefined}>
              {(control) => <TimePicker {...control} hasError={!!errors.time_end} value={end ?? ''} onChange={(time) => setValue('time_end', time, CHANGED)} />}
            </Field>
          </div>
          {date && <p className="text-label text-muted">{display.date(date, { weekday: 'long', month: 'long' })}</p>}
          {values.kind === 'restaurant' && (
            <>
              <div>
                <p className="mb-1.5 text-label font-medium text-muted">Takes over the restaurant for</p>
                <Segmented label="Takes over the restaurant for" value={values.span} options={SPANS} onChange={(span) => setValue('span', span, CHANGED)} />
                <p className="mt-1.5 text-label text-quiet">
                  {values.span === 'day' ? 'Once published, guests can’t book a normal table on this day.' : 'Once published, guests can’t book a normal table during the event. The rest of the day stays open.'}
                </p>
              </div>
              {possibleArrivals(values).length > 1 && (
                <div>
                  <p className="mb-1.5 text-label font-medium text-muted">Arrival times</p>
                  <div role="group" aria-label="Arrival times" className="flex flex-wrap gap-1.5">
                    {possibleArrivals(values).map((time) => (
                      <PressButton key={time} pressed={arrivals.includes(time)} onClick={() => toggleArrival(time)}>{display.time(time)}</PressButton>
                    ))}
                  </div>
                  <p className="mt-1.5 text-label text-quiet">{arrivals.length === 1 ? 'Everyone arrives at the same time.' : `Guests choose one of ${arrivals.length} times.`}</p>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </Step>
  )
}

function PackageDays({ form, values, number, today, marks }: Props) {
  const display = useDisplay()
  const { register, setValue, formState: { errors } } = form
  const { weekdays, valid_from: from, valid_until: until } = values

  // First click: first day. Second click: last day. A third one starts again.
  function pick(day: string) {
    const isLast = from && !until && day >= from
    setValue('valid_from', isLast ? from : day, CHANGED)
    setValue('valid_until', isLast ? day : null, CHANGED)
  }

  return (
    <Step number={number} title="When" done={weekdays.length > 0 && !!from && !!until && !!values.daily_limit && !errors.valid_until}>
      <div>
        <p className="mb-1.5 text-label font-medium text-muted">On these weekdays</p>
        <div role="group" aria-label="Weekdays" className="flex flex-wrap gap-1.5">
          {WEEKDAYS.map((label, index) => {
            const day = index + 1
            const pressed = weekdays.includes(day)
            return <PressButton key={day} pressed={pressed} onClick={() => setValue('weekdays', pressed ? weekdays.filter((d) => d !== day) : [...weekdays, day], CHANGED)}>{label}</PressButton>
          })}
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
        <div>
          <MonthCalendar
            label="First and last day"
            today={today}
            selected={[from, until]}
            isInside={(day) => !!from && !!until && day > from && day < until && weekdays.includes(dayOfWeek(day))}
            marks={marks}
            onPick={pick}
          />
          <ErrorText>{errors.valid_until?.message}</ErrorText>
        </div>
        <div className="flex flex-col gap-4">
          <p aria-live="polite" className="text-ui text-ink">
            {!from ? 'Pick the first day in the calendar.' : !until ? `From ${display.date(from)}. Now pick the last day.` : `${display.date(from)} – ${display.date(until)}`}
          </p>
          <Field label="Most packages a day" hint="When they are gone, guests can’t add the package that day." error={errors.daily_limit?.message}>
            {(control) => <Input {...control} {...register('daily_limit', asNumber)} type="number" min={1} max={10_000} className="max-w-40" />}
          </Field>
          <Field label="Order at least, hours before" hint="So there is time to pay and to prepare the room. Later, guests can only book the table." error={errors.closes_hours?.message}>
            {(control) => <Input {...control} {...register('closes_hours', asNumber)} type="number" min={0} max={8760} className="max-w-40" />}
          </Field>
        </div>
      </div>
    </Step>
  )
}

/** 'Wed, 30 Dec 2026, 19:00'; null until there is a date and a start. */
export function useDeadline({ date, time_start, closes_hours }: Pick<SectionProps['values'], 'date' | 'time_start' | 'closes_hours'>): string | null {
  const display = useDisplay()
  if (!date || !time_start || !Number.isFinite(closes_hours)) return null
  const deadline = new Date(instantAt(date, time_start).getTime() - closes_hours * 3_600_000)
  return `${display.date(deadline, { weekday: 'short' })}, ${display.time(deadline)}`
}
