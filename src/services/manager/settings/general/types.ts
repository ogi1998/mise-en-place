export type GeneralSettings = {
  time_format: '24h' | '12h' | null
  week_start: 'monday' | 'sunday' | null
  hide_closed_days: boolean | null
  available_languages: string[] | null
  default_language: string | null
  timezone: string | null
  currency: string | null
  business_name: string | null
  address: string | null
  postal_code: string | null
  city: string | null
  email: string | null
  phone: string | null
  vat_id: string | null
  bank_name: string | null
  bank_iban: string | null
  upn_purpose_code: string
  vouchers_enabled: boolean | null
}
