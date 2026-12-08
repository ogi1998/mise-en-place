'use client'

import { useState } from 'react'
import { X } from 'lucide-react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import LimitStepper from '@/components/manager/ui/LimitStepper'
import MonthCalendar from '@/components/manager/ui/MonthCalendar'
import Button from '@/components/ui/Button'
import IconButton from '@/components/ui/IconButton'
import { useSaveLimits } from '@/hooks/manager/settings/useSaveLimits'
import { limitOf, type GuestLimits } from '@/services/bookings/guest-limit'
import { SettingRow, SettingsPanel } from './SettingsParts'

type Props = { restaurantId: string; today: string; initial: GuestLimits }

export default function GuestLimitSettings({ restaurantId, today, initial }: Props) {
  const display = useDisplay()
  const { saveDay, saveStandard } = useSaveLimits(restaurantId)
  const [{ standard, days }, setLimits] = useState(initial)
  const [picked, setPicked] = useState<string | null>(null)

  const dayLimit = (date: string) => ({ standard, own: days[date] ?? null })

  function changeStandard(value: number) {
    saveStandard(standard, value, (shown) => setLimits((current) => ({ ...current, standard: shown })))
  }

  function changeDay(date: string, value: number | null) {
    saveDay(date, days[date] ?? null, value, (shown) => setLimits((current) => ({ ...current, days: { ...current.days, [date]: shown } })))
  }

  return (
    <SettingsPanel
      title="Guest limit"
      description="The most guests the restaurant takes in one day. Online booking stops when a day is full; staff can still add a booking after a warning. Changes are saved at once and never cancel a booking."
    >
      <SettingRow label="Standard limit" hint="Every day, unless a day has its own number below.">
        <div className="flex items-center gap-2.5">
          <LimitStepper label="Standard guest limit" value={standard} min={1} step={10} onChange={changeStandard} />
          <span className="text-ui text-muted">guests a day</span>
        </div>
      </SettingRow>

      <section aria-labelledby="own-limits">
        <h2 id="own-limits" className="text-title font-semibold text-ink">Days with their own limit</h2>
        <p className="mt-0.5 mb-4 text-label text-quiet">Click a day to change it. Highlighted days keep their own number until you set them back to the standard.</p>
        <MonthCalendar
          label="Guest limit per day"
          today={today}
          selected={[picked]}
          dayValue={(date) => {
            const limit = dayLimit(date)
            const own = limit.own !== null
            return { text: String(limitOf(limit)), highlighted: own, description: `${limitOf(limit)} guests, ${own ? 'its own limit' : 'the standard'}` }
          }}
          onPick={(date) => setPicked(date === picked ? null : date)}
        />
        {picked && <DayEditor key={picked} title={display.date(picked, { weekday: 'long', month: 'long' })} {...dayLimit(picked)} onChange={(value) => changeDay(picked, value)} onClose={() => setPicked(null)} />}
      </section>
    </SettingsPanel>
  )
}

type DayEditorProps = { title: string; standard: number; own: number | null; onChange: (value: number | null) => void; onClose: () => void }

function DayEditor({ title, standard, own, onChange, onClose }: DayEditorProps) {
  const note = own === null ? 'Uses the standard limit.'
    : own === 0 ? `Closed for online booking. Staff can still add bookings. The standard is ${standard}.`
    : `Its own limit. The standard is ${standard}.`

  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-y border-line py-3">
      <div aria-live="polite" className="min-w-0 flex-[1_1_200px]">
        <p className="text-title font-medium text-ink">{title}</p>
        <p className="mt-0.5 text-label text-quiet">{note}</p>
      </div>
      <LimitStepper label={`Guest limit on ${title}`} value={limitOf({ standard, own })} min={0} step={5} onChange={onChange} />
      {own !== null && <Button variant="ghost" onClick={() => onChange(null)}>Use standard</Button>}
      <IconButton label="Close" onClick={onClose}><X size={16} /></IconButton>
    </div>
  )
}
