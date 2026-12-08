import { z } from 'zod'
import { LANGUAGES } from '@/lib/i18n/languages'
import { DELIVERIES, MAX_GUESTS, MAX_NIGHTS, MIN_GUESTS } from '@/lib/voucher-settings'

const text = (max: number) => z.string().max(max)

/** A voucher staff are making (#74), as it is saved while they type: empty fields are fine, what is missing says missingParts(). */
export const voucherDraftSchema = z
  .object({
    is_gift: z.boolean(),
    kind: z.enum(['menu', 'value']),
    courses: z.union([z.literal(5), z.literal(7), z.literal(9)]),
    guests: z.number().int().min(MIN_GUESTS).max(MAX_GUESTS),
    glasses: z.union([z.literal(0), z.literal(3), z.literal(5), z.literal(7)]),
    wine_guests: z.number().int().min(1).max(MAX_GUESTS),
    nights: z.number().int().min(0).max(MAX_NIGHTS),
    value_cents: z.number().int().min(0).max(10_000_000),
    delivery: z.enum(DELIVERIES),
    language: z.enum(LANGUAGES),
    /** The two lines of text on the voucher; null: the greeting in its language. */
    lines: z.tuple([text(140), text(140)]).nullable(),
    name: text(150),
    email: text(254),
    phone: text(40),
    street: text(160),
    postal_code: text(20),
    city: text(100),
    /** Both only for staff, never printed. */
    gift_for: text(150),
    note: text(280),
    is_paid: z.boolean(),
    paid_on: z.union([z.literal(''), z.iso.date()]),
    mail_buyer: z.boolean(),
    mail_owner: z.boolean(),
  })
  .strict()

export type VoucherDraft = z.infer<typeof voucherDraftSchema>

/** Body of POST /api/manager/vouchers. `request_id` is the draft's id, so pressing twice issues one voucher. `total_cents`: what staff saw. */
export const issueVoucherSchema = z.object({ request_id: z.guid(), draft: voucherDraftSchema, total_cents: z.number().int().min(0) }).strict()
