'use client'

import Link from 'next/link'
import { usePreferences } from '@/components/manager/layout/Preferences'
import { playSound } from '@/components/manager/requests/sound'
import Button from '@/components/ui/Button'
import Toggle from '@/components/ui/Toggle'
import { useInstantSettings } from '@/hooks/manager/settings/useInstantSettings'
import type { ModuleKey } from '@/lib/modules'
import type { RestaurantSettings } from '@/services/manager/settings/general/types'
import { SettingRow, SettingsPanel } from './SettingsParts'

const NOTICES = [
  { key: 'notify_new_booking', label: 'New booking', hint: 'A guest asks for a table on your booking page.' },
  { key: 'notify_booking_cancelled', label: 'Booking cancelled by the guest', hint: 'A guest cancels with the link in their email, or does not pay for a package in time. The places are free again.' },
  { key: 'notify_voucher_order', label: 'New voucher order', hint: 'A guest orders a gift voucher online.', module: 'vouchers' },
  { key: 'notify_voucher_paid', label: 'Voucher paid', hint: 'A voucher is marked as paid. Has the address if it goes by post.', module: 'vouchers' },
  { key: 'notify_voucher_unpaid', label: 'Voucher order not paid', hint: 'Nobody paid in time, so the order cancelled itself. You choose the number of days in the voucher settings.', module: 'vouchers' },
  { key: 'notify_events', label: 'Events', hint: 'New signups, places that became free, late payments, and guests we could not email.', module: 'events' },
] satisfies { key: keyof RestaurantSettings; label: string; hint: string; module?: ModuleKey }[]

type Props = { restaurantId: string; initial: RestaurantSettings; modules: ModuleKey[] }

export default function NotificationSettings({ restaurantId, initial, modules }: Props) {
  const { preferences, setPreference } = usePreferences()
  const { values, change } = useInstantSettings(restaurantId, initial)
  const toGeneral = <Link href="/settings/general" className="font-medium underline underline-offset-2">Settings › General</Link>

  return (
    <SettingsPanel title="Notifications" description="What tells you that something is new. Saved at once. These switches don't change the emails guests get.">
      <section aria-labelledby="device-title">
        <h2 id="device-title" className="text-title font-semibold text-ink">In the app, on this device</h2>
        <p className="mt-1 text-ui text-muted">A popup shows new booking requests on every page while the app is open.</p>
        <SettingRow label="Sound for new requests" hint="Browsers allow sound only after you have clicked somewhere in the app.">
          <div className="flex items-center gap-3">
            <Button variant="ghost" onClick={playSound}>Play it</Button>
            <Toggle label="Sound for new requests" checked={preferences.requestSound === 'on'} onChange={(on) => setPreference('requestSound', on ? 'on' : 'off')} />
          </div>
        </SettingRow>
      </section>
      <div>
        <h2 className="text-title font-semibold text-ink">Emails to the restaurant, for everyone</h2>
        {initial.email
          ? <p className="mt-1 text-ui text-muted">Sent to <strong className="font-medium text-ink">{initial.email}</strong>. Change it in {toGeneral}.</p>
          : <p role="status" className="mt-2 rounded-field bg-wait-bg px-3 py-2 text-ui text-wait">Nothing is sent yet: the restaurant has no email. Add it in {toGeneral}.</p>}
        {NOTICES.filter((notice) => !('module' in notice) || modules.includes(notice.module as ModuleKey)).map(({ key, label, hint }) => (
          <SettingRow key={key} label={label} hint={hint}>
            <Toggle label={label} checked={values[key]} onChange={(on) => change({ [key]: on })} />
          </SettingRow>
        ))}
      </div>
    </SettingsPanel>
  )
}
