import { Chip, type ChipTone } from '@/components/ui/Chip'
import type { VoucherStatus } from '@/lib/vouchers'

const STATUS: Record<VoucherStatus, { label: string; tone: ChipTone }> = {
  awaiting_payment: { label: 'Awaiting payment', tone: 'wait' },
  paid: { label: 'Paid', tone: 'ok' },
  gift: { label: 'Gift', tone: 'seat' },
  redeemed: { label: 'Redeemed', tone: 'neutral' },
  void: { label: 'Cancelled', tone: 'risk' },
}

export default function VoucherStatusChip({ status }: { status: VoucherStatus }) {
  return <Chip tone={STATUS[status].tone}>{STATUS[status].label}</Chip>
}
