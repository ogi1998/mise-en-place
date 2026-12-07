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
import { shrinkPicture } from '@/lib/pictures'
import { plural } from '@/lib/plural'
import { eventSchema, missingToPublish, type EventInput } from '@/schemas/manager/events'
import { changeKind } from '@/services/manager/events/form'
import type { EventStatus } from '@/services/manager/events/status'
import type { EventKind } from '@/services/manager/events/types'
import EventPreview from './EventPreview'
import { asNumber, Step } from './FormParts'
import PicturesStep from './PicturesStep'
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
  pictures: string[]
}

/** The event a new one is duplicated from. */
export type CopiedFrom = { id: string; pictures: string[] }

type Props = { initial: EventInput; saved: SavedEvent | null; copyOf?: CopiedFrom; today: string; marks: Record<string, string[]> }

/** Every answer of the event routes that matters here; error is ready to show. */
type Answer = { id?: string; updated_at: string; pictures: string[]; pictures_lost?: number; error?: undefined } | { error: string }

async function send(path: string, method: string, body?: object): Promise<Answer> {
  const isFile = body instanceof Blob
  const response = await fetch(`/api/manager/events${path}`, {
    method,
    ...(body && { body: isFile ? body : JSON.stringify(body), headers: { 'content-type': isFile ? body.type : 'application/json' } }),
  }).catch(() => null)
  // Signed out: the request was sent on to the login page.
  if (response?.redirected) return { error: 'Not saved: you are signed out. Sign in again in another tab, then try again here.' }
  const answer = await response?.json().catch(() => null)
  if (response?.ok && answer) return answer
  return { error: answer?.error ?? 'Not saved. Check your connection and try again.' }
}

export default function EventForm({ initial, saved, copyOf, today, marks }: Props) {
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
  const [pictures, setPictures] = useState(saved?.pictures ?? copyOf?.pictures ?? [])
  const [pictureError, setPictureError] = useState('')
  const [asking, setAsking] = useState<'publish' | 'delete' | null>(null)
  /** Where to go once staff agree to lose their changes. */
  const [leavingTo, setLeavingTo] = useState<string | null>(null)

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
    const result = saved
      ? await send(`/${saved.id}`, 'PUT', { event, publish, updated_at: updatedAt })
      : await send('', 'POST', { event, publish, copy_of: copyOf?.id })
    setAsking(null)
    setBusy(false)
    if (result.error !== undefined) return setError(result.error)

    const done = publish ? 'Published' : isDraft ? 'Draft saved' : 'Changes saved'
    toast({ message: result.pictures_lost ? `${done}, but ${plural(result.pictures_lost, 'picture')} could not be copied` : done })
    reset(event)
    setUpdatedAt(result.updated_at)
    if (saved) router.refresh()
    else router.replace(`/events/${result.id}`)
  }

  /** Pictures are saved at once and leave unsaved changes in the fields alone. */
  async function changePictures(change: () => Promise<Answer>) {
    setBusy(true)
    setPictureError('')
    const result = await change()
    setBusy(false)
    if (result.error !== undefined) return setPictureError(result.error)
    setPictures(result.pictures)
    setUpdatedAt(result.updated_at)
  }

  async function addPicture(file: File) {
    setPictureError('')
    let picture: Blob
    try {
      picture = await shrinkPicture(file)
    } catch (problem) {
      return setPictureError(problem instanceof Error ? problem.message : 'This picture can’t be used.')
    }
    const upload = (id: string, version?: string) => send(`/${id}/pictures?version=${encodeURIComponent(version ?? '')}`, 'POST', picture)
    if (saved) return changePictures(() => upload(saved.id, updatedAt))

    // A new event is saved as a draft first, so the picture has somewhere to go.
    await handleSubmit(async (event) => {
      setBusy(true)
      const draft = await send('', 'POST', { event, publish: false })
      if (draft.error !== undefined || !draft.id) {
        setBusy(false)
        return setPictureError(draft.error ?? 'Not saved. Please try again.')
      }
      const result = await upload(draft.id, draft.updated_at)
      toast({ message: result.error !== undefined ? `Draft saved without the picture. ${result.error}` : 'Draft saved with the picture' })
      reset(event)
      router.replace(`/events/${draft.id}`)
    }, () => setPictureError('Fill in the fields marked in red first, then add the picture.'))()
  }

  const leave = (path: string) => (unsaved ? setLeavingTo(path) : router.push(path))

  async function remove() {
    if (!saved) return
    setBusy(true)
    const result = await send(`/${saved.id}`, 'DELETE')
    setAsking(null)
    setBusy(false)
    if (result.error !== undefined) return setError(result.error)
    reset(values)
    toast({ message: 'Event deleted' })
    router.push('/events')
  }

  const showErrors = () => setError('Check the fields marked in red.')

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-5">
      <header className="flex items-center gap-1">
        <IconButton label="Back to events" onClick={() => leave('/events')}><ArrowLeft size={18} /></IconButton>
        <h1 className="min-w-0 truncate text-[22px] font-semibold tracking-tight text-ink">{saved ? values.name.trim() || 'Untitled event' : copyOf ? `Copy of ${initial.name}` : isPackage ? 'New package' : 'New event'}</h1>
      </header>

      <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* A disabled fieldset switches off everything inside. */}
        <fieldset disabled={isLocked || busy} className="flex min-w-0 flex-col gap-6">
          <TextsStep form={form} values={values} number={1} kindLocked={hasSignups || isLocked} onKindChange={(kind: EventKind) => reset(changeKind(values, kind, today), { keepDefaultValues: true })} />
          <PicturesStep
            number={2}
            pictures={pictures}
            isNew={!saved}
            isCopy={!!copyOf}
            error={pictureError}
            onAdd={addPicture}
            onChange={(next) => saved && changePictures(() => send(`/${saved.id}/pictures?version=${encodeURIComponent(updatedAt ?? '')}`, 'PATCH', { pictures: next }))}
          />
          <WhenStep form={form} values={values} number={3} today={today} marks={marks} />
          {!isPackage && (
            <Step number={4} title="Places and sign-up deadline" done={!!values.capacity && !errors.capacity && !errors.closes_hours}>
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
          <PriceStep form={form} values={values} number={isPackage ? 4 : 5} freeLocked={hasSignups} />
          <Step number={isPackage ? 5 : 6} title="Notes" done={!!values.notes.trim()}>
            <Field label="Only the team sees these" error={errors.notes?.message}>
              {(field) => <Textarea {...field} {...register('notes')} rows={3} maxLength={10_000} placeholder="Who hosts, what to prepare, allergies to plan for." />}
            </Field>
          </Step>
        </fieldset>

        <aside aria-label="Preview and save" className="flex flex-col gap-4 lg:sticky lg:top-0">
          <EventPreview event={values} picture={pictures[0] ?? null} />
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
            {saved && <Button variant={isLocked ? 'secondary' : 'ghost'} size="lg" disabled={busy} onClick={() => leave(`/events/new?copy=${saved.id}`)}>Duplicate</Button>}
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
      <ConfirmDialog open={leavingTo !== null} onClose={() => setLeavingTo(null)} onConfirm={() => leavingTo && router.push(leavingTo)} title="Leave without saving?" confirmLabel="Leave" cancelLabel="Keep editing" danger>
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
