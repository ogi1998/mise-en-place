'use client'

import { useState } from 'react'
import Button from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { cn } from '@/components/ui/cn'
import { useToast } from '@/components/ui/Toast'
import Toggle from '@/components/ui/Toggle'
import { openAreas, type AreaSettings as Settings, type Room } from '@/lib/areas'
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

  const open = openAreas(rooms)
  const hasChanges = JSON.stringify({ rooms, settings }) !== JSON.stringify(saved)
  const isSameDay = settings.terrace_from === settings.terrace_to
  const change = (changes: Partial<Settings>) => setSettings((current) => ({ ...current, ...changes }))

  function cancel() {
    setRooms(saved.rooms)
    setSettings(saved.settings)
  }

  async function save() {
    setIsBusy(true)
    const error = await saveAreas(supabase, rooms.filter((room) => room.is_active).map((room) => room.id), settings)
    setIsBusy(false)
    if (!error) setSaved({ rooms, settings })
    toast({
      message: error ?? (settings.guests_choose_area && open.length === 2
        ? 'Saved. Guests choose Inside or Terrace on days in the terrace season.'
        : 'Saved. Guests choose party size and time only.'),
    })
  }

  return (
    <SettingsPanel title="Service areas" description="The rooms that are open now, and what guests choose when they book online. How many guests fit is set in Guest limit.">
      <fieldset disabled={isBusy} className="min-w-0 space-y-8">
        <section aria-label="Rooms">
          {rooms.map((room) => (
            <SettingRow key={room.id} label={room.name} hint={room.is_indoor ? 'Inside' : 'Outside'}>
              <div className="flex items-center gap-3">
                <Chip tone={room.is_active ? 'ok' : 'neutral'}>{room.is_active ? 'Open' : 'Closed'}</Chip>
                <Toggle label={`${room.name} open`} checked={room.is_active} onChange={(is_active) => setRooms(rooms.map((other) => (other.id === room.id ? { ...other, is_active } : other)))} />
              </div>
            </SettingRow>
          ))}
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
          <Button variant="primary" onClick={save} disabled={!hasChanges || isSameDay}>{isBusy ? 'Saving …' : 'Save areas'}</Button>
        </div>
      </fieldset>
    </SettingsPanel>
  )
}
