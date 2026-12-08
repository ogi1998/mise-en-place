import type { Tables } from '@/types/supabase'

export const SETTINGS_COLUMNS =
  'available_languages, vouchers_enabled, table_booking_enabled, notify_new_booking, notify_booking_cancelled, notify_voucher_order, notify_voucher_paid, notify_voucher_unpaid, notify_events, business_name, address, postal_code, city, email, phone, vat_id, bank_name, bank_iban, upn_purpose_code'

/** The restaurant's settings, all on its `restaurants` row. Display choices are per device: lib/ui-preferences. */
export type RestaurantSettings = Pick<
  Tables<'restaurants'>,
  | 'available_languages' | 'vouchers_enabled' | 'table_booking_enabled'
  | 'notify_new_booking' | 'notify_booking_cancelled' | 'notify_voucher_order' | 'notify_voucher_paid' | 'notify_voucher_unpaid' | 'notify_events'
  | 'business_name' | 'address' | 'postal_code' | 'city' | 'email' | 'phone' | 'vat_id'
  | 'bank_name' | 'bank_iban' | 'upn_purpose_code'
>
