'use client'

import { useState, type ReactNode } from 'react'
import { Plus, X } from 'lucide-react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import Button from '@/components/ui/Button'
import { Select } from '@/components/ui/Field'
import IconButton from '@/components/ui/IconButton'
import Toggle from '@/components/ui/Toggle'
import { LAST_BOOKING, lastBooking, MAX_SERVICES, newService, SERVICE_TIMES, serviceName, servicesError, type Service } from '@/lib/opening-hours'

function lastLabel(minutes: number): string {
  if (minutes === 0) return 'at closing'
  if (minutes < 60) return `${minutes} min before`
  return minutes % 60 === 15 ? `${Math.floor(minutes / 60)} h 15 before` : `${minutes / 60} h before`
}

type Props = {
  name: string
  /** Under the name, e.g. the date of a holiday. */
  hint?: string
  services: Service[]
  onChange: (services: Service[]) => void
  /** At the end of the row. */
  action?: ReactNode
}

/** One day: open or closed, and one or two services with their last booking. */
export default function DayRow({ name, hint, services, onChange, action }: Props) {
  // Switched off by mistake: the services come back when it is switched on again.
  const [before, setBefore] = useState<Service[]>([])
  const isOpen = services.length > 0
  const error = servicesError(services)

  function toggle(open: boolean) {
    if (!open) setBefore(services)
    onChange(!open ? [] : before.length ? before : [newService([])])
  }

  const change = (index: number, changes: Partial<Service>) => onChange(services.map((service, i) => (i === index ? { ...service, ...changes } : service)))

  function add() {
    onChange([...services, newService(services)].sort((a, b) => a.from.localeCompare(b.from)))
  }

  return (
    <li className="flex flex-wrap items-start gap-x-4 gap-y-2 border-b border-line py-3">
      <div className="flex min-h-11 w-36 items-center gap-3 md:min-h-[38px]">
        <Toggle label={`${name} open`} checked={isOpen} onChange={toggle} />
        <div className="min-w-0">
          <p className="text-ui font-medium text-ink">{name}</p>
          {hint && <p className="text-label text-quiet">{hint}</p>}
        </div>
      </div>

      <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-2">
        {!isOpen && <p className="flex min-h-11 items-center text-ui text-quiet md:min-h-[38px]">Closed</p>}
        {services.map((service, index) => {
          const which = `${name}, ${serviceName(service).toLowerCase()}`
          return (
            <div key={index} className="flex flex-wrap items-center gap-2">
              <span className="w-11 text-label text-muted">{serviceName(service)}</span>
              <TimeSelect label={`${which} opens`} value={service.from} onChange={(from) => change(index, { from })} />
              <span aria-hidden className="text-quiet">–</span>
              <TimeSelect label={`${which} closes`} value={service.to} onChange={(to) => change(index, { to })} />
              <LastSelect label={`${which}, last booking`} service={service} onChange={(last) => change(index, { last })} />
              {services.length > 1 && (
                <IconButton label={`Remove ${which}`} onClick={() => onChange(services.filter((_, i) => i !== index))}><X size={16} /></IconButton>
              )}
            </div>
          )
        })}
        {error && <p role="alert" className="text-label text-risk">{error[0].toUpperCase() + error.slice(1)}</p>}
        {isOpen && services.length < MAX_SERVICES && (
          <Button variant="ghost" onClick={add} className="self-start"><Plus size={14} aria-hidden /> Add {serviceName(newService(services)).toLowerCase()}</Button>
        )}
      </div>
      {action}
    </li>
  )
}

function TimeSelect({ label, value, onChange }: { label: string; value: string; onChange: (time: string) => void }) {
  const display = useDisplay()
  return (
    <div className="w-fit">
      <Select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
        {SERVICE_TIMES.map((time) => <option key={time} value={time}>{display.time(time)}</option>)}
      </Select>
    </div>
  )
}

function LastSelect({ label, service, onChange }: { label: string; service: Service; onChange: (last: number) => void }) {
  const display = useDisplay()
  return (
    <div className="flex items-center gap-2">
      <span aria-hidden title="Last booking" className="text-label text-muted">Last</span>
      <div className="w-fit">
        <Select aria-label={label} value={service.last} onChange={(event) => onChange(Number(event.target.value))}>
          {LAST_BOOKING.map((minutes) => <option key={minutes} value={minutes}>{display.time(lastBooking({ ...service, last: minutes }))} · {lastLabel(minutes)}</option>)}
        </Select>
      </div>
    </div>
  )
}
