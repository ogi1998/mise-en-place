'use client'

import { useEffect, useRef, useState, useTransition, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { Mail, Phone, Plus } from 'lucide-react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import { sendChange } from '@/components/manager/send'
import { useNewReservation } from '@/components/manager/ui/NewReservation'
import Button from '@/components/ui/Button'
import { Chip, FilterChip } from '@/components/ui/Chip'
import SidePanel from '@/components/ui/SidePanel'
import { useToast } from '@/components/ui/Toast'
import { today } from '@/lib/dates'
import { formatMoney } from '@/lib/i18n/languages'
import { plural } from '@/lib/plural'
import { birthdayNote } from '@/services/manager/guests/list'
import { STAFF_TAGS, type Guest, type GuestFields, type StaffTag } from '@/services/manager/guests/types'
import EditRow, { type SaveField } from './EditRow'
import GuestData from './GuestData'
import History from './History'
import { TAGS, TagChips } from './tags'

type Props = { guest: Guest | null; showLoyalty: boolean; onClose: () => void }

const SOURCES: Record<Guest['sources'][number], string> = { booking: 'bookings', voucher: 'voucher orders', signup: 'event signups' }
const LANGUAGES = [
  { value: '', label: 'Not set' }, { value: 'sl', label: 'Slovenian' }, { value: 'en', label: 'English' }, { value: 'it', label: 'Italian' }, { value: 'de', label: 'German' },
]

/** The guest's profile. There is no edit form: every field saves when staff leave it. */
export default function GuestPanel({ guest, showLoyalty, onClose }: Props) {
  return (
    <SidePanel open={!!guest} onClose={onClose} title={guest?.name ?? ''}>
      {guest && <Profile guest={guest} showLoyalty={showLoyalty} onClose={onClose} />}
    </SidePanel>
  )
}

function Profile({ guest, showLoyalty, onClose }: Omit<Props, 'guest'> & { guest: Guest }) {
  const router = useRouter()
  const toast = useToast()
  const display = useDisplay()
  const startReservation = useNewReservation()
  // What was saved since the panel opened, until the refreshed list brings it.
  const [saved, setSaved] = useState<Partial<GuestFields>>({})
  const [open, setOpen] = useState(0)
  // Counts the saved changes, so each one shows "Saved" again; 0 = nothing to show.
  const [savedCount, setSavedCount] = useState(0)
  const [refreshing, startRefresh] = useTransition()
  const [error, setError] = useState('')
  const isShown = useRef(true)
  // One change after the other: the first one may create the entry in the book that the next one changes.
  const queue = useRef<Promise<unknown>>(Promise.resolve())

  useEffect(() => {
    isShown.current = true
    return () => { isShown.current = false }
  }, [])

  useEffect(() => {
    if (!savedCount) return
    const timer = setTimeout(() => setSavedCount(0), 2000)
    return () => clearTimeout(timer)
  }, [savedCount])

  const fields: GuestFields = { ...guest, ...saved }
  const busy = open > 0 || refreshing
  const sources = new Intl.ListFormat('en-GB').format(guest.sources.map((source) => SOURCES[source]))
  const birthday = birthdayNote(fields.birthday, today())

  function change(method: 'PATCH' | 'DELETE' | 'POST', body?: object, action = ''): Promise<string | null> {
    const run = queue.current.then(async () => {
      setOpen((count) => count + 1)
      const result = await sendChange(`/api/manager/guests/${guest.id}${action}`, method, body)
      setOpen((count) => count - 1)
      if (result.error === undefined) {
        setSavedCount((count) => count + 1)
        startRefresh(() => router.refresh())
      }
      return result.error ?? null
    })
    queue.current = run
    return run
  }

  const saveField: SaveField = async (field, value) => {
    const problem = await change('PATCH', { [field]: value ?? '' })
    if (problem && !isShown.current) toast({ message: problem })
    if (problem) return problem
    setSaved((current) => ({ ...current, [field]: value }))
    return null
  }

  async function toggle(tag: StaffTag) {
    setError(await change('PATCH', { tags: guest.staffTags.includes(tag) ? guest.staffTags.filter((other) => other !== tag) : [...guest.staffTags, tag] }) ?? '')
  }

  async function remove(message: string, request: Promise<string | null>) {
    const problem = await request
    if (problem) return problem
    toast({ message })
    onClose()
    return null
  }

  const row = { onSave: saveField, onLost: (message: string) => toast({ message }) }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <p className="text-ui text-muted tabular-nums">
          {[
            plural(guest.visits, 'visit'),
            guest.lastVisit && `last ${display.date(guest.lastVisit)}`,
            guest.nextVisit && `next ${display.date(guest.nextVisit)}, ${display.time(guest.nextVisit)}`,
            guest.noShows > 0 && plural(guest.noShows, 'no‑show'),
            showLoyalty && guest.loyaltyTier,
            showLoyalty && guest.spend > 0 && formatMoney(guest.spend, 'en'),
          ].filter(Boolean).join(' · ')}
        </p>
        {guest.tags.length > 0 && <div className="flex flex-wrap gap-1.5"><TagChips tags={guest.tags} /></div>}
        {!guest.inBook && <p className="text-label text-quiet">Known from {sources}, not in the guest book yet. The first change adds them.</p>}
        <Button className="self-start" onClick={() => startReservation({ name: fields.name, email: fields.email, phone: fields.phone, language: fields.language })}>
          <Plus size={16} aria-hidden /> New reservation
        </Button>
      </div>

      <Section title="Contact">
        <EditRow field="name" label="Name" value={fields.name} {...row} />
        <EditRow field="email" label="Email" type="email" value={fields.email} placeholder="Add an email" action={fields.email && <ContactLink href={`mailto:${fields.email}`} label="Write an email"><Mail size={16} /></ContactLink>} {...row} />
        <EditRow field="phone" label="Phone" type="tel" value={fields.phone} placeholder="Add a phone number" action={fields.phone && <ContactLink href={`tel:${fields.phone.replace(/[^\d+]/g, '')}`} label="Call"><Phone size={16} /></ContactLink>} {...row} />
        <EditRow field="language" label="Language" value={fields.language} options={LANGUAGES} {...row} />
        <EditRow field="country" label="Country" value={fields.country} placeholder="Add a country" {...row} />
      </Section>

      <Section title="Tags">
        <div className="flex flex-wrap gap-1.5">
          {STAFF_TAGS.map((tag) => {
            const isAutomatic = tag === 'allergy' && guest.hasAllergies
            return <FilterChip key={tag} pressed={isAutomatic || guest.staffTags.includes(tag)} disabled={busy || isAutomatic} onClick={() => toggle(tag)} className="border-line-strong!">{TAGS[tag].label}</FilterChip>
          })}
        </div>
        {error && <p role="alert" className="mt-2 text-label text-risk">{error}</p>}
      </Section>

      <Section title="Likes">
        <EditRow field="favourite_dish" label="Favourite dish" value={fields.favourite_dish} placeholder="Add a dish" {...row} />
        <EditRow field="favourite_wine" label="Favourite wine" value={fields.favourite_wine} placeholder="Add a wine" {...row} />
        <EditRow field="seating" label="Seating" value={fields.seating} placeholder="e.g. quiet corner" {...row} />
      </Section>

      <Section title="Allergies and diet">
        <EditRow field="allergies" label="Allergies" value={fields.allergies} placeholder="None noted" {...row} />
        <EditRow field="diet" label="Diet" value={fields.diet} placeholder="e.g. vegetarian" {...row} />
        {guest.ticked.length > 0 && <p className="mt-1 text-label text-muted">The guest ticked when booking: {guest.ticked.join(', ')}</p>}
      </Section>

      <Section title="Birthday" note={birthday && <Chip tone="info">{birthday}</Chip>}>
        <EditRow field="birthday" label="Date of birth" type="date" value={fields.birthday} {...row} />
      </Section>

      <Section title="Notes for the team">
        <EditRow field="notes" label="Notes for the team" multiline value={fields.notes} placeholder="Anything the team should know" {...row} />
        <p className="mt-1 text-label text-quiet">The guest can ask to see this.</p>
      </Section>

      <History guestId={guest.id} />

      <GuestData
        guest={{ ...guest, ...saved }}
        busy={busy}
        saved={() => queue.current}
        onErase={(typed) => remove('The guest is erased.', change('POST', { confirm: typed }, '/erase'))}
        onDelete={() => remove('The guest is deleted.', change('DELETE'))}
      />

      <p role="status" className="pointer-events-none sticky bottom-0 -mt-4 self-center empty:hidden">
        {(open > 0 || savedCount > 0) && <span className="inline-flex h-7 items-center rounded-full bg-ok-bg px-3 text-label font-medium text-ok shadow-raised">{open > 0 ? 'Saving…' : 'Saved'}</span>}
      </p>
    </div>
  )
}

function Section({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <div className="mb-1 flex min-h-6 items-center gap-2">
        <h3 className="text-label font-medium text-muted">{title}</h3>
        {note}
      </div>
      {children}
    </section>
  )
}

function ContactLink({ href, label, children }: { href: string; label: string; children: ReactNode }) {
  return (
    <a href={href} aria-label={label} title={label} className="inline-flex size-9 shrink-0 items-center justify-center rounded-field text-muted hover:bg-hover hover:text-ink focus-visible:outline-2 focus-visible:outline-accent">
      {children}
    </a>
  )
}
