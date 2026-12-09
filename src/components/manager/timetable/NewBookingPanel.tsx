'use client'

import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Minus, Plus, X } from 'lucide-react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import { sendChange } from '@/components/manager/send'
import Button from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { Field, Input, Select, Textarea } from '@/components/ui/Field'
import IconButton from '@/components/ui/IconButton'
import Segmented from '@/components/ui/Segmented'
import Toggle from '@/components/ui/Toggle'
import { AREA_WISH_LABELS, DAY_FULL, TABLE_NOTE_MAX, type AreaWish } from '@/lib/bookings'
import { LANGUAGE_NAMES, LANGUAGES } from '@/lib/i18n/languages'
import type { GuestInformed } from '@/lib/messages/notify'
import { DAY_CLOSED } from '@/lib/opening-hours'
import { supabase } from '@/lib/supabase'
import { NEW_BOOKING_LIMITS, STAFF_SOURCES } from '@/schemas/manager/bookings'
import { clock } from '@/services/manager/timetable/day'
import {
  draftBody, draftProblem, endAt, endOf, isEmail, LENGTHS, lengthLabel, lengthOf, minutesOf, SOURCE_LABELS, startAt, withEmail, withGuest, type Draft, type KnownGuest,
} from '@/services/manager/timetable/draft'

export type Added = { id: string; date: string; message: string; informed?: GuestInformed }

type Props = {
  draft: Draft
  onChange: (draft: Draft) => void
  onClose: () => void
  onAdded: (added: Added) => void
  /** Inside and Terrace, as far as they are open. */
  areas: AreaWish[]
  /** Show When, Where, Guest and Notes at once. */
  isExpanded: boolean
  onExpand: (isExpanded: boolean) => void
  /** Something staff tried that waits for this form, e.g. opening another booking. */
  notice: string | null
  /** Changes whenever the cursor should go to the name: every new place for the draft. */
  focusRequest: number
  /** In a panel of its own, which has its own Close button. */
  isInDialog?: boolean
  /** For the Table field: room codes, then notes used before. */
  tables?: string[]
}

/** What staff may do anyway, and what the second request sends along. */
const WARNINGS: Record<string, { label: string; allow: object }> = {
  [DAY_FULL]: { label: 'Over the guest limit', allow: { over_limit: true } },
  [DAY_CLOSED]: { label: 'Closed on this day', allow: { on_closed_date: true } },
}

/** The form for a new booking in the side panel (#76). The draft lives in the Timetable, so it survives other days and zoom. */
export default function NewBookingPanel({ draft, onChange, onClose, onAdded, areas, isExpanded, onExpand, notice, focusRequest, isInDialog, tables = [] }: Props) {
  const display = useDisplay()
  const [suggestions, setSuggestions] = useState<KnownGuest[]>([])
  const [highlighted, setHighlighted] = useState(-1)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Refusals staff have seen: Add anyway sends these along.
  const [warning, setWarning] = useState<{ text: string; code: string } | null>(null)
  const [allowed, setAllowed] = useState<object>({})
  const anywayRef = useRef<HTMLButtonElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const query = draft.name.trim()

  // After this render: in a panel of its own, opening it would take the focus first.
  useEffect(() => {
    const timer = setTimeout(() => nameRef.current?.focus())
    return () => clearTimeout(timer)
  }, [focusRequest])
  useEffect(() => { if (warning) anywayRef.current?.focus() }, [warning])

  // Known guests from 2 letters on; an answer to an older query is thrown away.
  useEffect(() => {
    if (query.length < 2) return
    let isCurrent = true
    const timer = setTimeout(async () => {
      const { data } = await supabase.rpc('suggest_guests', { p_query: query })
      if (isCurrent) {
        setSuggestions((data ?? []).filter((guest) => guest.name.trim().toLocaleLowerCase() !== query.toLocaleLowerCase() || guest.email !== (draft.email.trim().toLowerCase() || null)))
        setHighlighted(-1)
      }
    }, 200)
    return () => { isCurrent = false; clearTimeout(timer) }
  }, [query, draft.email])
  const shown = query.length < 2 ? [] : suggestions

  /** Every change asks the server again, without what staff allowed before. */
  function change(next: Draft) {
    setWarning(null)
    setAllowed({})
    setError(null)
    onChange(next)
  }

  function pick(guest: KnownGuest) {
    change(withGuest(draft, guest))
    setSuggestions([])
  }

  async function save(extra: object = {}) {
    const problem = draftProblem(draft)
    if (problem) return setError(problem)
    if (isSaving) return
    const allow = { ...allowed, ...extra }
    setIsSaving(true)
    setError(null)
    const result = await sendChange<{ id: string; booking_number: string; informed?: GuestInformed }>('/api/manager/bookings', 'POST', { ...draftBody(draft), ...allow })
    setIsSaving(false)
    if (result.error !== undefined) {
      const known = WARNINGS[result.code ?? '']
      if (!known) return setError(result.error)
      setAllowed(allow)
      return setWarning({ text: result.error, code: result.code! })
    }
    const time = display.time(clock(draft.start))
    onAdded({ id: result.id, date: draft.date, informed: result.informed, message: `${draft.name.trim()} added at ${time}.` })
  }

  function onNameKey(event: KeyboardEvent<HTMLInputElement>) {
    if (shown.length === 0) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      // -1 is the typed name itself.
      setHighlighted((index) => { const next = index + step; return next < -1 ? shown.length - 1 : next >= shown.length ? -1 : next })
    } else if (event.key === 'Enter' && highlighted >= 0 && highlighted < shown.length) {
      event.preventDefault()
      pick(shown[highlighted])
    } else if (event.key === 'Escape') {
      event.stopPropagation()
      setSuggestions([])
    }
  }

  const setTime = (value: string, apply: (minutes: number) => Draft) => {
    const minutes = minutesOf(value)
    if (minutes !== null) change(apply(minutes))
  }
  const emailOk = isEmail(draft.email)
  const areaOptions = [{ value: '', label: 'No preference' }, ...areas.map((area) => ({ value: area, label: AREA_WISH_LABELS[area] })), ...(draft.area && !areas.includes(draft.area) ? [{ value: draft.area, label: AREA_WISH_LABELS[draft.area] }] : [])]

  return (
    <form
      aria-label="New reservation"
      className="flex flex-col gap-4"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (warning) return anywayRef.current?.focus()
        save()
      }}
      onKeyDown={(event) => { if (event.key === 'Escape' && !shown.length) onClose() }}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-label text-quiet">New reservation</p>
          <h2 className="mt-0.5 text-[22px] font-semibold tracking-tight text-ink">
            {display.date(draft.date, { weekday: 'short', year: false })} · <span className="tabular-nums">{display.time(clock(draft.start))}–{display.time(clock(endOf(draft)))}</span>
          </h2>
        </div>
        {!isInDialog && <IconButton label="Close new reservation" onClick={onClose}><X size={16} /></IconButton>}
      </div>

      {notice && <p role="status" className="rounded-field bg-wait-bg px-3 py-2 text-ui text-wait">{notice}</p>}

      <div className="relative">
        <Field label="Guest name">
          {(control) => (
            <Input
              {...control}
              ref={nameRef}
              autoComplete="off"
              role="combobox"
              aria-expanded={shown.length > 0}
              aria-controls="new-booking-guests"
              aria-activedescendant={highlighted >= 0 ? `new-booking-guest-${highlighted}` : undefined}
              maxLength={NEW_BOOKING_LIMITS.name}
              value={draft.name}
              onChange={(event) => change({ ...draft, name: event.target.value })}
              onKeyDown={onNameKey}
            />
          )}
        </Field>
        {shown.length > 0 && (
          <ul id="new-booking-guests" role="listbox" aria-label="Known guests" className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-card border border-line-strong bg-panel shadow-lg">
            {shown.map((guest, index) => (
              <li
                key={`${guest.email}-${guest.phone}-${guest.name}`}
                id={`new-booking-guest-${index}`}
                role="option"
                aria-selected={index === highlighted}
                // Before the field loses focus, so the list is still there.
                onMouseDown={(event) => { event.preventDefault(); pick(guest) }}
                className={cn('cursor-pointer px-3 py-2', index === highlighted ? 'bg-selected' : 'hover:bg-control')}
              >
                <span className="block truncate text-ui font-medium text-ink">{guest.name}</span>
                <span className="block truncate text-label text-muted">{[guest.email, guest.phone].filter(Boolean).join(' · ') || 'No contact details'}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex items-center justify-between gap-3">
        <label htmlFor="new-booking-guests-count" className="text-label font-medium text-muted">Guests</label>
        <div role="group" aria-label="Guests" className="inline-flex items-center rounded-control bg-control p-0.5">
          <IconButton label="Fewer guests" disabled={draft.guests <= 1} onClick={() => change({ ...draft, guests: Math.max(1, draft.guests - 1) })}><Minus size={16} /></IconButton>
          <input
            id="new-booking-guests-count"
            type="number"
            inputMode="numeric"
            min={1}
            max={NEW_BOOKING_LIMITS.guests}
            value={Number.isNaN(draft.guests) ? '' : draft.guests}
            onChange={(event) => change({ ...draft, guests: event.target.valueAsNumber })}
            className="h-8 w-12 [appearance:textfield] bg-transparent text-center text-base font-semibold text-ink tabular-nums focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <IconButton label="More guests" disabled={draft.guests >= NEW_BOOKING_LIMITS.guests} onClick={() => change({ ...draft, guests: Math.min(NEW_BOOKING_LIMITS.guests, (draft.guests || 0) + 1) })}><Plus size={16} /></IconButton>
        </div>
      </div>

      <button type="button" aria-expanded={isExpanded} onClick={() => onExpand(!isExpanded)} className="self-start text-ui font-medium text-ink underline underline-offset-2">
        {isExpanded ? 'Less' : 'More'}
      </button>

      {isExpanded && (
        <>
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-2 text-ui font-semibold text-ink">When</legend>
            <Field label="Date">
              {(control) => <Input {...control} type="date" required value={draft.date} onChange={(event) => { if (event.target.value) change({ ...draft, date: event.target.value }) }} />}
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="From">
                {(control) => <Input {...control} type="time" step={900} value={clock(draft.start)} onChange={(event) => setTime(event.target.value, (minutes) => startAt(draft, minutes))} />}
              </Field>
              <Field label="Until">
                {(control) => <Input {...control} type="time" step={900} value={clock(endOf(draft))} onChange={(event) => setTime(event.target.value, (minutes) => endAt(draft, minutes))} />}
              </Field>
            </div>
            <Field label="Length">
              {(control) => (
                <Select {...control} value={draft.minutes} onChange={(event) => change(lengthOf(draft, Number(event.target.value)))}>
                  {[...new Set([...LENGTHS, draft.minutes])].sort((a, b) => a - b).map((minutes) => <option key={minutes} value={minutes}>{lengthLabel(minutes)}</option>)}
                </Select>
              )}
            </Field>
          </fieldset>

          <fieldset className="flex flex-col gap-3">
            <legend className="mb-2 text-ui font-semibold text-ink">Where</legend>
            <Field label="Area">
              {(control) => (
                <Select {...control} value={draft.area ?? ''} onChange={(event) => change({ ...draft, area: (areaOptions.find((option) => option.value === event.target.value)?.value || null) as AreaWish | null })}>
                  {areaOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </Select>
              )}
            </Field>
            <Field label="Table" hint="Optional, only a note.">
              {(control) => <Input {...control} list="new-booking-tables" autoComplete="off" maxLength={TABLE_NOTE_MAX} value={draft.table} onChange={(event) => change({ ...draft, table: event.target.value })} />}
            </Field>
            <datalist id="new-booking-tables">{tables.map((table) => <option key={table} value={table} />)}</datalist>
          </fieldset>

          <fieldset className="flex flex-col gap-3">
            <legend className="mb-2 text-ui font-semibold text-ink">Guest</legend>
            <Field label="Phone">
              {(control) => <Input {...control} type="tel" autoComplete="off" maxLength={NEW_BOOKING_LIMITS.phone} value={draft.phone} onChange={(event) => change({ ...draft, phone: event.target.value })} />}
            </Field>
            <Field label="Email" error={draft.email.trim() && !emailOk ? 'This email address is not valid.' : undefined}>
              {(control) => <Input {...control} type="email" autoComplete="off" value={draft.email} onChange={(event) => change(withEmail(draft, event.target.value))} />}
            </Field>
            <Field label="Mail language">
              {(control) => (
                <Select {...control} value={draft.language} onChange={(event) => change({ ...draft, language: LANGUAGES.find((language) => language === event.target.value) ?? 'sl' })}>
                  {LANGUAGES.map((language) => <option key={language} value={language}>{LANGUAGE_NAMES[language]}</option>)}
                </Select>
              )}
            </Field>
          </fieldset>

          <fieldset className="flex flex-col gap-3">
            <legend className="mb-2 text-ui font-semibold text-ink">Notes</legend>
            <Field label="Notes">
              {(control) => <Textarea {...control} rows={2} maxLength={NEW_BOOKING_LIMITS.notes} value={draft.notes} onChange={(event) => change({ ...draft, notes: event.target.value })} />}
            </Field>
            <Field label="Allergies">
              {(control) => <Textarea {...control} rows={2} maxLength={NEW_BOOKING_LIMITS.allergy_note} value={draft.allergies} onChange={(event) => change({ ...draft, allergies: event.target.value })} />}
            </Field>
            <Field label="Occasion">
              {(control) => <Input {...control} maxLength={NEW_BOOKING_LIMITS.occasion} placeholder="Birthday, anniversary …" value={draft.occasion} onChange={(event) => change({ ...draft, occasion: event.target.value })} />}
            </Field>
            <div>
              <p className="mb-1.5 text-label font-medium text-muted">Came by</p>
              <Segmented label="Came by" value={draft.source} options={STAFF_SOURCES.map((source) => ({ value: source, label: SOURCE_LABELS[source] }))} onChange={(source) => change({ ...draft, source })} />
            </div>
          </fieldset>
        </>
      )}

      <div className="flex items-center justify-between gap-3">
        <span className={cn('text-ui', emailOk ? 'text-ink' : 'text-quiet')}>
          Send a confirmation{!emailOk && <span className="block text-label">Needs a valid email{isExpanded ? '' : ' (under More)'}.</span>}
        </span>
        <Toggle label="Send a confirmation" checked={emailOk && draft.confirm} disabled={!emailOk} onChange={(confirm) => change({ ...draft, confirm })} />
      </div>

      {error && <p role="alert" className="text-ui text-risk">{error}</p>}
      {warning && (
        <div role="alert" className="rounded-field bg-wait-bg px-3 py-2 text-ui text-wait">
          <p className="font-medium">{WARNINGS[warning.code].label}</p>
          <p>{warning.text}</p>
        </div>
      )}

      {warning ? (
        <Button ref={anywayRef} variant="primary" disabled={isSaving} onClick={() => save(WARNINGS[warning.code].allow)}>Add anyway</Button>
      ) : (
        <Button type="submit" variant="primary" disabled={isSaving || !draft.name.trim()}>{isSaving ? 'Adding…' : 'Add booking'}</Button>
      )}
    </form>
  )
}
