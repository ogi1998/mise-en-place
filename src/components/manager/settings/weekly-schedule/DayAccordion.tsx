'use client'

import { ChevronDown } from 'lucide-react'
import type { UseFormReturn } from 'react-hook-form'
import type { WeeklySchedule } from '@/services/manager/settings/weekly-schedule/types'
import type { DayScheduleFormData } from '@/schemas/manager/settings/weekly-schedule'
import { DAY_NAMES } from '@/services/manager/settings/weekly-schedule/utils'
import { useDisplay } from '@/components/manager/layout/Preferences'
import { cn } from '@/components/ui/cn'
import DayScheduleForm from './DayScheduleForm'

type Props = {
  schedule: WeeklySchedule
  isOpen: boolean
  form: UseFormReturn<DayScheduleFormData>
  saving: boolean
  error: string
  success: boolean
  onToggle: () => void
  onSave: (data: DayScheduleFormData) => void
}

export default function DayAccordion({ schedule, isOpen, form, saving, error, success, onToggle, onSave }: Props) {
  const display = useDisplay()
  const openT = schedule.open_time && display.time(schedule.open_time)
  const closeT = schedule.close_time && display.time(schedule.close_time)

  return (
    <div className={cn('overflow-hidden rounded-control border bg-panel', isOpen ? 'border-line-strong' : 'border-line')}>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={onToggle}
        className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
      >
        <div className="flex items-center gap-4">
          <span className="w-24 shrink-0 text-title font-medium text-ink">{DAY_NAMES[schedule.day_of_week]}</span>
          {schedule.is_open ? (
            <span className="text-ui text-muted">
              {openT && closeT ? `${openT} – ${closeT}` : 'Open (times not set)'}
              {schedule.pause_from && schedule.pause_to && (
                <span className="ml-2 text-quiet">· pause {display.time(schedule.pause_from)}–{display.time(schedule.pause_to)}</span>
              )}
            </span>
          ) : (
            <span className="text-ui text-quiet">Closed</span>
          )}
        </div>
        <ChevronDown
          size={14}
          strokeWidth={2}
          className={`shrink-0 text-quiet transition-transform ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {isOpen && (
        <DayScheduleForm
          form={form}
          scheduleId={schedule.id}
          saving={saving}
          error={error}
          success={success}
          onSave={onSave}
        />
      )}
    </div>
  )
}
