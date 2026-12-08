import type { ChipTone } from '@/components/ui/Chip'

/** Words for the statuses of bookings, events, signups and vouchers. */
export const STATUS: Record<string, { label: string; tone: ChipTone }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  held: { label: 'Awaiting payment', tone: 'wait' },
  waiting: { label: 'Waiting list', tone: 'wait' },
  pending: { label: 'Pending', tone: 'wait' },
  awaiting_payment: { label: 'Awaiting payment', tone: 'wait' },
  requested: { label: 'Requested', tone: 'wait' },
  confirmed: { label: 'Confirmed', tone: 'ok' },
  active: { label: 'Active', tone: 'ok' },
  seated: { label: 'Seated', tone: 'seat' },
  redeemed: { label: 'Redeemed', tone: 'neutral' },
  expired: { label: 'Expired', tone: 'neutral' },
  no_show: { label: 'No-show', tone: 'neutral' },
  declined: { label: 'Declined', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'risk' },
}
