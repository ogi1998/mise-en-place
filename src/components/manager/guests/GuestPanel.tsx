'use client'

import { useState, useTransition, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { useDisplay } from '@/components/manager/layout/Preferences'
import { sendChange } from '@/components/manager/send'
import Button from '@/components/ui/Button'
import { FilterChip } from '@/components/ui/Chip'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import SidePanel from '@/components/ui/SidePanel'
import { formatMoney } from '@/lib/i18n/languages'
import { STAFF_TAGS, type Guest, type StaffTag } from '@/services/manager/guests/types'
import { TAGS, TagChips } from './tags'

type Props = { guest: Guest | null; showLoyalty: boolean; onClose: () => void }

const SOURCES: Record<Guest['sources'][number], string> = { booking: 'bookings', voucher: 'voucher orders', signup: 'event signups' }

/** A short look at one guest. The full profile with editing is #61. */
export default function GuestPanel({ guest, showLoyalty, onClose }: Props) {
  return (
    <SidePanel open={!!guest} onClose={onClose} title={guest?.name ?? ''}>
      {guest && <Details guest={guest} showLoyalty={showLoyalty} onClose={onClose} />}
    </SidePanel>
  )
}

function Details({ guest, showLoyalty, onClose }: Omit<Props, 'guest'> & { guest: Guest }) {
  const router = useRouter()
  const display = useDisplay()
  const [sending, setSending] = useState(false)
  const [refreshing, startRefresh] = useTransition()
  const [asksDelete, setAsksDelete] = useState(false)
  const [error, setError] = useState('')
  const busy = sending || refreshing
  const staysListed = guest.sources.length > 0
  const sources = guest.sources.map((source) => SOURCES[source]).join(' and ')

  async function change(method: 'PATCH' | 'DELETE', body?: object): Promise<boolean> {
    setSending(true)
    setError('')
    const result = await sendChange(`/api/manager/guests/${guest.id}`, method, body)
    setSending(false)
    if (result.error !== undefined) {
      setError(result.error)
      return false
    }
    startRefresh(() => router.refresh())
    return true
  }

  const toggle = (tag: StaffTag) =>
    change('PATCH', { tags: guest.staffTags.includes(tag) ? guest.staffTags.filter((other) => other !== tag) : [...guest.staffTags, tag] })

  async function remove() {
    const isDeleted = await change('DELETE')
    setAsksDelete(false)
    if (isDeleted) onClose()
  }

  return (
    <div className="flex flex-col gap-6">
      {guest.tags.length > 0 && <div className="flex flex-wrap gap-1.5"><TagChips tags={guest.tags} /></div>}

      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-ui">
        <Detail label="Email">{guest.email && <a href={`mailto:${guest.email}`} className="underline underline-offset-2">{guest.email}</a>}</Detail>
        <Detail label="Phone">{guest.phone && <a href={`tel:${guest.phone.replace(/[^\d+]/g, '')}`} className="underline underline-offset-2">{guest.phone}</a>}</Detail>
        <Detail label="Country">{guest.country}</Detail>
        <Detail label="Visits">{String(guest.visits)}</Detail>
        <Detail label="Last visit">{guest.lastVisit && display.date(guest.lastVisit, { weekday: 'short' })}</Detail>
        <Detail label="Next visit">{guest.nextVisit && `${display.date(guest.nextVisit, { weekday: 'short' })}, ${display.time(guest.nextVisit)}`}</Detail>
        <Detail label="No-shows">{String(guest.noShows)}</Detail>
        <Detail label="Allergies">{guest.allergies}</Detail>
        {showLoyalty && <Detail label="Loyalty tier">{guest.loyaltyTier}</Detail>}
        {showLoyalty && <Detail label="Spend">{guest.spend > 0 && formatMoney(guest.spend, 'en')}</Detail>}
      </dl>

      <section aria-label="Tags">
        <h3 className="mb-2 text-label font-medium text-muted">Tags you set</h3>
        <div className="flex flex-wrap gap-1.5">
          {STAFF_TAGS.map((tag) => {
            const isAutomatic = tag === 'allergy' && !!guest.allergies
            const isOn = isAutomatic || guest.staffTags.includes(tag)
            return <FilterChip key={tag} pressed={isOn} disabled={busy || isAutomatic} onClick={() => toggle(tag)} className="border-line-strong!">{TAGS[tag].label}</FilterChip>
          })}
        </div>
        {guest.allergies && <p className="mt-2 text-label text-quiet">Allergy is on because allergies are noted.</p>}
      </section>

      <section aria-label="Notes">
        <h3 className="mb-2 text-label font-medium text-muted">Notes for the team</h3>
        <p className="text-ui break-words whitespace-pre-wrap text-ink">{guest.notes || '–'}</p>
      </section>

      {error && <p role="alert" className="text-ui text-risk">{error}</p>}

      {guest.inBook
        ? <Button variant="danger" className="self-start" disabled={busy} onClick={() => setAsksDelete(true)}>Delete guest</Button>
        : <p className="text-label text-quiet">Known from {sources}, not in the guest book yet. Setting a tag adds them.</p>}

      <ConfirmDialog open={asksDelete} onClose={() => setAsksDelete(false)} onConfirm={remove} title={`Delete ${guest.name} from the guest book?`} confirmLabel="Delete guest" danger busy={busy}>
        Notes, tags and everything else you wrote about them are deleted. It can’t be undone.
        {staysListed && ` Their ${sources} stay, so they remain in the list.`}
      </ConfirmDialog>
    </div>
  )
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted">{label}</dt>
      <dd className="break-words text-ink tabular-nums">{children || '–'}</dd>
    </>
  )
}
