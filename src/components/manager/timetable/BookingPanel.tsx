'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Minus, Plus, X } from 'lucide-react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import { STATUS } from '@/components/manager/ui/status'
import Button from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { Field, Input, Select, Textarea } from '@/components/ui/Field'
import IconButton from '@/components/ui/IconButton'
import { actionLabel, type BookingChanges } from '@/hooks/manager/bookings/useBookingChanges'
import { AREA_WISH_LABELS, BOOKING_CHANGED, bookingActions, DAY_FULL, holdsPlace, TABLE_NOTE_MAX, type AreaWish, type BookingAction } from '@/lib/bookings'
import { addDays, dateOf, today } from '@/lib/dates'
import { plural } from '@/lib/plural'
import { supabase } from '@/lib/supabase'
import { NEW_BOOKING_LIMITS, type bookingChangeSchema } from '@/schemas/manager/bookings'
import { bookingGuestName } from '@/services/manager/bookings/guest-name'
import { packageMoney, packageName } from '@/services/manager/bookings/package'
import { clock, endOf, startOf } from '@/services/manager/timetable/day'
import { guestBody, guestChanged, guestProblem, lengthOfBooking, moveStart, placeOf, tableSuggestions, typedGuestOf, type TypedGuest } from '@/services/manager/timetable/details'
import { LENGTHS, lengthLabel } from '@/services/manager/timetable/draft'
import type { TimetableBooking } from '@/services/manager/timetable/types'
import type { z } from 'zod'

type Change = z.input<typeof bookingChangeSchema>
/** null: saved. An error to show, with its code. `dropped`: the panel said why, the field shows the saved value again. */
type Saved = null | { error: string; code?: string } | 'dropped'

type Props = {
  booking: TimetableBooking
  changes: BookingChanges
  /** Inside and Terrace, as far as they are open. */
  areas: AreaWish[]
  restaurantId: string
  /** Asks and moves; answers whether it moved. */
  onMove: (to: { date: string; start: string }) => Promise<boolean>
  /** Someone else changed the booking: load the day again. */
  onStale: () => void
  onClose: () => void
  /** In a panel of its own, which has its own Close button. */
  isInDialog?: boolean
}

const STATUS_NOTES: Partial<Record<string, string>> = {
  cancelled: 'Cancelled. These guests don’t count towards the day’s max.',
  no_show: 'No-show. These guests don’t count towards the day’s max.',
  declined: 'Declined. These guests don’t count towards the day’s max.',
}

/** Answers to requests and packages; seated, no-show, cancel and undo have places of their own. */
const ANSWERS: BookingAction[] = ['confirm', 'decline', 'mark_paid']

/** Details of one booking in the side panel (#77). Every field saves on its own when staff leave it. */
export default function BookingPanel({ booking, changes, areas, restaurantId, onMove, onStale, onClose, isInDialog }: Props) {
  const display = useDisplay()
  const [notice, setNotice] = useState<string | null>(null)
  // Grows when someone else changed the booking: what staff were typing gives way to what is saved.
  const [generation, setGeneration] = useState(0)
  const actions = bookingActions(booking)
  const isActive = holdsPlace(booking.status)
  const start = startOf(booking)
  const { label, tone } = STATUS[booking.status]
  const tablesId = useId()
  // One save after the other, each from what the one before saved: staff often leave one field for the next at once.
  const queue = useRef(Promise.resolve())
  const seen = useRef(booking.updated_at)
  useEffect(() => { seen.current = booking.updated_at }, [booking.updated_at])
  const tables = useTables(restaurantId)

  /** Every change goes through here: a change by someone else meanwhile is never overwritten. */
  function save(change: Change): Promise<Saved> {
    const saved = queue.current.then(() => send(change))
    queue.current = saved.then(() => undefined)
    return saved
  }

  async function send(change: Change): Promise<Saved> {
    const problem = await changes.edit({ id: booking.id, updated_at: seen.current }, change)
    if (problem.error === undefined) {
      seen.current = problem.updated_at
      setNotice(null)
      return null
    }
    if (problem.code === BOOKING_CHANGED) {
      setNotice(problem.error)
      setGeneration((count) => count + 1)
      onStale()
      return 'dropped'
    }
    return problem
  }

  return (
    <section aria-label="Reservation" className="flex flex-col gap-5" onKeyDown={(event) => { if (event.key === 'Escape' && !event.defaultPrevented) onClose() }}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-label text-quiet tabular-nums">{display.date(dateOf(booking.start_time), { weekday: 'short', year: false })} · {booking.booking_number}</p>
          <h2 className="mt-0.5 truncate text-[22px] font-semibold tracking-tight text-ink">{bookingGuestName(booking)}</h2>
          <p className="mt-1 text-ui text-muted tabular-nums">
            {display.time(clock(start))}–{display.time(clock(endOf(booking)))} · {plural(booking.party_size, 'guest')}
          </p>
        </div>
        {!isInDialog && <IconButton label="Close details" onClick={onClose}><X size={16} /></IconButton>}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Chip tone={tone}>{label}</Chip>
        {booking.over_limit && <Chip tone="wait">Added over the guest limit</Chip>}
      </div>
      {booking.package && (
        <p className="text-ui text-muted">{packageName(booking)} · {packageMoney(booking, (value) => display.date(value, { year: false }))}</p>
      )}
      {notice && <p role="status" className="rounded-field bg-wait-bg px-3 py-2 text-ui text-wait">{notice}</p>}

      {actions.some((action) => ANSWERS.includes(action)) && (
        <div className="flex flex-wrap gap-2">
          {ANSWERS.filter((action) => actions.includes(action)).map((action) => (
            <Button key={action} variant={action === 'decline' ? 'secondary' : 'primary'} onClick={() => changes.act(booking, action)}>{actionLabel(action, booking)}</Button>
          ))}
        </div>
      )}

      {(isActive || actions.includes('undo')) && (
        <div className="grid grid-cols-2 gap-2">
          {isActive && (
            <>
              <Button disabled={!actions.includes('seat')} onClick={() => changes.act(booking, 'seat')}>Mark seated</Button>
              <Button disabled={!actions.includes('no_show')} onClick={() => changes.act(booking, 'no_show')}>No-show</Button>
            </>
          )}
          {actions.includes('undo') && <Button className="col-span-2" onClick={() => changes.act(booking, 'undo')}>{actionLabel('undo', booking)}</Button>}
        </div>
      )}
      {STATUS_NOTES[booking.status] && <p className="text-ui text-muted">{STATUS_NOTES[booking.status]}</p>}

      {isActive && <When key={`${booking.start_time}-${generation}`} booking={booking} onMove={onMove} onLength={(minutes) => save({ minutes })} />}

      <Guests key={`${booking.party_size}-${generation}`} booking={booking} onSave={(party_size, over_limit) => save({ party_size, ...(over_limit && { over_limit }) })} />

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-ui font-semibold text-ink">Where</legend>
        <Field label="Area">
          {(control) => (
            <Select {...control} value={booking.area_wish ?? ''} onChange={(event) => void save({ area_wish: areas.find((area) => area === event.target.value) ?? (event.target.value === booking.area_wish ? booking.area_wish : null) })}>
              <option value="">No preference</option>
              {[...new Set([...areas, ...(booking.area_wish ? [booking.area_wish] : [])])].map((area) => <option key={area} value={area}>{AREA_WISH_LABELS[area]}</option>)}
            </Select>
          )}
        </Field>
        <SavedField label="Table" hint="Optional, only a note. Enter or leaving the field saves it." value={booking.table_note} maxLength={TABLE_NOTE_MAX} list={tablesId} onSave={(value) => save({ table_note: value })} />
        <datalist id={tablesId}>{tables.map((table) => <option key={table} value={table} />)}</datalist>
      </fieldset>

      <GuestFields key={`${booking.guest_id}-${generation}`} booking={booking} onSave={(typed) => save({ guest: guestBody(typed) })} />

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-ui font-semibold text-ink">Notes</legend>
        <SavedField label="Notes" value={booking.notes} multiline maxLength={1000} onSave={(value) => save({ notes: value })} />
        <SavedField label="Allergies" value={booking.allergy_note} multiline maxLength={NEW_BOOKING_LIMITS.allergy_note} onSave={(value) => save({ allergy_note: value })} />
        {(booking.allergens?.length ?? 0) > 0 && <p className="-mt-1 text-label text-muted">Given when booking: {booking.allergens?.join(', ')}</p>}
        <SavedField label="Occasion" value={booking.occasion} maxLength={NEW_BOOKING_LIMITS.occasion} placeholder="Birthday, anniversary …" onSave={(value) => save({ occasion: value })} />
        <SavedField label="Staff note" hint="Only for staff." value={booking.internal_notes} multiline maxLength={5000} onSave={(value) => save({ internal_notes: value })} />
      </fieldset>

      {actions.includes('cancel') && (
        <Button variant="ghost" className="self-start text-risk! hover:bg-risk-bg!" onClick={async () => { if (await changes.act(booking, 'cancel')) onClose() }}>Cancel reservation</Button>
      )}
    </section>
  )
}

/** Tables to suggest: those that exist, and notes of the last 90 days. Loaded once per panel. */
function useTables(restaurantId: string): string[] {
  const [tables, setTables] = useState<string[]>([])
  useEffect(() => {
    let isCurrent = true
    Promise.all([
      supabase.from('tables').select('name').eq('restaurant_id', restaurantId).eq('is_active', true),
      supabase.from('bookings').select('table_note').eq('restaurant_id', restaurantId).not('table_note', 'is', null).gte('booking_date', addDays(today(), -90)).limit(1000),
    ]).then(([saved, used]) => {
      if (isCurrent) setTables(tableSuggestions((saved.data ?? []).map(({ name }) => name), (used.data ?? []).map(({ table_note }) => table_note)))
    })
    return () => { isCurrent = false }
  }, [restaurantId])
  return tables
}

type SavedFieldProps = {
  label: string
  hint?: string
  value: string | null
  onSave: (value: string | null) => Promise<Saved>
  multiline?: boolean
  maxLength: number
  placeholder?: string
  list?: string
}

/** A field that saves when staff leave it, and on Enter in a single line. Esc takes the change back. */
function SavedField({ label, hint, value, onSave, multiline, maxLength, placeholder, list }: SavedFieldProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const sent = useRef<string | null>(null)

  async function save(typed: string) {
    if (typed.trim() === (value ?? '').trim()) return setDraft(null)
    if (sent.current === typed) return
    sent.current = typed
    const result = await onSave(typed.trim() || null)
    sent.current = null
    if (result && result !== 'dropped') return setError(result.error)
    setError(null)
    // Unless they went on typing meanwhile.
    setDraft((current) => (result === 'dropped' || current === typed ? null : current))
  }

  // The panel can close or show another booking without a blur; the change must not be lost.
  const onGone = useRef(() => {})
  useEffect(() => {
    onGone.current = () => { if (draft !== null && sent.current !== draft && draft.trim() !== (value ?? '').trim()) void onSave(draft.trim() || null) }
  })
  useEffect(() => () => onGone.current(), [])

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Enter' && !multiline) {
      event.preventDefault()
      event.currentTarget.blur()
    }
    if (event.key === 'Escape' && draft !== null) {
      // Takes the change back; only the next Esc closes the panel.
      event.preventDefault()
      event.stopPropagation()
      setDraft(null)
      setError(null)
    }
  }

  const props = {
    value: draft ?? value ?? '',
    maxLength,
    placeholder,
    onKeyDown,
    onBlur: () => { if (draft !== null) void save(draft) },
  }
  return (
    <Field label={label} hint={hint} error={error ?? undefined}>
      {(control) => multiline
        ? <Textarea {...control} {...props} rows={2} onChange={(event) => setDraft(event.target.value)} />
        : <Input {...control} {...props} list={list} autoComplete="off" onChange={(event) => setDraft(event.target.value)} />}
    </Field>
  )
}

/** Date and time with a Move button, which asks first; the length saves at once. */
function When({ booking, onMove, onLength }: { booking: TimetableBooking; onMove: Props['onMove']; onLength: (minutes: number) => Promise<Saved> }) {
  const display = useDisplay()
  const now = placeOf(booking)
  const [to, setTo] = useState(now)
  const [isMoving, setIsMoving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const minutes = lengthOfBooking(booking)
  const isChanged = to.date !== now.date || to.start !== now.start

  async function move() {
    setIsMoving(true)
    await onMove(to)
    setIsMoving(false)
  }

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-ui font-semibold text-ink">When</legend>
      <div className="grid grid-cols-[1fr_auto] gap-3">
        <Field label="Date">
          {(control) => <Input {...control} type="date" required value={to.date} onChange={(event) => { if (event.target.value) setTo({ ...to, date: event.target.value }) }} />}
        </Field>
        <Field label="Time">
          {(control) => <Input {...control} type="time" step={300} value={to.start} onChange={(event) => { const start = moveStart(event.target.value); if (start) setTo({ ...to, start }) }} className="w-32" />}
        </Field>
      </div>
      {isChanged && (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" disabled={isMoving} onClick={move}>Move to {to.date === now.date ? '' : `${display.date(to.date, { weekday: 'short', year: false })}, `}{display.time(to.start)}</Button>
          <Button variant="ghost" disabled={isMoving} onClick={() => setTo(now)}>Keep</Button>
        </div>
      )}
      <Field label="Length" error={error ?? undefined}>
        {(control) => (
          <Select {...control} value={minutes} onChange={async (event) => { const result = await onLength(Number(event.target.value)); setError(result && result !== 'dropped' ? result.error : null) }}>
            {[...new Set([...LENGTHS, minutes])].sort((a, b) => a - b).map((length) => <option key={length} value={length}>{lengthLabel(length)}</option>)}
          </Select>
        )}
      </Field>
    </fieldset>
  )
}

/** The number of guests: saved after a short pause, so a few clicks are one change. Over the limit it asks first. */
function Guests({ booking, onSave }: { booking: TimetableBooking; onSave: (guests: number, overLimit: boolean) => Promise<Saved> }) {
  const [guests, setGuests] = useState(booking.party_size)
  const [warning, setWarning] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const anywayRef = useRef<HTMLButtonElement>(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => { if (warning) anywayRef.current?.focus() }, [warning])

  async function save(count: number, overLimit = false) {
    if (count === booking.party_size || !Number.isInteger(count)) return
    setError(null)
    const result = await onSave(count, overLimit)
    if (result === null) return setWarning(null)
    if (result === 'dropped') return setGuests(booking.party_size)
    if (result.code === DAY_FULL) return setWarning(result.error)
    setGuests(booking.party_size)
    setError(result.error)
  }

  function change(count: number) {
    const next = Math.max(1, Math.min(NEW_BOOKING_LIMITS.guests, count))
    setGuests(next)
    setWarning(null)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => void save(next), 700)
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor="booking-guests-count" className="text-ui font-semibold text-ink">Guests</label>
        <div role="group" aria-label="Guests" className="inline-flex items-center rounded-control bg-control p-0.5">
          <IconButton label="Fewer guests" disabled={guests <= 1} onClick={() => change(guests - 1)}><Minus size={16} /></IconButton>
          <input
            id="booking-guests-count"
            type="number"
            inputMode="numeric"
            min={1}
            max={NEW_BOOKING_LIMITS.guests}
            value={Number.isNaN(guests) ? '' : guests}
            onChange={(event) => { setGuests(event.target.valueAsNumber); setWarning(null) }}
            onBlur={() => { clearTimeout(timer.current); if (Number.isInteger(guests)) change(guests); else setGuests(booking.party_size) }}
            onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur() }}
            className="h-8 w-12 [appearance:textfield] bg-transparent text-center text-base font-semibold text-ink tabular-nums focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <IconButton label="More guests" disabled={guests >= NEW_BOOKING_LIMITS.guests} onClick={() => change(guests + 1)}><Plus size={16} /></IconButton>
        </div>
      </div>
      {error && <p role="alert" className="text-label text-risk">{error}</p>}
      {warning && (
        <div role="alert" className="flex flex-col gap-2 rounded-field bg-wait-bg px-3 py-2 text-ui text-wait">
          <p><span className="font-medium">Over the guest limit.</span> {warning}</p>
          <div className="flex flex-wrap gap-2">
            <Button ref={anywayRef} variant="primary" onClick={() => void save(guests, true)}>Save anyway</Button>
            <Button onClick={() => { setGuests(booking.party_size); setWarning(null) }}>Keep {booking.party_size}</Button>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Name and contact, saved together: the booking then belongs to a guest who says exactly that, or a new one (#76's
 * rule), because guests are shared by all restaurants.
 */
function GuestFields({ booking, onSave }: { booking: TimetableBooking; onSave: (typed: TypedGuest) => Promise<Saved> }) {
  const [typed, setTyped] = useState(() => typedGuestOf(booking.guests))
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const isChanged = guestChanged(booking.guests, typed)

  if (booking.erased_at) {
    return <p className="text-ui text-muted">The guest was erased, so there is no name or contact.</p>
  }

  async function save() {
    const problem = guestProblem(typed)
    if (problem) return setError(problem)
    setIsSaving(true)
    const result = await onSave(typed)
    setIsSaving(false)
    setError(result && result !== 'dropped' ? result.error : null)
  }

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-ui font-semibold text-ink">Guest</legend>
      <form
        noValidate
        className="contents"
        onSubmit={(event) => { event.preventDefault(); if (isChanged) void save() }}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || !isChanged) return
          event.preventDefault()
          event.stopPropagation()
          setTyped(typedGuestOf(booking.guests))
          setError(null)
        }}
      >
        <Field label="Name">
          {(control) => <Input {...control} autoComplete="off" maxLength={NEW_BOOKING_LIMITS.name} value={typed.name} onChange={(event) => setTyped({ ...typed, name: event.target.value })} />}
        </Field>
        <Field label="Phone">
          {(control) => <Input {...control} type="tel" autoComplete="off" maxLength={NEW_BOOKING_LIMITS.phone} value={typed.phone} onChange={(event) => setTyped({ ...typed, phone: event.target.value })} />}
        </Field>
        <Field label="Email" hint={typed.email.trim() ? undefined : 'Without an email the guest can’t be told about a move or cancellation.'}>
          {(control) => <Input {...control} type="email" autoComplete="off" value={typed.email} onChange={(event) => setTyped({ ...typed, email: event.target.value })} />}
        </Field>
        {error && <p role="alert" className="text-label text-risk">{error}</p>}
        {isChanged && (
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="primary" disabled={isSaving}>{isSaving ? 'Saving…' : 'Save guest'}</Button>
            <Button variant="ghost" disabled={isSaving} onClick={() => { setTyped(typedGuestOf(booking.guests)); setError(null) }}>Keep</Button>
          </div>
        )}
      </form>
    </fieldset>
  )
}
