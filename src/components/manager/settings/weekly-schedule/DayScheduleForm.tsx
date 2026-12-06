'use client'

import { Controller } from 'react-hook-form'
import type { UseFormReturn } from 'react-hook-form'
import type { DayScheduleFormData } from '@/schemas/manager/settings/weekly-schedule'
import { SLOT_INTERVAL_OPTIONS } from '@/services/manager/settings/weekly-schedule/utils'
import Button from '@/components/ui/Button'
import { Select } from '@/components/ui/Field'
import TimePicker from '@/components/ui/TimePicker'

type Props = {
  form: UseFormReturn<DayScheduleFormData>
  scheduleId: string
  saving: boolean
  error: string
  success: boolean
  onSave: (data: DayScheduleFormData) => void
}

export default function DayScheduleForm({ form, scheduleId, saving, error, success, onSave }: Props) {
  const { register, handleSubmit, watch, control, formState: { errors } } = form
  const isOpen = watch('is_open')

  return (
    <div className="px-4 pb-4 pt-3 border-t border-line">
      <div className="space-y-4">
        <label className="flex items-center gap-3 cursor-pointer w-fit">
          <input
            type="checkbox"
            {...register('is_open')}
            className="w-4 h-4 accent-ok-edge"
          />
          <span className="text-ui text-ink">Open this day</span>
        </label>

        {isOpen && (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-label font-medium text-muted">Open time</label>
              <Controller
                control={control}
                name="open_time"
                render={({ field }) => (
                  <TimePicker value={field.value ?? ''} onChange={field.onChange} hasError={!!errors.open_time} />
                )}
              />
              {errors.open_time && <p className="mt-1.5 text-label text-risk">{errors.open_time.message}</p>}
            </div>

            <div>
              <label className="mb-1.5 block text-label font-medium text-muted">Close time</label>
              <Controller
                control={control}
                name="close_time"
                render={({ field }) => (
                  <TimePicker value={field.value ?? ''} onChange={field.onChange} hasError={!!errors.close_time} />
                )}
              />
              {errors.close_time && <p className="mt-1.5 text-label text-risk">{errors.close_time.message}</p>}
            </div>

            <div>
              <label className="mb-1.5 block text-label font-medium text-muted">Pause from <span className="font-normal text-quiet">(optional)</span></label>
              <Controller
                control={control}
                name="pause_from"
                render={({ field }) => (
                  <TimePicker value={field.value ?? ''} onChange={field.onChange} placeholder="None" />
                )}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-label font-medium text-muted">Pause to <span className="font-normal text-quiet">(optional)</span></label>
              <Controller
                control={control}
                name="pause_to"
                render={({ field }) => (
                  <TimePicker value={field.value ?? ''} onChange={field.onChange} placeholder="None" />
                )}
              />
            </div>

            <div className="col-span-2">
              <label className="mb-1.5 block text-label font-medium text-muted">Slot interval</label>
              <Select
                {...register('slot_interval', { valueAsNumber: true })}
              >
                {SLOT_INTERVAL_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </Select>
            </div>
          </div>
        )}

        <div className="flex items-center gap-3 pt-1">
          <Button variant="primary" onClick={handleSubmit(onSave)} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
          {success && <span className="text-label text-ok">Saved</span>}
          {error && <span className="text-label text-risk">{error}</span>}
        </div>
      </div>
    </div>
  )
}
