'use client'

import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import { sendChange } from '@/components/manager/send'
import { Figure } from '@/components/manager/ui/Tile'
import Button from '@/components/ui/Button'
import { FilterChip } from '@/components/ui/Chip'
import { cn } from '@/components/ui/cn'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { Input } from '@/components/ui/Field'
import IconButton from '@/components/ui/IconButton'
import { useToast } from '@/components/ui/Toast'
import { formatMoney } from '@/lib/i18n/languages'
import { plural } from '@/lib/plural'
import { isPastValidity } from '@/lib/vouchers'
import { isInVoucherTab, searchVouchers, voucherFigures, VOUCHER_TABS, type VoucherTab } from '@/services/manager/vouchers/list'
import type { Voucher } from '@/services/manager/vouchers/types'
import type { VoucherTask } from './VoucherMenu'
import VoucherModal from './VoucherModal'
import VoucherRow from './VoucherRow'

type Props = {
  vouchers: Voucher[]
  /** Marked and scrolled to: links from search and Home. */
  openId: string | null
  /** 'YYYY-MM-DD' in Ljubljana */
  today: string
  /** 'DM-2026-36'; null until the first number is set, and nothing can be marked paid before. */
  nextNumber: string | null
  needsFirstNumber: boolean
  needsBankDetails: boolean
  isOnline: boolean
  isPractice: boolean
}

const TABS: Record<VoucherTab, string> = { all: 'All', awaiting_payment: 'Awaiting payment', paid: 'Paid', gift: 'Gifts', closed: 'Closed' }

// Smaller screens leave some out, like the cells in VoucherRow.
const COLUMNS: { label: string; className?: string }[] = [
  { label: 'Voucher no.' },
  { label: 'Order no.', className: 'hidden lg:table-cell' },
  { label: 'Date', className: 'hidden xl:table-cell' },
  { label: 'Ordered by' },
  { label: 'Voucher', className: 'hidden md:table-cell' },
  { label: 'Total', className: 'hidden text-right sm:table-cell' },
  { label: 'Delivery', className: 'hidden xl:table-cell' },
  { label: 'Status', className: 'hidden sm:table-cell' },
]

const PER_PAGE = 50
const money = (cents: number) => formatMoney(cents / 100, 'en')

export default function VouchersShell({ vouchers, openId, today, nextNumber, needsFirstNumber, needsBankDetails, isOnline, isPractice }: Props) {
  const router = useRouter()
  const toast = useToast()
  const [tab, setTab] = useState<VoucherTab>('all')
  const [query, setQuery] = useState('')
  const [wantedPage, setPage] = useState(() => Math.max(0, Math.floor(vouchers.findIndex(({ id }) => id === openId) / PER_PAGE)))
  const [form, setForm] = useState<{ voucher?: Voucher } | null>(null)
  const [asked, setAsked] = useState<{ voucher: Voucher; task: Exclude<VoucherTask, 'edit'> } | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [problem, setProblem] = useState('')

  // Orders from the website come in while the page is open in another tab.
  useEffect(() => {
    const onShow = () => { if (!document.hidden) router.refresh() }
    document.addEventListener('visibilitychange', onShow)
    return () => document.removeEventListener('visibilitychange', onShow)
  }, [router])

  const found = searchVouchers(vouchers, query)
  const listed = found.filter((voucher) => isInVoucherTab(voucher, tab))
  const pages = Math.max(1, Math.ceil(listed.length / PER_PAGE))
  const page = Math.min(wantedPage, pages - 1)
  const shown = listed.slice(page * PER_PAGE, (page + 1) * PER_PAGE)
  const { open, awaiting, gifts, paidThisYear } = voucherFigures(vouchers, today)

  function pick(voucher: Voucher, task: VoucherTask) {
    setProblem('')
    if (task === 'edit') setForm({ voucher })
    else setAsked({ voucher, task })
  }

  async function confirm() {
    if (!asked) return
    const { voucher, task } = asked
    setIsSaving(true)
    setProblem('')
    const url = `/api/manager/vouchers/${voucher.id}`
    const result = task === 'delete' ? await sendChange<{ id: string; code?: string }>(url, 'DELETE') : await sendChange<Voucher>(`${url}/status`, 'POST', { action: task })
    setIsSaving(false)
    if (result.error !== undefined) return setProblem(result.error)
    setAsked(null)
    toast({ message: { mark_paid: `Paid. The voucher number is ${result.code}.`, redeem: `${voucher.code} is redeemed.`, void: `${voucher.code} is cancelled.`, delete: `${voucher.code} is deleted.` }[task] })
    router.refresh()
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-ink">Vouchers</h1>
          <p className="mt-1 text-ui text-muted">Orders from your website and vouchers you add, newest first.</p>
        </div>
        <Button variant="primary" onClick={() => setForm({})}><Plus size={16} aria-hidden /> New voucher</Button>
      </header>

      {isPractice && <Notice tone="info" href="/settings/vouchers"><b>Practice mode is on.</b> New vouchers are samples (VZOREC) and don’t count.</Notice>}
      {needsFirstNumber && !isPractice && <Notice tone="wait" href="/settings/vouchers">Before you can mark a voucher paid, set your first voucher number.</Notice>}
      {!isOnline && <Notice tone="neutral" href="/settings/vouchers">Guests can’t order vouchers online: it is switched off.</Notice>}
      {isOnline && needsBankDetails && <Notice tone="wait" href="/settings/general">Business or bank details are missing, so guests can’t order vouchers online.</Notice>}

      <section aria-label="Vouchers in numbers" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure label="Open value" value={money(open.cents)} note={`${open.count} paid, not yet redeemed`} />
        <Figure label="Awaiting payment" value={money(awaiting.cents)} note={awaiting.count ? `${plural(awaiting.count, 'transfer')} to match` : 'Nothing to match'} />
        <Figure label="Gifts from the house" value={gifts} note="Not yet redeemed" />
        <Figure label={`Paid in ${today.slice(0, 4)}`} value={paidThisYear.count} unit={paidThisYear.count === 1 ? 'voucher' : 'vouchers'} note={[money(paidThisYear.cents), nextNumber && `next ${nextNumber}`].filter(Boolean).join(' · ')} />
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Status" className="flex flex-wrap gap-1.5">
          {VOUCHER_TABS.map((value) => (
            <FilterChip key={value} pressed={tab === value} onClick={() => { setTab(value); setPage(0) }}>
              {TABS[value]}
              <span className="text-label text-quiet tabular-nums">{found.filter((voucher) => isInVoucherTab(voucher, value)).length}</span>
            </FilterChip>
          ))}
        </div>
        <div className="relative w-full sm:w-72">
          <Search size={16} aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-quiet" />
          <Input type="search" aria-label="Search vouchers" placeholder="Number, name, email or phone" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0) }} className="pl-9!" />
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-card border border-dashed border-line-strong p-8 text-center text-ui text-muted">
          {vouchers.length === 0 ? 'No vouchers yet. Orders from your website appear here.' : query.trim() ? 'No vouchers match.' : 'No vouchers here.'}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-ui">
            <thead>
              <tr className="border-b border-line text-label text-muted">
                {COLUMNS.map(({ label, className }) => <th key={label} scope="col" className={cn('h-9 px-2 font-medium whitespace-nowrap', className)}>{label}</th>)}
                <th scope="col"><span className="sr-only">Papers and actions</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((voucher) => (
                <VoucherRow key={voucher.id} voucher={voucher} isOpen={voucher.id === openId} onPick={(task) => pick(voucher, task)} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {listed.length > 0 && (
        <footer className="flex items-center justify-between gap-3 text-ui text-muted tabular-nums">
          <p role="status">{pages > 1 ? `${page * PER_PAGE + 1}–${page * PER_PAGE + shown.length} of ${plural(listed.length, 'voucher')}` : plural(listed.length, 'voucher')}</p>
          {pages > 1 && (
            <div className="flex gap-1">
              <IconButton label="Previous page" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft size={18} /></IconButton>
              <IconButton label="Next page" disabled={page === pages - 1} onClick={() => setPage(page + 1)}><ChevronRight size={18} /></IconButton>
            </div>
          )}
        </footer>
      )}

      <Question asked={asked} isSaving={isSaving} problem={problem} onClose={() => setAsked(null)} onConfirm={confirm} />
      {/* The old window has fixed light colours until #74. */}
      {form && <div className="theme-light text-ink"><VoucherModal voucher={form.voucher} onClose={() => setForm(null)} onSaved={() => { setForm(null); router.refresh() }} /></div>}
    </div>
  )
}

const TONES = { neutral: 'bg-surface text-muted', wait: 'bg-wait-bg text-wait', info: 'bg-info-bg text-info' }

function Notice({ tone, href, children }: { tone: keyof typeof TONES; href: string; children: ReactNode }) {
  return <p className={cn('rounded-card px-4 py-3 text-ui', TONES[tone])}>{children} <Link href={href} className="font-medium underline underline-offset-2">Open settings</Link></p>
}

type QuestionProps = { asked: { voucher: Voucher; task: Exclude<VoucherTask, 'edit'> } | null; isSaving: boolean; problem: string; onClose: () => void; onConfirm: () => void }

/** None of these can be undone, so all of them ask. */
function Question({ asked, isSaving, problem, onClose, onConfirm }: QuestionProps) {
  const display = useDisplay()
  const { voucher, task } = asked ?? {}
  const address = voucher?.delivery_address
  const words = voucher && task && {
    mark_paid: {
      title: `Has the payment for ${voucher.code} arrived?`, confirm: 'Mark as paid',
      text: [
        'It gets its voucher number and is valid for six months from today. The buyer gets an email. This can’t be undone.',
        voucher.delivery_type === 'physical' && `Print it and post it to: ${[address?.street, [address?.postal_code, address?.city].filter(Boolean).join(' '), address?.country].filter(Boolean).join(', ') || 'no address given'}`,
      ],
    },
    redeem: {
      title: `Redeem ${voucher.code}?`, confirm: 'Redeem',
      text: [isPastValidity(voucher) && `It was valid until ${display.date(voucher.expires_at!)}. You can still accept it.`, 'It is used up completely, and this can’t be undone.'],
    },
    void: {
      title: `Cancel ${voucher.code}?`, confirm: voucher.status === 'awaiting_payment' ? 'Cancel order' : 'Cancel voucher',
      text: ['This can’t be undone, and the buyer gets no email.', voucher.status === 'paid' && 'It is already paid: refund it by bank transfer, the app doesn’t.'],
    },
    delete: { title: `Delete ${voucher.code}?`, confirm: 'Delete', text: ['It is gone for good, with its papers and the guest’s link. The number is not used again.'] },
  }[task]

  return (
    <ConfirmDialog open={!!words} onClose={onClose} onConfirm={onConfirm} title={words?.title ?? ''} confirmLabel={words?.confirm ?? ''} cancelLabel="Back" danger={task === 'void' || task === 'delete'} busy={isSaving}>
      {words?.text.filter(Boolean).map((line) => <p key={String(line)} className="mt-2 first:mt-0">{line}</p>)}
      {problem && <p role="alert" className="mt-3 text-risk">{problem}</p>}
    </ConfirmDialog>
  )
}
