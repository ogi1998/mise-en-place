'use client'

import { useEffect, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import type { VoucherDraft } from '@/schemas/manager/voucher-draft'

/** The real PDF of the voucher as it stands, made by the server a moment after each change that is printed. */
export default function DraftPreview({ draft }: { draft: VoucherDraft }) {
  const [url, setUrl] = useState<string | null>(null)
  const [isFailed, setIsFailed] = useState(false)
  // Names, notes and emails are not on it, so typing them makes no new one.
  const printed = JSON.stringify({ ...draft, name: '', email: '', phone: '', street: '', postal_code: '', city: '', gift_for: '', note: '', mail_buyer: false, mail_owner: false })

  useEffect(() => {
    const stop = new AbortController()
    const timer = setTimeout(async () => {
      const response = await fetch('/api/manager/vouchers/preview', { method: 'POST', body: printed, headers: { 'content-type': 'application/json' }, signal: stop.signal }).catch(() => null)
      if (stop.signal.aborted) return
      const pdf = response?.ok && !response.redirected ? await response.blob().catch(() => null) : null
      if (stop.signal.aborted) return
      setIsFailed(!pdf)
      if (pdf) setUrl(URL.createObjectURL(pdf))
    }, 500)
    return () => { clearTimeout(timer); stop.abort() }
  }, [printed])

  // The old picture stays until the new one is there.
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])

  return (
    <section aria-label="Preview" className="flex flex-col gap-2">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <h2 className="text-title font-semibold text-ink">Preview</h2>
        {url && <a href={url} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-1.5 rounded-chip text-ui text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"><ExternalLink size={14} aria-hidden /> Open as PDF</a>}
      </div>
      <p className="text-label text-quiet">{draft.delivery === 'digital' ? 'A4, to fold in three' : 'A card of 15 × 15 cm to cut out, printed on A4'}</p>
      {isFailed && <p role="alert" className="text-ui text-risk">The preview could not be made. It is tried again with the next change.</p>}
      {/* Phones can't show a PDF inside a page. */}
      {url && <iframe key={url} src={`${url}#toolbar=0&navpanes=0&view=Fit`} title="The voucher as a PDF" className="hidden aspect-[210/297] w-full rounded-control border border-line bg-white lg:block" />}
    </section>
  )
}
