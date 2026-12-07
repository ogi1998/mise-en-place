'use client'

import { useState } from 'react'
import { Download } from 'lucide-react'
import Button from '@/components/ui/Button'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { Field, Input } from '@/components/ui/Field'
import { today } from '@/lib/dates'
import { confirmsErase, eraseConfirmation } from '@/services/manager/guests/people'
import type { Guest } from '@/services/manager/guests/types'

type Props = {
  guest: Guest
  busy: boolean
  /** Resolves when the changes made in the profile are saved. */
  saved: () => Promise<unknown>
  /** Both answer with an error to show, or null. */
  onErase: (typed: string) => Promise<string | null>
  onDelete: () => Promise<string | null>
}

/** Download data, and one way to remove the guest: Delete when only the book knows them, otherwise Erase. */
export default function GuestData({ guest, busy, saved, onErase, onDelete }: Props) {
  const [downloading, setDownloading] = useState(false)
  const [asks, setAsks] = useState(false)
  const [typed, setTyped] = useState('')
  const [error, setError] = useState('')
  const isOnlyInBook = guest.sources.length === 0
  const { what, value } = eraseConfirmation(guest)

  async function download() {
    setDownloading(true)
    setError('')
    await saved()
    const response = await fetch(`/api/manager/guests/${guest.id}/download`).catch(() => null)
    const file = response?.ok && !response.redirected ? await response.blob().catch(() => null) : null
    setDownloading(false)
    if (!file) return setError('The data could not be downloaded. Check your connection and that you are signed in, then try again.')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(file)
    link.download = `guest-data-${today()}.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
  }

  function ask(open: boolean) {
    setAsks(open)
    setTyped('')
    setError('')
  }

  async function confirm() {
    setError('')
    const problem = await (isOnlyInBook ? onDelete() : onErase(typed))
    if (problem) setError(problem)
  }

  const problem = error && <p role="alert" className="text-ui text-risk">{error}</p>

  return (
    <section aria-label="Guest data" className="flex flex-col gap-3">
      <div>
        <h3 className="text-label font-medium text-muted">Guest data</h3>
        <p className="mt-1 text-ui text-muted">When a guest asks what you know about them, send them the file with all their data.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button disabled={downloading} onClick={download}><Download size={16} aria-hidden /> Download data</Button>
        <Button variant="danger" disabled={busy} onClick={() => ask(true)}>{isOnlyInBook ? 'Delete guest' : 'Erase guest'}</Button>
      </div>
      {!asks && problem}

      {isOnlyInBook ? (
        <ConfirmDialog open={asks} onClose={() => ask(false)} onConfirm={confirm} title={`Delete ${guest.name} from the guest book?`} confirmLabel="Delete guest" danger busy={busy}>
          Notes, tags and everything else you wrote about them are deleted. It can’t be undone.
          {problem}
        </ConfirmDialog>
      ) : (
        <ConfirmDialog open={asks} onClose={() => ask(false)} onConfirm={confirm} title={`Erase ${guest.name}?`} confirmLabel="Erase guest" danger busy={busy} confirmDisabled={!confirmsErase(guest, typed)}>
          <div className="flex flex-col gap-3">
            <p><strong className="font-medium text-ink">Erased:</strong> name, email, phone, notes, allergies, the guest book entry and the list of messages sent. On vouchers also the recipient, dedication and postal address. Links to their event signups stop working.</p>
            <p><strong className="font-medium text-ink">Kept:</strong> bookings, vouchers and signups with their number, date and amount, as “Erased guest”. Paid vouchers can still be used.</p>
            <p>It can’t be undone. Settle open payments and refunds first, and download the data if the guest wants a copy. Emails in your own inbox are not deleted.</p>
            <Field label={`Type the guest’s ${what} to confirm: ${value}`}>
              {(control) => <Input {...control} value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} disabled={busy} />}
            </Field>
            {problem}
          </div>
        </ConfirmDialog>
      )}
    </section>
  )
}
