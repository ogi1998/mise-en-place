import { z } from 'zod'
import { VOUCHER_ACTIONS } from '@/lib/vouchers'

const text = (max: number) => z.string().trim().max(max)

/** Body of PUT /api/manager/vouchers/[id]: names, address and texts. What was bought never changes. */
export const voucherContactSchema = z
  .object({
    name: text(150),
    email: z.union([z.literal(''), z.email()]),
    phone: text(40),
    gift_for: text(150),
    note: text(280),
    /** The text on the voucher; both empty or our greeting: the greeting. */
    lines: z.tuple([text(500), text(500)]),
    /** Only for vouchers sent by post. */
    address: z.object({ street: text(160).min(1), postal_code: text(20).min(1), city: text(100).min(1), country: text(120) }).strict().nullable(),
  })
  .strict()
export type VoucherContact = z.infer<typeof voucherContactSchema>

/** Body of POST /api/manager/vouchers/[id]/status. `paid_on`: today when left out; `note` goes with the payment, `reason` with cancelling. */
export const voucherActionSchema = z
  .object({ action: z.enum(VOUCHER_ACTIONS), paid_on: z.iso.date().optional(), note: z.string().trim().max(300).optional(), reason: z.string().trim().max(500).optional() })
  .strict()

/** Body of POST /api/manager/vouchers/[id]/messages. `again`: although it already went out. */
export const voucherMessageSchema = z.object({ to: z.enum(['guest', 'owner']), again: z.boolean() }).strict()
