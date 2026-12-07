import { Chip, type ChipTone } from '@/components/ui/Chip'
import type { EventStatus } from '@/services/manager/events/status'

const STATUS: Record<EventStatus, { label: string; tone: ChipTone }> = {
  open: { label: 'Open', tone: 'ok' },
  full: { label: 'Full', tone: 'wait' },
  closed: { label: 'Closed', tone: 'neutral' },
  draft: { label: 'Draft', tone: 'neutral' },
  past: { label: 'Past', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'risk' },
}

export default function EventStatusChip({ status }: { status: EventStatus }) {
  return <Chip tone={STATUS[status].tone}>{STATUS[status].label}</Chip>
}
