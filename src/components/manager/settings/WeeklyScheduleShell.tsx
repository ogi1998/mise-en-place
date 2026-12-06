'use client'

import { useState } from 'react'
import Segmented from '@/components/ui/Segmented'
import DayAccordion from '@/components/manager/settings/weekly-schedule/DayAccordion'
import { SettingsPanel } from '@/components/manager/settings/SettingsParts'
import { useWeeklySchedule } from '@/hooks/manager/settings/useWeeklySchedule'
import type { WeeklySchedule } from '@/services/manager/settings/weekly-schedule/types'

type Area = { id: string; name: string }

type Props = {
  areas: Area[]
  initialAreaId: string
  initialSchedules: WeeklySchedule[]
}

export default function WeeklyScheduleShell({ areas, initialAreaId, initialSchedules }: Props) {
  const [activeAreaId, setActiveAreaId] = useState(initialAreaId)

  const {
    schedules,
    openDayId,
    saving,
    saveError,
    saveSuccess,
    form,
    handleOpenDay,
    handleSave,
    reloadArea,
  } = useWeeklySchedule(initialSchedules)

  async function handleAreaChange(areaId: string) {
    setActiveAreaId(areaId)
    await reloadArea(areaId)
  }

  return (
    <SettingsPanel title="Weekly schedule" description="Opening hours for each area. Open a day to change it.">
      <Segmented
        label="Area"
        value={activeAreaId}
        options={areas.map((area) => ({ value: area.id, label: area.name }))}
        onChange={handleAreaChange}
      />

      <div className="space-y-2">
        {schedules.map(schedule => (
          <DayAccordion
            key={schedule.id}
            schedule={schedule}
            isOpen={openDayId === schedule.id}
            form={form}
            saving={saving === schedule.id}
            error={saveError[schedule.id] ?? ''}
            success={saveSuccess[schedule.id] ?? false}
            onToggle={() => handleOpenDay(schedule)}
            onSave={(data) => handleSave(schedule.id, data)}
          />
        ))}
      </div>
    </SettingsPanel>
  )
}
