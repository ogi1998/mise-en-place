'use client'

import type { UseFormReturn } from 'react-hook-form'
import type { GeneralFormData } from '@/schemas/manager/settings/general'
import { FilterChip } from '@/components/ui/Chip'
import Toggle from '@/components/ui/Toggle'
import { enabledLanguages, type Language } from '@/lib/i18n/languages'
import BusinessSection from './BusinessSection'

// Slovenian is always on.
const OPTIONAL_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'it', label: 'Italian' },
  { code: 'de', label: 'German' },
] as const

const TIMEZONES = [
  'Europe/Ljubljana',
  'Europe/Zagreb',
  'Europe/Sarajevo',
  'Europe/Belgrade',
  'Europe/Vienna',
  'Europe/Berlin',
  'Europe/Rome',
  'Europe/Paris',
  'Europe/Zurich',
  'Europe/London',
  'UTC',
]

const CURRENCIES = [
  { code: 'EUR', label: 'EUR — Euro' },
  { code: 'USD', label: 'USD — US Dollar' },
  { code: 'GBP', label: 'GBP — British Pound' },
  { code: 'CHF', label: 'CHF — Swiss Franc' },
]

type Props = {
  form: UseFormReturn<GeneralFormData>
  saving: boolean
  saveError: string
  saveSuccess: boolean
  onSave: (data: GeneralFormData) => void
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-xs font-semibold uppercase tracking-widest text-[#a09880] pt-2 pb-1 border-b border-[#e8e4dc]">
      {children}
    </h3>
  )
}

function SelectField({ label, error, children }: {
  label: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-[#7a7060] mb-1">{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  )
}

export default function GeneralForm({ form, saving, saveError, saveSuccess, onSave }: Props) {
  const { handleSubmit, watch, setValue, formState: { errors } } = form

  const vouchersEnabled = watch('vouchers_enabled')
  const timeFormat = watch('time_format')
  const weekStart = watch('week_start')
  const timezone = watch('timezone')
  const currency = watch('currency')
  const availableLanguages = watch('available_languages')
  const hideClosed = watch('hide_closed_days')

  function toggleLanguage(code: Language) {
    const on = availableLanguages.includes(code)
    setValue('available_languages', enabledLanguages(on ? availableLanguages.filter((c) => c !== code) : [...availableLanguages, code]))
  }

  return (
    <div className="space-y-6">

      <div>
        <SectionTitle>Date &amp; Time</SectionTitle>
        <div className="grid grid-cols-3 gap-4 mt-3">
          <SelectField label="Time format" error={errors.time_format?.message}>
            <select
              value={timeFormat}
              onChange={(e) => setValue('time_format', e.target.value as '24h' | '12h')}
              className="w-full px-3 py-2 text-sm border border-[#d8d3ca] rounded-md bg-white text-[#1a1a18] focus:outline-none focus:border-[#1a1a18]"
            >
              <option value="24h">24-hour (14:30)</option>
              <option value="12h">12-hour (2:30 PM)</option>
            </select>
          </SelectField>
          <SelectField label="Week starts on" error={errors.week_start?.message}>
            <select
              value={weekStart}
              onChange={(e) => setValue('week_start', e.target.value as 'monday' | 'sunday')}
              className="w-full px-3 py-2 text-sm border border-[#d8d3ca] rounded-md bg-white text-[#1a1a18] focus:outline-none focus:border-[#1a1a18]"
            >
              <option value="monday">Monday</option>
              <option value="sunday">Sunday</option>
            </select>
          </SelectField>
          <SelectField label="Timezone" error={errors.timezone?.message}>
            <select
              value={timezone}
              onChange={(e) => setValue('timezone', e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#d8d3ca] rounded-md bg-white text-[#1a1a18] focus:outline-none focus:border-[#1a1a18]"
            >
              {TIMEZONES.map(tz => (
                <option key={tz} value={tz}>{tz}</option>
              ))}
            </select>
          </SelectField>
        </div>
      </div>

      <div>
        <SectionTitle>Localisation</SectionTitle>
        <div className="mt-3 w-48">
          <SelectField label="Currency" error={errors.currency?.message}>
            <select
              value={currency}
              onChange={(e) => setValue('currency', e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#d8d3ca] rounded-md bg-white text-[#1a1a18] focus:outline-none focus:border-[#1a1a18]"
            >
              {CURRENCIES.map(c => (
                <option key={c.code} value={c.code}>{c.label}</option>
              ))}
            </select>
          </SelectField>
        </div>
      </div>

      <div>
        <SectionTitle>Widget</SectionTitle>
        <div className="space-y-5 mt-3">
          <div className="flex items-center gap-4">
            <Toggle
              checked={hideClosed}
              onChange={(v) => setValue('hide_closed_days', v)}
            />
            <div>
              <p className="text-sm text-[#3a3528]">Hide closed days in widget</p>
              <p className="text-xs text-[#a09880]">Guests won&apos;t see days the restaurant is closed</p>
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-[#7a7060] mb-2">Languages of guest pages and emails</p>
            <div className="flex flex-wrap gap-2">
              <FilterChip pressed disabled>Slovenian (always on)</FilterChip>
              {OPTIONAL_LANGUAGES.map(({ code, label }) => (
                <FilterChip key={code} pressed={availableLanguages.includes(code)} onClick={() => toggleLanguage(code)}>{label}</FilterChip>
              ))}
            </div>
            <p className="mt-2 text-xs text-[#a09880]">Guests switch with a flag. Everything starts in Slovenian unless the link or their last choice says otherwise.</p>
          </div>
        </div>
      </div>

      <div>
        <SectionTitle>Gift Vouchers</SectionTitle>
        <div className="flex items-center gap-4 mt-3">
          <Toggle
            checked={vouchersEnabled}
            onChange={(v) => setValue('vouchers_enabled', v)}
          />
          <div>
            <p className="text-sm text-[#3a3528]">Enable online voucher ordering</p>
            <p className="text-xs text-[#a09880]">Customers can order gift vouchers at your public voucher page</p>
          </div>
        </div>
      </div>

      <BusinessSection form={form} />

      <div className="flex items-center gap-3 pt-2 border-t border-[#e8e4dc]">
        <button
          onClick={handleSubmit(onSave)}
          disabled={saving}
          className="px-5 py-2 text-sm bg-[#1a1a18] text-[#f5f0e8] rounded-md hover:bg-[#2a2a26] disabled:opacity-50 transition-colors"
        >
          {saving ? 'Saving…' : 'Save settings'}
        </button>
        {saveSuccess && <span className="text-xs text-green-600">Saved</span>}
        {saveError && <span className="text-xs text-red-500">{saveError}</span>}
      </div>
    </div>
  )
}
