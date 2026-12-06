import { isValidIban, normalizeIban } from './iban'

/** Select these from `restaurants` wherever a payment block or document is made. */
export const BUSINESS_COLUMNS =
  'business_name, address, postal_code, city, vat_id, bank_name, bank_iban, upn_purpose_code'

export type BusinessDetails = {
  business_name: string | null
  address: string | null
  postal_code: string | null
  city: string | null
  bank_name: string | null
  bank_iban: string | null
  upn_purpose_code: string | null
}

/** Who gets the money: complete and checked, ready for a payment block or UPN QR. */
export type Payee = {
  name: string
  street: string
  /** '6240 Kozina' */
  postalCity: string
  iban: string
  bankName: string | null
  purposeCode: string
}

/** What is still needed before guests can pay by bank transfer, in words for the settings page. */
export function missingForBankTransfer(business: BusinessDetails): string[] {
  const missing: string[] = []
  if (!business.business_name?.trim()) missing.push('business name')
  if (!business.address?.trim()) missing.push('street')
  if (!business.postal_code?.trim()) missing.push('postal code')
  if (!business.city?.trim()) missing.push('city')
  if (!isValidIban(business.bank_iban ?? '')) missing.push('a valid IBAN')
  return missing
}

/**
 * The one rule for "can guests pay by bank transfer?": null means no, so show no bank details and no QR.
 * Everything that asks for money (vouchers, events, receipts) goes through here.
 */
export function getPayee(business: BusinessDetails | null): Payee | null {
  if (!business || missingForBankTransfer(business).length > 0) return null
  const purposeCode = business.upn_purpose_code?.trim().toUpperCase() ?? ''
  return {
    name: business.business_name!.trim(),
    street: business.address!.trim(),
    postalCity: `${business.postal_code!.trim()} ${business.city!.trim()}`,
    iban: normalizeIban(business.bank_iban!),
    bankName: business.bank_name?.trim() || null,
    purposeCode: /^[A-Z]{4}$/.test(purposeCode) ? purposeCode : 'OTHR',
  }
}
