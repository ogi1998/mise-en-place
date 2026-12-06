import {
  Bell, BookOpen, Calendar, CalendarClock, Clock, FileText, House, Map, Settings, SlidersHorizontal, Sparkles,
  TableProperties, Ticket, Users, Utensils, Globe, type LucideIcon,
} from 'lucide-react'
import type { NavIconName } from '@/config/navigation'

const ICONS: Record<NavIconName, LucideIcon> = {
  home: House,
  restaurant: Utensils,
  guests: Users,
  events: Sparkles,
  studio: FileText,
  settings: Settings,
  timetable: CalendarClock,
  calendar: Calendar,
  bookings: BookOpen,
  map: Map,
  ticket: Ticket,
  clock: Clock,
  tables: TableProperties,
  rules: SlidersHorizontal,
  general: Settings,
  bell: Bell,
  globe: Globe,
}

export default function NavIcon({ name, size = 20 }: { name: NavIconName; size?: number }) {
  const Icon = ICONS[name]
  return <Icon size={size} className="shrink-0" aria-hidden />
}
