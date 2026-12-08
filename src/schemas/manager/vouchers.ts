import { z } from 'zod'
import { VOUCHER_ACTIONS } from '@/lib/vouchers'
import { documentLines } from '@/services/vouchers/documents'

const short = z.string().trim().max(120)

export const voucherSchema = z.object({
  type: z.enum(['value', 'experience_menu', 'wine_pairing', 'hotel_addon']),
  amount: z.number().positive().max(100_000).nullable(),
  courses: z.number().int().min(1).max(20).nullable(),
  wines: z.number().int().min(1).max(20).nullable(),
  wine_guests: z.number().int().min(1).max(100).nullable(),
  hotel_addon: z.boolean(),
  delivery_type: z.enum(['digital', 'physical', 'pickup', 'print']),
  delivery_address: z.object({
    street: short.optional(),
    city: short.optional(),
    postal_code: short.optional(),
    country: short.optional(),
  }).strict().nullable(),
  buyer_name: z.string().trim().min(1, 'Buyer name is required').max(150),
  buyer_email: z.email('Valid email is required'),
  buyer_phone: z.string().trim().max(40).nullable(),
  recipient_name: z.string().trim().max(150).nullable(),
  dedication: z.string().trim().max(500).nullable(),
}).strict().superRefine((data, ctx) => {
  if (data.type === 'value' && (data.amount === null || data.amount === undefined)) {
    ctx.addIssue({ code: 'custom', path: ['amount'], message: 'Amount is required for value vouchers' })
  }
  if (data.type === 'experience_menu' && !data.courses) {
    ctx.addIssue({ code: 'custom', path: ['courses'], message: 'Number of courses is required' })
  }
  if (data.delivery_type === 'physical' && !data.delivery_address) {
    ctx.addIssue({ code: 'custom', path: ['delivery_address'], message: 'Delivery address is required for physical delivery' })
  }
})

export type VoucherFormData = z.infer<typeof voucherSchema>

/** The columns to save: only what belongs to the type and delivery, empty texts as null. */
export function voucherRow(data: VoucherFormData) {
  const amount = data.type === 'value' ? data.amount : null
  const price_cents = amount ? Math.round(amount * 100) : null
  return {
    ...data,
    amount,
    price_cents,
    // Menus added by hand have no price until #74.
    lines: price_cents ? documentLines({ ...data, amount, price_cents, guests: null, nights: null, price_parts: null }) : null,
    courses: data.type === 'experience_menu' ? data.courses : null,
    wine_guests: data.type === 'wine_pairing' ? data.wine_guests : null,
    hotel_addon: data.type === 'experience_menu' && data.hotel_addon,
    delivery_address: data.delivery_type === 'physical' ? data.delivery_address : null,
    buyer_phone: data.buyer_phone || null,
    recipient_name: data.recipient_name || null,
    dedication: data.dedication || null,
  }
}

/** For orders with a price from the settings: names and address, not what was bought or how it is sent. */
export const voucherContact = ({ delivery_address, buyer_name, buyer_email, buyer_phone, recipient_name, dedication }: VoucherFormData) => ({
  buyer_name, buyer_email, buyer_phone: buyer_phone || null, recipient_name: recipient_name || null, dedication: dedication || null, delivery_address,
})

/** Body of POST /api/manager/vouchers/[id]/status. `paid_on`: today when left out; `note` goes with the payment, `reason` with cancelling. */
export const voucherActionSchema = z
  .object({ action: z.enum(VOUCHER_ACTIONS), paid_on: z.iso.date().optional(), note: z.string().trim().max(300).optional(), reason: z.string().trim().max(500).optional() })
  .strict()

/** Body of POST /api/manager/vouchers/[id]/messages. `again`: although it already went out. */
export const voucherMessageSchema = z.object({ to: z.enum(['guest', 'owner']), again: z.boolean() }).strict()
