'use client'

import { useState } from 'react'
import Button from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { cn } from '@/components/ui/cn'
import { Field, Input } from '@/components/ui/Field'
import { useToast } from '@/components/ui/Toast'
import Toggle from '@/components/ui/Toggle'
import {
  clashingCodes, codesLabel, MAX_FIRST_NUMBER, MAX_TABLE_NUMBER, openAreas, ROOM_NAME_MAX, roomProblem, TERRACE_PREFIX, type AreaSettings as Settings, type Room,
} from '@/lib/areas'
import { plural } from '@/lib/plural'
import { supabase } from '@/lib/supabase'
import { saveAreas } from '@/services/areas'
import MonthDaySelect from './opening-hours/MonthDaySelect'
import { SettingRow, SettingsPanel } from './SettingsParts'

const CHOICES = [
  { value: false, label: 'Party size and time', hint: 'The usual way. You decide where guests sit.' },
  { value: true, label: 'Party size, time and Inside or Terrace', hint: 'For summer, while the terrace is open. Guests never pick a room or a table.' },
]

type Props = { rooms: Room[]; settings: Settings }

export default function AreaSettings({ rooms: initialRooms, settings: initialSettings }: Props) {
  const toast = useToast()
  const [saved, setSaved] = useState({ rooms: initialRooms, settings: initialSettings })
  const [rooms, setRooms] = useState(initialRooms)
  const [settings, setSettings] = useState(initialSettings)
  const [isBusy, setIsBusy] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)

  const open = openAreas(rooms)
  const hasChanges = JSON.stringify({ rooms, settings }) !== JSON.stringify(saved)
  const isSameDay = settings.terrace_from === settings.terrace_to
  const change = (changes: Partial<Settings>) => setSettings((current) => ({ ...current, ...changes }))
  const changeRoom = (id: string, changes: Partial<Room>) => setRooms((current) => current.map((room) => (room.id === id ? { ...room, ...changes } : room)))
  const problem = rooms.map(roomProblem).find(Boolean) ?? clashingCodes(rooms)
  const openRooms = rooms.filter((room) => room.is_active)

  function cancel() {
    setRooms(saved.rooms)
    setSettings(saved.settings)
    setEditing(null)
  }

  async function save() {
    setIsBusy(true)
    const error = await saveAreas(supabase, rooms, settings)
    setIsBusy(false)
    if (!error) {
      setSaved({ rooms, settings })
      setEditing(null)
    }
    toast({
      message: error ?? (settings.guests_choose_area && open.length === 2
        ? 'Saved. Guests choose Inside or Terrace on days in the terrace season.'
        : 'Saved. Guests choose party size and time only.'),
    })
  }

  return (
    <SettingsPanel title="Service areas" description="The rooms that are open now, their table codes, and what guests choose when they book online. How many guests fit is set in Guest limit.">
      <fieldset disabled={isBusy} className="min-w-0 space-y-8">
        <section aria-label="Rooms">
          <p className="mb-3 text-ui text-muted tabular-nums">
            {openRooms.length === 0 ? 'Every room is closed' : `${plural(openRooms.length, 'room')} open · ${plural(openRooms.reduce((sum, room) => sum + room.table_count, 0), 'table')}`}
          </p>
          <ul className="overflow-hidden rounded-card border border-line">
            {rooms.map((room) => {
              const codes = codesLabel(room)
              const isEditing = editing === room.id
              return (
                <li key={room.id} className="border-b border-line px-4 py-3 last:border-b-0">
                  <div className="flex flex-wrap items-center gap-3.5">
                    <Toggle label={`${room.name.trim() || 'Room'} open`} checked={room.is_active} onChange={(is_active) => changeRoom(room.id, { is_active })} />
                    <span aria-hidden className={cn('inline-flex size-[30px] shrink-0 items-center justify-center rounded-field bg-control text-ui font-semibold', room.is_active ? 'text-ink' : 'text-quiet')}>{room.code_prefix}</span>
                    <span className="min-w-0 flex-1 basis-48">
                      <span className="block truncate text-ui font-medium text-ink">{room.name.trim() || 'No name'}</span>
                      <span className="mt-0.5 block text-label text-muted tabular-nums">
                        {room.is_indoor ? 'Inside' : 'Outside'} · {codes ? `${codes} · ${plural(room.table_count, 'table')}` : 'No tables'}
                      </span>
                    </span>
                    <Chip tone={room.is_active ? 'ok' : 'neutral'}>{room.is_active ? 'Open' : 'Closed'}</Chip>
                    <Button variant="ghost" aria-expanded={isEditing} onClick={() => setEditing(isEditing ? null : room.id)}>{isEditing ? 'Done' : 'Edit'}</Button>
                  </div>
                  {isEditing && (
                    <div className="mt-3 grid gap-3 sm:grid-cols-[2fr_1fr_1fr_1fr]">
                      <Field label="Name">
                        {(control) => <Input {...control} maxLength={ROOM_NAME_MAX} value={room.name} onChange={(event) => changeRoom(room.id, { name: event.target.value })} />}
                      </Field>
                      <Field label="Code letters" hint={room.is_indoor ? undefined : 'Always T on the terrace.'}>
                        {(control) => (
                          <Input
                            {...control}
                            maxLength={3}
                            disabled={!room.is_indoor}
                            value={room.is_indoor ? room.code_prefix : TERRACE_PREFIX}
                            onChange={(event) => changeRoom(room.id, { code_prefix: event.target.value.toLocaleUpperCase('sl').replace(/[^A-ZČŠŽ]/g, '') })}
                          />
                        )}
                      </Field>
                      <Field label="First number">
                        {(control) => <Input {...control} type="number" inputMode="numeric" min={1} max={MAX_FIRST_NUMBER} value={Number.isNaN(room.first_number) ? '' : room.first_number} onChange={(event) => changeRoom(room.id, { first_number: event.target.valueAsNumber })} />}
                      </Field>
                      <Field label="Tables">
                        {(control) => <Input {...control} type="number" inputMode="numeric" min={0} max={MAX_TABLE_NUMBER} value={Number.isNaN(room.table_count) ? '' : room.table_count} onChange={(event) => changeRoom(room.id, { table_count: event.target.valueAsNumber })} />}
                      </Field>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
          <p className="mt-2 text-label text-quiet">The letters start every table code in that room: R1, D2, B3, T4. Codes are only suggestions for a booking’s table; guests never see rooms or codes.</p>
          {problem && <p role="alert" className="mt-3 text-ui text-risk">{problem}</p>}
          {open.length === 0 && (
            <p role="status" className="mt-3 text-ui text-wait">Every room is closed, but guests can still book online. To stop that, add a closed date in Opening hours.</p>
          )}
        </section>

        <section aria-labelledby="guest-choice">
          <h2 id="guest-choice" className="text-title font-semibold text-ink">What guests choose when they book</h2>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {CHOICES.map(({ value, label, hint }) => {
              const isPicked = settings.guests_choose_area === value
              return (
                <label key={label} className={cn('flex cursor-pointer items-start gap-3 rounded-control p-4 focus-within:outline-2 focus-within:outline-accent', isPicked ? 'bg-selected' : 'bg-surface hover:bg-hover')}>
                  <input type="radio" name="guest-choice" checked={isPicked} onChange={() => change({ guests_choose_area: value })} className="mt-0.5 size-4 shrink-0 accent-ink outline-none" />
                  <span>
                    <span className="block text-ui font-medium text-ink">{label}</span>
                    <span className="mt-0.5 block text-label text-muted">{hint}</span>
                  </span>
                </label>
              )
            })}
          </div>
          {settings.guests_choose_area && !open.includes('terrace') && (
            <p role="status" className="mt-3 text-ui text-wait">The Terrace is closed, so guests won’t see the Inside or Terrace choice until it opens.</p>
          )}
          {settings.guests_choose_area && open.length === 1 && open[0] === 'terrace' && (
            <p role="status" className="mt-3 text-ui text-wait">Every dining hall is closed, so guests won’t see the Inside or Terrace choice until one opens.</p>
          )}

          <SettingRow label="Terrace season" hint="Guests see the choice only on days in the season, every year.">
            <div className="flex flex-wrap items-center gap-2 text-ui text-muted">
              from <MonthDaySelect label="Terrace season starts" value={settings.terrace_from} onChange={(terrace_from) => change({ terrace_from })} />
              to <MonthDaySelect label="Terrace season ends" value={settings.terrace_to} onChange={(terrace_to) => change({ terrace_to })} />
            </div>
          </SettingRow>
          {isSameDay && <p role="alert" className="mt-2 text-ui text-risk">The season must start and end on different days.</p>}
        </section>

        <div className="flex items-center justify-end gap-2">
          {hasChanges && <p className="mr-1 text-label text-muted">Not saved yet</p>}
          <Button onClick={cancel} disabled={!hasChanges}>Cancel</Button>
          <Button variant="primary" onClick={save} disabled={!hasChanges || isSameDay || !!problem}>{isBusy ? 'Saving …' : 'Save areas'}</Button>
        </div>
      </fieldset>
    </SettingsPanel>
  )
}
