'use client'

import { useState } from 'react'
import { Ban, FileText, Plus, Pencil, Trash2, Gift, Eye, BadgeCheck, AlertTriangle, ToggleLeft } from 'lucide-react'
import { sendChange } from '@/components/manager/send'
import { canDeleteVoucher, canEditVoucher, isPastValidity, voucherActions, type VoucherAction, type VoucherStatus } from '@/lib/vouchers'
import VoucherModal from '@/components/manager/vouchers/VoucherModal'
import type { Payee } from '@/lib/payments/bank-transfer'
import VoucherPreviewModal from '@/components/manager/vouchers/VoucherPreviewModal'
import { useAuthStore } from '@/store/authStore'
import type { Voucher } from '@/services/manager/vouchers/types'
import { formatMoney } from '@/lib/i18n/languages'
import { plural } from '@/lib/plural'
import { DOCUMENTS, voucherDocuments } from '@/services/vouchers/documents'
import { useDisplay } from '@/components/manager/layout/Preferences'

type Props = {
  initialVouchers: Voucher[]
  payee: Payee | null
  vouchersEnabled?: boolean
  /** Until the first voucher number is set, nothing can be issued. */
  needsFirstNumber: boolean
  isPractice: boolean
  /** Marked and scrolled to. */
  openId: string | null
}

type FilterTab = 'all' | VoucherStatus

function formatVoucherDetails(voucher: Voucher): string {
  switch (voucher.type) {
    case 'value':
      return voucher.amount ? `€${voucher.amount}` : '—'
    case 'experience_menu':
      return [
        `${voucher.courses ?? '?'}-course menu${voucher.hotel_addon ? ' + hotel' : ''}`,
        voucher.guests && plural(voucher.guests, 'guest'),
        voucher.wines && `${voucher.wines} glasses × ${voucher.wine_guests}`,
        voucher.nights && plural(voucher.nights, 'night'),
      ].filter(Boolean).join(' · ')
    case 'wine_pairing':
      return `Wine pairing${voucher.wine_guests ? ` · ${voucher.wine_guests} guests` : ''}`
    case 'hotel_addon':
      return 'Hotel accommodation'
  }
}

function formatTypeLabel(type: Voucher['type']): string {
  switch (type) {
    case 'value': return 'Value'
    case 'experience_menu': return 'Experience'
    case 'wine_pairing': return 'Wine'
    case 'hotel_addon': return 'Hotel'
  }
}

function formatDeliveryLabel(type: Voucher['delivery_type']): string {
  switch (type) {
    case 'digital': return 'Digital'
    case 'print': return 'Print at home'
    case 'physical': return 'Physical post'
    case 'pickup': return 'Pickup at the desk'
  }
}

const STATUS: Record<VoucherStatus, { label: string; style: string }> = {
  awaiting_payment: { label: 'Awaiting payment', style: 'bg-amber-50 text-amber-700' },
  paid: { label: 'Paid', style: 'bg-green-50 text-green-700' },
  gift: { label: 'Gift from the house', style: 'bg-blue-50 text-blue-700' },
  redeemed: { label: 'Redeemed', style: 'bg-[#f0ede6] text-[#7a6a50]' },
  void: { label: 'Void', style: 'bg-red-50 text-red-600' },
}

const TYPE_STYLES: Record<Voucher['type'], string> = {
  value: 'bg-blue-50 text-blue-700',
  experience_menu: 'bg-purple-50 text-purple-700',
  wine_pairing: 'bg-rose-50 text-rose-700',
  hotel_addon: 'bg-cyan-50 text-cyan-700',
}

const TABS: FilterTab[] = ['all', 'awaiting_payment', 'paid', 'gift', 'redeemed', 'void']
const tabLabel = (tab: FilterTab) => (tab === 'all' ? 'All' : STATUS[tab].label)

// Outside the component: as a ref it then runs once, when the row appears, not on every render.
function scrollToRow(row: HTMLElement | null) {
  row?.scrollIntoView({ block: 'center' })
}

export default function VouchersShell({ initialVouchers, payee, vouchersEnabled = false, needsFirstNumber, isPractice, openId }: Props) {
  const display = useDisplay()
  const { restaurant } = useAuthStore()
  const restaurantName = restaurant?.name ?? ''
  const logoUrl = restaurant?.logo_url ?? null

  const [vouchers, setVouchers] = useState<Voucher[]>(initialVouchers)
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<Voucher | undefined>(undefined)
  const [previewing, setPreviewing] = useState<Voucher | undefined>(undefined)
  const [activeTab, setActiveTab] = useState<FilterTab>('all')
  const [loadingId, setLoadingId] = useState<string | null>(null)
  const [error, setError] = useState('')

  function openCreate() {
    setEditing(undefined)
    setShowModal(true)
  }

  function openEdit(voucher: Voucher) {
    setEditing(voucher)
    setShowModal(true)
  }

  function handleSaved(voucher: Voucher) {
    setVouchers(prev => {
      const exists = prev.find(v => v.id === voucher.id)
      return exists
        ? prev.map(v => v.id === voucher.id ? voucher : v)
        : [voucher, ...prev]
    })
    setShowModal(false)
  }

  async function act(voucher: Voucher, action: VoucherAction, question: string) {
    if (!window.confirm(question)) return
    setLoadingId(voucher.id)
    setError('')
    const result = await sendChange<Voucher>(`/api/manager/vouchers/${voucher.id}/status`, 'POST', { action })
    setLoadingId(null)
    if (result.error !== undefined) return setError(result.error)
    setVouchers(prev => prev.map(v => v.id === result.id ? result : v))
  }

  function markPaid(voucher: Voucher) {
    const address = voucher.delivery_type === 'physical'
      ? [voucher.delivery_address?.street, voucher.delivery_address?.postal_code, voucher.delivery_address?.city, voucher.delivery_address?.country].filter(Boolean).join(', ') || 'no address on file'
      : null
    return act(voucher, 'mark_paid', [
      `Has the payment for ${voucher.code} arrived?`,
      'It gets its voucher number and is valid for six months from today. The buyer gets an email. This can’t be undone.',
      address && `Print it and post it to: ${address}`,
    ].filter(Boolean).join('\n\n'))
  }

  const redeem = (voucher: Voucher) =>
    act(voucher, 'redeem', `${isPastValidity(voucher) ? `This voucher was valid until ${display.date(voucher.expires_at!)}. You can still accept it.\n\n` : ''}Redeem ${voucher.code}? It is used up completely, and this can’t be undone.`)

  const cancel = (voucher: Voucher) =>
    act(voucher, 'void', `Cancel ${voucher.code}? This can’t be undone, and the buyer gets no email.${voucher.status === 'paid' ? '\n\nIt is already paid: refund it by bank transfer, the app doesn’t.' : ''}`)

  async function handleDelete(voucher: Voucher) {
    if (!window.confirm(`Delete ${voucher.code}? This can’t be undone. The number is not used again.`)) return
    setLoadingId(voucher.id)
    setError('')
    const result = await sendChange<{ id: string }>(`/api/manager/vouchers/${voucher.id}`, 'DELETE')
    setLoadingId(null)
    if (result.error !== undefined) return setError(result.error)
    setVouchers(prev => prev.filter(v => v.id !== voucher.id))
  }

  const inTab = (tab: FilterTab) => vouchers.filter(v => tab === 'all' || v.status === tab)
  const filtered = inTab(activeTab)

  // Gifts, samples, unpaid and cancelled ones bring no money.
  const sold = vouchers.filter(v => !v.is_gift && !v.is_practice && (v.status === 'paid' || v.status === 'redeemed'))
  const valueOf = (list: Voucher[]) => list.reduce((sum, v) => sum + (v.price_cents ?? 0) / 100, 0)
  const totalSoldValue = valueOf(sold)
  const outstandingValue = valueOf(sold.filter(v => v.status === 'paid'))

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-serif text-[26px] font-normal text-[#1a1a18]">Vouchers</h1>
            <p className="mt-0.5 text-[13px] text-black/40">Manage gift vouchers and redemptions</p>
          </div>
          <button
            onClick={openCreate}
            className="flex items-center gap-1.5 px-4 py-2 text-sm bg-[#1a1a18] text-[#f5f0e8] rounded-md hover:bg-[#2a2a26] transition-colors"
          >
            <Plus size={14} />
            New voucher
          </button>
        </div>

        {/* Status banners */}
        {!vouchersEnabled && (
          <div className="flex items-center gap-3 px-4 py-3 bg-[#f5f0e8] border border-[#e0d8cc] rounded-xl">
            <ToggleLeft size={16} className="text-[#a09880] shrink-0" />
            <p className="text-[13px] text-[#7a7060]">
              Online voucher ordering is <strong className="text-[#1a1a18]">disabled</strong>.
              Enable it in{' '}
              <a href="/settings/vouchers" className="underline text-[#1a1a18] hover:text-[#7a7060]">
                Voucher settings
              </a>.
            </p>
          </div>
        )}
        {isPractice && (
          <div className="flex items-center gap-3 px-4 py-3 bg-blue-50 border border-blue-200 rounded-xl">
            <AlertTriangle size={16} className="text-blue-600 shrink-0" />
            <p className="text-[13px] text-blue-900">
              <strong>Practice mode is on.</strong> New vouchers are samples (VZOREC) and don’t count. Switch it off in{' '}
              <a href="/settings/vouchers" className="underline font-medium hover:opacity-70">Voucher settings</a>.
            </p>
          </div>
        )}
        {needsFirstNumber && !isPractice && (
          <div className="flex items-center gap-3 px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl">
            <AlertTriangle size={16} className="text-amber-500 shrink-0" />
            <p className="text-[13px] text-amber-800">
              Before you can mark a voucher paid, set your first voucher number in{' '}
              <a href="/settings/vouchers" className="underline font-medium hover:opacity-70">Voucher settings</a>.
            </p>
          </div>
        )}
        {vouchersEnabled && !payee && (
          <div className="flex items-center gap-3 px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl">
            <AlertTriangle size={16} className="text-amber-500 shrink-0" />
            <p className="text-[13px] text-amber-800">
              Business or bank details are incomplete — buyers won&apos;t see payment instructions after ordering.
              Add them in{' '}
              <a href="/settings/general" className="underline font-medium hover:opacity-70">
                General settings
              </a>.
            </p>
          </div>
        )}

        {/* Revenue stats */}
        {vouchers.length > 0 && (
          <div className="grid grid-cols-4 gap-3">
            {[
              { label: 'Sold', value: String(sold.length) },
              { label: 'Redeemed', value: String(inTab('redeemed').length) },
              { label: 'Value sold', value: totalSoldValue > 0 ? `€${totalSoldValue.toFixed(0)}` : '—' },
              { label: 'Outstanding', value: outstandingValue > 0 ? `€${outstandingValue.toFixed(0)}` : '—', highlight: outstandingValue > 0 },
            ].map(stat => (
              <div key={stat.label} className="bg-white rounded-xl border border-[#e8e4dc] px-4 py-3">
                <p className="text-[11px] text-[#a09880] uppercase tracking-wider">{stat.label}</p>
                <p className={`text-xl font-semibold mt-0.5 ${stat.highlight ? 'text-amber-600' : 'text-[#1a1a18]'}`}>
                  {stat.value}
                </p>
              </div>
            ))}
          </div>
        )}

        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700">{error}</p>}

        {/* Status tabs */}
        <div className="flex gap-1 border-b border-[#e8e4dc]">
          {TABS.map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex items-center gap-1.5 px-3 py-2 text-[13px] border-b-2 -mb-px transition-colors ${
                activeTab === tab
                  ? 'border-[#1a1a18] text-[#1a1a18] font-medium'
                  : 'border-transparent text-[#7a7060] hover:text-[#1a1a18]'
              }`}
            >
              {tabLabel(tab)}
              {inTab(tab).length > 0 && (
                <span className={`text-[11px] px-1.5 py-0.5 rounded-full ${
                  activeTab === tab
                    ? 'bg-[#1a1a18] text-[#f5f0e8]'
                    : 'bg-[#e8e4dc] text-[#7a7060]'
                }`}>
                  {inTab(tab).length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Empty state */}
        {filtered.length === 0 && (
          <div className="bg-white rounded-xl border border-[#e8e4dc] py-16 text-center">
            <Gift className="mx-auto mb-3 text-[#a09880]" size={28} />
            <p className="text-sm text-[#7a7060]">
              {activeTab === 'all' ? 'No vouchers yet' : `No vouchers here: ${tabLabel(activeTab)}`}
            </p>
            {activeTab === 'all' && (
              <p className="mt-1 text-xs text-[#a09880]">Create your first voucher to get started</p>
            )}
          </div>
        )}

        {/* Voucher list */}
        {filtered.length > 0 && (
          <div className="bg-white rounded-xl border border-[#e8e4dc] overflow-hidden">
            {/* Table header */}
            <div className="grid grid-cols-[130px_1fr_1fr_1fr_130px_180px] gap-4 px-5 py-2.5 border-b border-[#e8e4dc] bg-[#faf9f6]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#a09880]">Number</p>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#a09880]">Buyer</p>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#a09880]">Recipient</p>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#a09880]">Details</p>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#a09880]">Valid until</p>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#a09880]">Status</p>
            </div>

            {filtered.map((voucher, idx) => {
              const isLoading = loadingId === voucher.id

              return (
                <div
                  key={voucher.id}
                  ref={voucher.id === openId ? scrollToRow : undefined}
                  className={`grid grid-cols-[130px_1fr_1fr_1fr_130px_180px] gap-4 px-5 py-3.5 items-center ${
                    idx < filtered.length - 1 ? 'border-b border-[#e8e4dc]' : ''
                  } ${isLoading ? 'opacity-50' : ''} ${voucher.id === openId ? 'bg-wait-bg' : ''}`}
                >
                  {/* Code + type */}
                  <div className="min-w-0">
                    <p className="text-sm font-mono font-medium text-[#1a1a18]">{voucher.code}</p>
                    {voucher.order_number && voucher.order_number !== voucher.code && <p className="text-[11px] text-[#a09880]">Order {voucher.order_number}</p>}
                    {voucher.status === 'awaiting_payment' && <p className="text-[11px] text-[#a09880]">Voucher no. after payment</p>}
                    {voucher.is_practice && <span className="mt-1 mr-1 inline-block rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-medium text-white">Sample</span>}
                    <span className={`mt-1 inline-block text-[10px] font-medium px-1.5 py-0.5 rounded ${TYPE_STYLES[voucher.type]}`}>
                      {formatTypeLabel(voucher.type)}
                    </span>
                  </div>

                  {/* Buyer */}
                  <div className="min-w-0">
                    <p className="text-sm text-[#1a1a18] truncate">{voucher.buyer_name}</p>
                    <p className="text-xs text-[#7a7060] truncate">{voucher.buyer_email}</p>
                  </div>

                  {/* Recipient */}
                  <div className="min-w-0">
                    <p className="text-sm text-[#1a1a18] truncate">
                      {voucher.recipient_name ?? voucher.buyer_name}
                    </p>
                    {voucher.dedication && (
                      <p className="text-xs text-[#a09880] truncate italic">{voucher.dedication}</p>
                    )}
                  </div>

                  {/* Details */}
                  <div className="min-w-0">
                    <p className="text-sm text-[#1a1a18]">{formatVoucherDetails(voucher)}</p>
                    {voucher.price_parts && <p className="text-xs text-[#7a7060] tabular-nums">{voucher.status === 'awaiting_payment' ? 'To pay' : 'Price'}: {formatMoney((voucher.price_cents ?? 0) / 100, 'en')}</p>}
                    <p className={`text-xs mt-0.5 ${voucher.delivery_type === 'physical' ? 'text-amber-600' : 'text-[#a09880]'}`}>
                      {formatDeliveryLabel(voucher.delivery_type)}
                    </p>
                  </div>

                  {/* Expires */}
                  <div className="min-w-0">
                    {voucher.expires_at ? (
                      <p className={`text-xs ${isPastValidity(voucher) ? 'text-red-500' : 'text-[#7a7060]'}`}>
                        {display.date(voucher.expires_at)}
                      </p>
                    ) : (
                      <p className="text-xs text-[#a09880]">{voucher.status === 'awaiting_payment' ? '6 months from payment' : '—'}</p>
                    )}
                  </div>

                  {/* Status + actions */}
                  <div className="flex flex-col gap-2">
                    {/* Primary action button */}
                    {voucherActions(voucher.status).includes('mark_paid') && (
                      <button
                        onClick={() => markPaid(voucher)}
                        disabled={isLoading}
                        className="flex items-center justify-center gap-1.5 w-full px-3 py-1.5 text-[12px] font-semibold bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-40 transition-colors"
                      >
                        <BadgeCheck size={13} />
                        Mark paid
                      </button>
                    )}
                    {voucherActions(voucher.status).includes('redeem') && (
                      <button
                        onClick={() => redeem(voucher)}
                        disabled={isLoading}
                        className="flex items-center justify-center gap-1.5 w-full px-3 py-1.5 text-[12px] font-semibold rounded-lg bg-[#1a1a18] text-[#f5f0e8] hover:bg-[#2a2a26] disabled:opacity-40 transition-colors"
                      >
                        <Gift size={13} />
                        Redeem
                      </button>
                    )}

                    {/* Status badge + utility buttons */}
                    <div className="flex items-center justify-between">
                      <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${STATUS[voucher.status].style}`}>
                        {STATUS[voucher.status].label}
                      </span>
                      <div className="flex items-center gap-0.5">
                        <button
                          onClick={() => setPreviewing(voucher)}
                          title="Preview voucher"
                          className="p-1.5 text-[#a09880] hover:text-[#1a1a18] transition-colors"
                        >
                          <Eye size={13} />
                        </button>
                        {DOCUMENTS.filter((kind) => !['later', 'closed', undefined].includes(voucherDocuments(voucher)[kind])).map((kind) => (
                          <a key={kind} href={`/api/manager/vouchers/${voucher.id}/documents/${kind}.pdf`} target="_blank" rel="noreferrer" title={{ bon: 'Open voucher', predracun: 'Open pro-forma', racun: 'Open receipt' }[kind]} className="p-1.5 text-[#a09880] hover:text-[#1a1a18] transition-colors">
                            {kind === 'bon' ? <Gift size={13} /> : <FileText size={13} />}
                          </a>
                        ))}
                        {canEditVoucher(voucher.status) && (
                          <button onClick={() => openEdit(voucher)} disabled={isLoading} title="Edit" className="p-1.5 text-[#a09880] hover:text-[#1a1a18] transition-colors disabled:opacity-40">
                            <Pencil size={13} />
                          </button>
                        )}
                        {voucherActions(voucher.status).includes('void') && (
                          <button onClick={() => cancel(voucher)} disabled={isLoading} title="Cancel voucher" className="p-1.5 text-[#a09880] hover:text-red-500 transition-colors disabled:opacity-40">
                            <Ban size={13} />
                          </button>
                        )}
                        {canDeleteVoucher(voucher) && (
                          <button onClick={() => handleDelete(voucher)} disabled={isLoading} title="Delete" className="p-1.5 text-[#a09880] hover:text-red-500 transition-colors disabled:opacity-40">
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {showModal && (
        <VoucherModal
          voucher={editing}
          onClose={() => setShowModal(false)}
          onSaved={handleSaved}
        />
      )}

      {previewing && (
        <VoucherPreviewModal
          voucher={previewing}
          restaurantName={restaurantName}
          logoUrl={logoUrl}
          payee={payee}
          onClose={() => setPreviewing(undefined)}
        />
      )}
    </>
  )
}
