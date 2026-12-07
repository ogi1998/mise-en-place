'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import EventStatusChip from '@/components/manager/events/EventStatusChip'
import { useDisplay } from '@/components/manager/layout/Preferences'
import Button from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { Field, Input, Textarea } from '@/components/ui/Field'
import IconButton from '@/components/ui/IconButton'
import { useToast } from '@/components/ui/Toast'
import Toggle from '@/components/ui/Toggle'
import { plural } from '@/lib/plural'
import { supabase } from '@/lib/supabase'
import { eventSchema, missingToPublish, type EventInput } from '@/schemas/manager/events'
import { changeKind } from '@/services/manager/events/form'
import { deleteEvent } from '@/services/manager/events/queries'
import type { EventStatus } from '@/services/manager/events/status'
import type { EventKind } from '@/services/manager/events/types'
import EventPreview from './EventPreview'
import { asNumber, Step } from './FormParts'
import PriceStep from './PriceStep'
import TextsStep from './TextsStep'
import WhenStep, { useDeadline } from './WhenStep'

/** The saved event; a new one has none. */
export type SavedEvent = {
  id: string
  updatedAt: string
  status: EventStatus
  isDraft: boolean
  /** Cancelled, or published and over. */
  isLocked: boolean
  taken: number
  waiting: number
  picture: string | null
}

type Props = { initial: EventInput; saved: SavedEvent | null; today: string; marks: Record<string, string[]> }

export default function EventForm({ initial, saved, today, marks }: Props) {
  const router = useRouter()
  const toast = useToast()
  const display = useDisplay()
  const form = useForm<EventInput>({ resolver: zodResolver(eventSchema), defaultValues: initial, mode: 'onTouched' })
  const { register, control, handleSubmit, reset, setValue, formState: { errors, isDirty } } = form
  const values = useWatch({ control }) as EventInput
  const deadline = useDeadline(values)
  const [updatedAt, setUpdatedAt] = useState(saved?.updatedAt)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [asking, setAsking] = useState<'publish' | 'leave' | 'delete' | null>(null)

  const isDraft = saved?.isDraft ?? true
  const isLocked = saved?.isLocked ?? false
  const hasSignups = !!saved && saved.taken + saved.waiting > 0
  const isPackage = values.kind === 'package'
  const missing = missingToPublish(values)
  const unsaved = isDirty && !busy

  useEffect(() => {
    if (!unsaved) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved])

  async function save(event: EventInput, publish: boolean) {
    setBusy(true)
    setError('')
    const response = await fetch(saved ? `/api/manager/events/${saved.id}` : '/api/manager/events', {
      method: saved ? 'PUT' : 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ event, publish, ...(saved && { updated_at: updatedAt }) }),
    }).catch(() => null)
    const result = await response?.json().catch(() => null)
    setAsking(null)
    setBusy(false)
    // Signed out: the request was sent on to the login page.
    if (response?.redirected) return setError('Not saved: you are signed out. Sign in again in another tab, then save here.')
    if (!response?.ok || !result?.id) return setError(result?.error ?? 'Not saved. Check your connection and try again.')

    toast({ message: publish ? 'Published' : isDraft ? 'Draft saved' : 'Changes saved' })
    reset(event)
    setUpdatedAt(result.updated_at)
    if (saved) router.refresh()
    else router.replace(`/events/${result.id}`)
  }

  async function remove() {
    if (!saved) return
    setBusy(true)
    const result = await deleteEvent(supabase, saved.id)
    setAsking(null)
    setBusy(false)
    if (result.error) return setError(result.error)
    reset(values)
    toast({ message: 'Event deleted' })
    router.push('/events')
  }

  const showErrors = () => setError('Check the fields marked in red.')

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-5">
      <header className="flex items-center gap-1">
        <IconButton label="Back to events" onClick={() => (unsaved ? setAsking('leave') : router.push('/events'))}><ArrowLeft size={18} /></IconButton>
        <h1 className="min-w-0 truncate text-[22px] font-semibold tracking-tight text-ink">{saved ? values.name.trim() || 'Untitled event' : isPackage ? 'New package' : 'New event'}</h1>
      </header>

      <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* A disabled fieldset switches off everything inside. */}
        <fieldset disabled={isLocked || busy} className="flex min-w-0 flex-col gap-6">
          <TextsStep form={form} values={values} number={1} kindLocked={hasSignups || isLocked} onKindChange={(kind: EventKind) => reset(changeKind(values, kind, today), { keepDefaultValues: true })} />
          <WhenStep form={form} values={values} number={2} today={today} marks={marks} />
          {!isPackage && (
            <Step number={3} title="Places and sign-up deadline" done={!!values.capacity && !errors.capacity && !errors.closes_hours}>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Most people" error={errors.capacity?.message} hint={saved?.taken ? `${plural(saved.taken, 'place')} already taken` : undefined}>
                  {(field) => <Input {...field} {...register('capacity', asNumber)} type="number" min={1} max={10_000} />}
                </Field>
                <Field label="Sign-ups close, hours before" error={errors.closes_hours?.message} hint={deadline ? `Until ${deadline}` : undefined}>
                  {(field) => <Input {...field} {...register('closes_hours', asNumber)} type="number" min={0} max={8760} />}
                </Field>
              </div>
              <SwitchRow label="Waiting list when it is full" checked={values.waiting_list} onChange={(on) => setValue('waiting_list', on, { shouldDirty: true })} />
              <SwitchRow label="Private group" hint="Not on the public page. You add the guests yourself." checked={!values.is_public} onChange={(on) => setValue('is_public', !on, { shouldDirty: true })} />
            </Step>
          )}
          <PriceStep form={form} values={values} number={isPackage ? 3 : 4} freeLocked={hasSignups} />
          <Step number={isPackage ? 4 : 5} title="Notes" done={!!values.notes.trim()}>
            <Field label="Only the team sees these" error={errors.notes?.message}>
              {(field) => <Textarea {...field} {...register('notes')} rows={3} maxLength={10_000} placeholder="Who hosts, what to prepare, allergies to plan for." />}
            </Field>
          </Step>
        </fieldset>

        <aside aria-label="Preview and save" className="flex flex-col gap-4 lg:sticky lg:top-0">
          <EventPreview event={values} picture={saved?.picture ?? null} />
          <div className="flex items-center justify-between gap-3">
            {saved ? <EventStatusChip status={saved.status} /> : <Chip>Not saved yet</Chip>}
            <span className="text-label text-muted">{unsaved && saved ? 'Unsaved changes' : ''}</span>
          </div>
          {isLocked && <p className="text-ui text-muted">{saved?.status === 'cancelled' ? 'This event is cancelled' : 'This event is over'}, so it can’t be changed.</p>}
          {!isLocked && missing.length > 0 && <p className="text-ui text-wait">{isDraft ? 'To publish, add' : 'It is published, so it needs'} {listOf(missing)}.</p>}
          {error && <p role="alert" className="text-ui text-risk">{error}</p>}
          <div className="flex flex-wrap gap-2">
            {!isLocked && (
              <Button variant={isDraft ? 'secondary' : 'primary'} size="lg" disabled={busy || (!!saved && !isDirty) || (!isDraft && missing.length > 0)} onClick={handleSubmit((event) => save(event, false), showErrors)}>
                {busy ? 'Saving…' : isDraft ? 'Save draft' : 'Save changes'}
              </Button>
            )}
            {!isLocked && isDraft && (
              <Button variant="primary" size="lg" disabled={busy || missing.length > 0} onClick={handleSubmit(() => { setError(''); setAsking('publish') }, showErrors)}>Publish</Button>
            )}
            {saved && !hasSignups && <Button variant="ghost" size="lg" disabled={busy} onClick={() => setAsking('delete')}>Delete</Button>}
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={asking === 'publish'}
        onClose={() => setAsking(null)}
        onConfirm={handleSubmit((event) => save(event, true), showErrors)}
        title={`Publish ${values.name.trim()}${!isPackage && values.date ? ` on ${display.date(values.date, { weekday: 'long', month: 'long' })}` : ''}?`}
        confirmLabel="Publish"
        cancelLabel="Keep editing"
        busy={busy}
      >
        {!isPackage && !values.is_public ? 'It stays off the public page; you add the guests yourself.' : 'Guests can book it at once.'}
      </ConfirmDialog>
      <ConfirmDialog open={asking === 'leave'} onClose={() => setAsking(null)} onConfirm={() => router.push('/events')} title="Leave without saving?" confirmLabel="Leave" cancelLabel="Keep editing" danger>
        Your changes will be lost.
      </ConfirmDialog>
      <ConfirmDialog open={asking === 'delete'} onClose={() => setAsking(null)} onConfirm={remove} title={`Delete ${values.name.trim() || 'this event'}?`} confirmLabel="Delete event" danger busy={busy}>
        It can’t be brought back.
      </ConfirmDialog>
    </div>
  )
}

function SwitchRow({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4">
      <div>
        <p className="text-ui font-medium text-ink">{label}</p>
        {hint && <p className="text-label text-quiet">{hint}</p>}
      </div>
      <Toggle label={label} checked={checked} onChange={onChange} />
    </div>
  )
}

/** ['a', 'b', 'c'] → 'a, b and c' */
function listOf(parts: string[]): string {
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`
}
