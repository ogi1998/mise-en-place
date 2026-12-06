'use client'

import { useDisplay, usePreferences } from '@/components/manager/layout/Preferences'
import Segmented from '@/components/ui/Segmented'
import { TIME_ZONE } from '@/lib/dates'
import { displayDate } from '@/lib/display'
import type { Preferences } from '@/lib/ui-preferences'
import { SettingRow } from '../SettingsParts'

const DATE_FORMATS = (['text', 'dots', 'iso'] satisfies Preferences['dateFormat'][]).map((value) => ({
  value,
  label: displayDate('2026-12-31', value),
}))

/** Saved at once, for this device only. */
export default function DisplaySection() {
  const { preferences, setPreference } = usePreferences()
  const display = useDisplay()

  return (
    <section aria-labelledby="display-title">
      <h2 id="display-title" className="text-title font-semibold text-ink">Display</h2>
      <p className="mt-1 mb-2 text-ui text-muted">Saved at once, only for this device.</p>

      <SettingRow label="Theme" hint="System follows your computer or phone.">
        <Segmented
          label="Theme"
          value={preferences.theme}
          options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' }]}
          onChange={(value) => setPreference('theme', value)}
        />
      </SettingRow>
      <SettingRow label="Start page" hint="Opens after you sign in.">
        <Segmented
          label="Start page"
          value={preferences.startPage}
          options={[
            { value: 'home', label: 'Home' },
            { value: 'timetable', label: 'Timetable' },
            { value: 'calendar', label: 'Calendar' },
            { value: 'bookings', label: 'Bookings' },
          ]}
          onChange={(value) => setPreference('startPage', value)}
        />
      </SettingRow>
      <SettingRow label="Date format">
        <Segmented label="Date format" value={preferences.dateFormat} options={DATE_FORMATS} onChange={(value) => setPreference('dateFormat', value)} />
      </SettingRow>
      <SettingRow label="Clock" hint={`Half past seven in the evening is ${display.time('19:30')}.`}>
        <Segmented
          label="Clock"
          value={preferences.clock}
          options={[{ value: '24', label: '24-hour' }, { value: '12', label: '12-hour' }]}
          onChange={(value) => setPreference('clock', value)}
        />
      </SettingRow>
      <SettingRow label="First day of the week" hint="In calendars.">
        <Segmented
          label="First day of the week"
          value={preferences.weekStart}
          options={[{ value: 'monday', label: 'Monday' }, { value: 'sunday', label: 'Sunday' }]}
          onChange={(value) => setPreference('weekStart', value)}
        />
      </SettingRow>
      <SettingRow label="Time zone" hint="All bookings and opening hours use the restaurant's time.">
        <p className="text-ui text-muted">{TIME_ZONE}</p>
      </SettingRow>
    </section>
  )
}
