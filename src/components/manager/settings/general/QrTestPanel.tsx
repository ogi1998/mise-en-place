import UpnQrCode from '@/components/payments/UpnQrCode'
import SidePanel from '@/components/ui/SidePanel'
import type { Payee } from '@/lib/payments/bank-transfer'
import { formatIban } from '@/lib/payments/iban'

type Props = {
  open: boolean
  onClose: () => void
  payee: Payee | null
}

/** Lets staff check their details with a real banking app. The amount is open (0), so no payment is filled in. */
export default function QrTestPanel({ open, onClose, payee }: Props) {
  return (
    <SidePanel open={open} onClose={onClose} title="Test the QR code">
      {payee && (
        <div className="space-y-4 text-ui text-ink">
          <ol className="list-decimal space-y-1 pl-5 text-muted">
            <li>Open your banking app and scan this code.</li>
            <li>Check that the app shows the same details as below.</li>
            <li><strong className="text-ink">Cancel in the app.</strong> No amount is filled in, so nothing is paid.</li>
          </ol>
          <UpnQrCode
            payment={{ payee, amountCents: 0, purpose: 'TEST - ne plačaj', reference: 'SI00000-000' }}
            className="mx-auto w-full max-w-72 rounded-field border border-line"
          />
          <dl className="space-y-2">
            <div><dt className="text-label text-quiet">Payee</dt><dd>{payee.name}<br />{payee.street}, {payee.postalCity}</dd></div>
            <div><dt className="text-label text-quiet">IBAN</dt><dd className="tabular-nums">{formatIban(payee.iban)}</dd></div>
            <div><dt className="text-label text-quiet">Reference</dt><dd>SI00 000-000</dd></div>
            <div><dt className="text-label text-quiet">Purpose</dt><dd>TEST - ne plačaj</dd></div>
          </dl>
          <p className="text-label text-quiet">This uses what is typed in the form now. Don&apos;t forget to save.</p>
        </div>
      )}
    </SidePanel>
  )
}
