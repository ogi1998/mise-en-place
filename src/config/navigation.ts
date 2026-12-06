import { isModuleEnabled, type ModuleKey, type ModuleRestaurant } from '@/lib/modules'

export type NavIconName =
  | 'home' | 'restaurant' | 'guests' | 'events' | 'studio' | 'settings'
  | 'timetable' | 'calendar' | 'bookings' | 'map' | 'ticket' | 'clock' | 'tables' | 'rules' | 'general'

export type NavLink = {
  href: string
  label: string
  icon: NavIconName
  /** No module = always there (Home, Settings › General). */
  module?: ModuleKey
}

export type NavSection = {
  key: string
  label: string
  icon: NavIconName
  /** The rail opens the first page; with more than one, they are the tabs in the page header. */
  pages: NavLink[]
}

/** The menu. Hotel, Finance and Agent from the design are not in the build spec. */
const SECTIONS: NavSection[] = [
  {
    key: 'home', label: 'Home', icon: 'home',
    pages: [{ href: '/dashboard', label: 'Home', icon: 'home' }],
  },
  {
    key: 'restaurant', label: 'Restaurant', icon: 'restaurant',
    pages: [
      { href: '/timetable', label: 'Timetable', icon: 'timetable', module: 'timetable' },
      { href: '/calendar', label: 'Calendar', icon: 'calendar', module: 'calendar' },
      { href: '/bookings', label: 'Bookings', icon: 'bookings', module: 'bookings' },
      { href: '/floor-plan', label: 'Floor plan', icon: 'map', module: 'floor_plan' },
    ],
  },
  {
    key: 'guests', label: 'Guests', icon: 'guests',
    pages: [{ href: '/guests', label: 'Guest book', icon: 'guests', module: 'guests' }],
  },
  {
    key: 'events', label: 'Events', icon: 'events',
    pages: [{ href: '/events', label: 'Events', icon: 'events', module: 'events' }],
  },
  {
    key: 'studio', label: 'Studio', icon: 'studio',
    pages: [{ href: '/vouchers', label: 'Vouchers', icon: 'ticket', module: 'vouchers' }],
  },
  {
    key: 'settings', label: 'Settings', icon: 'settings',
    pages: [{ href: '/settings', label: 'Settings', icon: 'settings' }],
  },
]

const SETTINGS_PAGES: NavLink[] = [
  { href: '/settings/general', label: 'General', icon: 'general' },
  { href: '/settings/schedule', label: 'Weekly schedule', icon: 'clock', module: 'schedule' },
  { href: '/settings/service-areas', label: 'Service areas', icon: 'map', module: 'service_areas' },
  { href: '/settings/tables', label: 'Tables', icon: 'tables', module: 'tables' },
  { href: '/settings/special-days', label: 'Special days', icon: 'calendar', module: 'special_days' },
  { href: '/settings/rules', label: 'Rules', icon: 'rules', module: 'rules' },
]

function enabledPages(restaurant: ModuleRestaurant, pages: NavLink[]): NavLink[] {
  return pages.filter((page) => !page.module || isModuleEnabled(restaurant, page.module))
}

export function getNavigation(restaurant: ModuleRestaurant): NavSection[] {
  return SECTIONS
    .map((section) => ({ ...section, pages: enabledPages(restaurant, section.pages) }))
    .filter((section) => section.pages.length > 0)
}

export function getSettingsNavigation(restaurant: ModuleRestaurant): NavLink[] {
  return enabledPages(restaurant, SETTINGS_PAGES)
}

export function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(href + '/')
}

/**
 * Screens not redesigned yet. They have fixed light colours, so the shell keeps them on a light surface even in
 * dark mode. When an issue rebuilds a screen with the design tokens, remove its path here.
 */
const LIGHT_ONLY_PATHS = [
  '/dashboard', '/timetable', '/calendar', '/bookings', '/floor-plan', '/guests', '/events', '/vouchers', '/settings',
]

export function isLightOnlyPath(pathname: string): boolean {
  return LIGHT_ONLY_PATHS.some((path) => isActivePath(pathname, path))
}
