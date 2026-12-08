import type { PriceParts } from '@/lib/voucher-settings'
import type { InvoiceKind, Line, Seller } from '@/services/vouchers/documents'
import type { VoucherStatus } from '@/lib/vouchers'
import type { Language } from '@/lib/i18n/languages'

export type VoucherType = 'value' | 'experience_menu' | 'wine_pairing' | 'hotel_addon'
export type DeliveryType = 'digital' | 'physical' | 'pickup' | 'print'

export type DeliveryAddress = {
  street?: string
  city?: string
  postal_code?: string
  country?: string
}

export type Voucher = {
  id: string
  restaurant_id: string
  type: VoucherType
  amount: number | null
  courses: number | null
  /** With a menu; null on vouchers from before #70. */
  guests: number | null
  /** Glasses for each of `wine_guests`. */
  wines: number | null
  wine_guests: number | null
  nights: number | null
  /** What the buyer pays, postage included; null when it has no fixed price. */
  price_cents: number | null
  /** Set when the price was worked out from the settings: then what was ordered can't be edited. */
  price_parts: PriceParts | null
  /** 'YYYY-MM-DD', the last day to pay an order. */
  pay_until: string | null
  hotel_addon: boolean
  delivery_type: DeliveryType
  delivery_address: DeliveryAddress | null
  buyer_name: string
  buyer_email: string
  buyer_phone: string | null
  /** Both only for staff, never printed. */
  buyer_note: string | null
  recipient_name: string | null
  dedication: string | null
  /** PR-2026-12, from the order on; null for gifts and vouchers issued already paid. */
  order_number: string | null
  /** DM-2026-11, only once it is paid; DM-2026-11A for a gift from the house. */
  voucher_number: string | null
  /** The voucher number, until then the order number. */
  code: string
  is_gift: boolean
  /** Made in practice mode: a sample, not a real voucher. */
  is_practice: boolean
  /** Language of the buyer's messages. */
  language: Language
  status: VoucherStatus
  /** 'YYYY-MM-DD' */
  paid_on: string | null
  issued_at: string | null
  /** Written by staff with the payment. */
  paid_note: string | null
  expires_at: string | null
  redeemed_at: string | null
  redeemed_by_guest_id: string | null
  voided_at: string | null
  /** For the documents; see services/vouchers/documents.ts. */
  seller: Seller | null
  receipt: { seller: Seller; title: InvoiceKind } | null
  lines: Line[] | null
  void_reason: string | null
  created_at: string
  updated_at: string
}

export type VoucherMessage = { id: string; audience: 'guest' | 'owner'; type: string; status: 'sending' | 'sent' | 'failed' | 'held'; created_at: string }

/** Loaded when the panel opens. `guest_path`: the private link, null when it no longer works. */
export type VoucherDetails = { messages: VoucherMessage[]; guest_path: string | null }
