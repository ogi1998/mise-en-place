import type { Restaurant } from '@/types/database'

/**
 * Which parts of the app a restaurant has.
 *
 * Always ask isModuleEnabled() / isFieldEnabled(); never read the defaults directly. Today the answer comes from
 * the defaults below. The superadmin panel (#87) will store it per restaurant and fall back to these defaults,
 * without changing the function signatures.
 */
const MODULE_DEFAULTS = {
  timetable: true,
  calendar: true,
  bookings: true,
  guests: true,
  events: true,
  vouchers: true,
  guest_limit: true,
  opening_hours: true,
  service_areas: true,

  // Kept but hidden (client decision, #81).
  floor_plan: false,
  tables: false,
  // The Bookings tab (list by day and Requests view): not in the design. Kept hidden; the client wants today's bookings
  // later as a side menu or drawer (9 Dec 2026, #147). `bookings` above stays on: the booking routes use it.
  bookings_list: false,
}

/** Single fields inside a module that can be hidden on their own. */
const FIELD_DEFAULTS = {
  // Loyalty tier and spend tracking: kept but hidden (client decision, #81). Used by #61.
  loyalty_and_spend: false,
}

export type ModuleKey = keyof typeof MODULE_DEFAULTS
export type FieldKey = keyof typeof FIELD_DEFAULTS
export type ModuleRestaurant = Pick<Restaurant, 'id'>

// #87 reads the restaurant's own setting here
export function isModuleEnabled(restaurant: ModuleRestaurant, module: ModuleKey): boolean {
  return MODULE_DEFAULTS[module]
}

// #87 reads the restaurant's own setting here
export function isFieldEnabled(restaurant: ModuleRestaurant, field: FieldKey): boolean {
  return FIELD_DEFAULTS[field]
}
