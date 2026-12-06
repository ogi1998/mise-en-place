'use client'

import { useEffect } from 'react'
import { X, Printer } from 'lucide-react'
import VoucherTemplate from '@/components/manager/vouchers/VoucherTemplate'
import BankTransferBlock from '@/components/payments/BankTransferBlock'
import type { Payee } from '@/lib/payments/bank-transfer'
import { voucherPayment } from '@/services/manager/vouchers/payment'
import type { Voucher } from '@/services/manager/vouchers/types'

type Props = {
  voucher: Voucher
  restaurantName: string
  logoUrl?: string | null
  payee: Payee | null
  currency?: string
  onClose: () => void
}

export default function VoucherPreviewModal({ voucher, restaurantName, logoUrl, payee, currency = 'EUR', onClose }: Props) {
  // Inject print styles that isolate the voucher template
  useEffect(() => {
    const style = document.createElement('style')
    style.id = 'voucher-print-style'
    style.textContent = `
      @media print {
        body > * { display: none !important; }
        #voucher-print-wrapper { display: flex !important; }
        #voucher-print-wrapper > * { display: block !important; }
      }
    `
    document.head.appendChild(style)
    return () => {
      document.getElementById('voucher-print-style')?.remove()
    }
  }, [])

  function handlePrint() {
    window.print()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-center overflow-y-auto bg-black/70 p-6"
      onClick={onClose}
    >
      <div
        className="m-auto flex flex-col items-center gap-5"
        onClick={e => e.stopPropagation()}
      >
        {/* Actions bar */}
        <div className="flex items-center gap-3">
          <button
            onClick={handlePrint}
            className="flex items-center gap-2 px-4 py-2 text-sm bg-white text-[#1a1a18] rounded-md hover:bg-[#f5f0e8] transition-colors font-medium"
          >
            <Printer size={14} />
            Print / Save PDF
          </button>
          <button
            onClick={onClose}
            className="flex items-center gap-2 px-4 py-2 text-sm text-white/60 hover:text-white transition-colors"
          >
            <X size={14} />
            Close
          </button>
        </div>

        {/* Voucher template */}
        <div id="voucher-print-wrapper" style={{ display: 'flex' }}>
          <VoucherTemplate
            voucher={voucher}
            restaurantName={restaurantName}
            logoUrl={logoUrl}
          />
        </div>

        {/* UPN payment slip — pending vouchers only, when the business and bank details are complete */}
        {voucher.status === 'pending' && payee && (
          <div className="w-[593px]">
            <BankTransferBlock payee={payee} payerName={voucher.buyer_name} language={voucher.language} {...voucherPayment(voucher, currency)} />
          </div>
        )}

        {/* Info line */}
        <p className="text-[12px] text-white/30">
          A5 landscape · {voucher.code}
          {voucher.status === 'pending' && ' · Expiry shown after activation'}
        </p>
      </div>
    </div>
  )
}
