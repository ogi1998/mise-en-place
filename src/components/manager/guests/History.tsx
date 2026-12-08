'use client'

import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useDisplay } from '@/components/manager/layout/Preferences'
import { STATUS } from '@/components/manager/ui/status'
import Button from '@/components/ui/Button'
import { Chip, type ChipTone } from '@/components/ui/Chip'
import { formatMoney } from '@/lib/i18n/languages'
import { openPath } from '@/lib/open-link'
import { packageMoney, packageName } from '@/services/manager/bookings/package'
import { plural } from '@/lib/plural'
import type { GuestHistory } from '@/services/manager/guests/types'
import { resultPath } from '@/services/manager/search/types'

const SHOWN = 6

/** What the guest booked, ordered and signed up for. Each row opens the record on its own page. */
export default function History({ guestId }: { guestId: string }) {
  const display = useDisplay()
  // The id changes when the guest gets an entry in the book; the history stays the same.
  const [id] = useState(guestId)
  const [history, setHistory] = useState<GuestHistory | 'failed' | null>(null)
  const [showsAll, setShowsAll] = useState(false)

  useEffect(() => {
    let isCurrent = true
    fetch(`/api/manager/guests/${id}`)
      .then((response) => (response.ok && !response.redirected ? response.json() : 'failed'))
      .catch(() => 'failed')
      .then((answer) => { if (isCurrent) setHistory(answer) })
    return () => { isCurrent = false }
  }, [id])

  if (history === null) return <p role="status" className="text-ui text-quiet">Loading visits…</p>
  if (history === 'failed') return <p role="alert" className="text-ui text-risk">Visits, vouchers and events could not be loaded. Close the guest and try again.</p>
  const { bookings, vouchers, signups } = history

  return (
    <>
      <List title="Visits" empty="No bookings yet.">
        {(showsAll ? bookings : bookings.slice(0, SHOWN)).map((booking) => (
          <Row
            key={booking.id}
            href={resultPath({ kind: 'booking', id: booking.id, status: booking.status, on_date: booking.date }, 1)}
            title={`${display.date(booking.date, { weekday: 'short' })}, ${display.time(booking.start)}`}
            detail={[plural(booking.guests, 'guest'), booking.area, packageName(booking), packageMoney(booking, (value) => display.date(value)), booking.number, booking.notes]}
            status={STATUS[booking.status]}
          />
        ))}
        {bookings.length > SHOWN && (
          <li><Button variant="ghost" className="-ml-3" onClick={() => setShowsAll(!showsAll)}>{showsAll ? 'Show fewer' : `Show all ${bookings.length}`}</Button></li>
        )}
      </List>
      <List title="Vouchers" empty="No vouchers ordered.">
        {vouchers.map((voucher) => {
          const isUnpaid = voucher.status === 'pending'
          return (
            <Row
              key={voucher.id}
              href={openPath('/vouchers', voucher.id, 1)}
              title={`${isUnpaid ? 'Order' : 'Voucher'} ${voucher.code}`}
              detail={[voucher.title, voucher.amount !== null && formatMoney(voucher.amount, 'en'), display.date(voucher.created_at), isUnpaid && 'voucher no. after payment']}
              status={isUnpaid ? { label: 'Awaiting payment', tone: 'wait' } : STATUS[voucher.status]}
            />
          )
        })}
      </List>
      <List title="Events" empty="No event signups.">
        {signups.map((signup) => (
          <Row
            key={signup.id}
            href={openPath('/events', signup.event_id, 1)}
            title={signup.event}
            detail={[signup.date && display.date(signup.date, { weekday: 'short' }), plural(signup.places, 'place'), signup.reference]}
            status={signup}
          />
        ))}
      </List>
    </>
  )
}

function List({ title, empty, children }: { title: string; empty: string; children: ReactNode }) {
  const isEmpty = Array.isArray(children) && children.flat().filter(Boolean).length === 0
  return (
    <section aria-label={title}>
      <h3 className="mb-1 text-label font-medium text-muted">{title}</h3>
      {isEmpty ? <p className="text-ui text-quiet">{empty}</p> : <ul>{children}</ul>}
    </section>
  )
}

type RowProps = { href: string; title: string; detail: (string | false | null)[]; status?: { label: string; tone: ChipTone } }

function Row({ href, title, detail, status }: RowProps) {
  return (
    <li>
      <Link href={href} className="-mx-2 flex min-h-12 items-center gap-3 rounded-field px-2 py-1.5 hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-ui font-medium text-ink tabular-nums">{title}</span>
          <span className="block truncate text-label text-muted tabular-nums">{detail.filter(Boolean).join(' · ')}</span>
        </span>
        {status && <Chip tone={status.tone}>{status.label}</Chip>}
      </Link>
    </li>
  )
}
