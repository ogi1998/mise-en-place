import { Chip, type ChipTone } from '@/components/ui/Chip'
import type { GuestTag } from '@/services/manager/guests/types'

export const TAGS: Record<GuestTag, { label: string; tone: ChipTone }> = {
  arriving: { label: 'Arriving today', tone: 'info' },
  returning: { label: 'Returning', tone: 'ok' },
  vip: { label: 'VIP', tone: 'seat' },
  allergy: { label: 'Allergy', tone: 'risk' },
  business: { label: 'Business', tone: 'neutral' },
  local: { label: 'Local', tone: 'neutral' },
}

export const TagChips = ({ tags }: { tags: GuestTag[] }) => tags.map((tag) => <Chip key={tag} tone={TAGS[tag].tone}>{TAGS[tag].label}</Chip>)
