import { z } from 'zod'
import { LANGUAGES } from '@/lib/i18n/languages'
import { COURSES, DELIVERIES, GLASSES } from '@/lib/voucher-settings'
import { nameField } from './fields'

/** Posted only within Slovenia. */
export const addressSchema = z
  .object({
    street: z.string().trim().min(1, 'error_required').max(120),
    postal_code: z.string().trim().regex(/^\d{4}$/, 'postal_code_error'),
    city: z.string().trim().min(1, 'error_required').max(120),
  })
  .strict()

const common = {
  restaurant_id: z.guid(),
  /** Made once per order by the page; sending it again finds the first one. */
  request_id: z.guid(),
  delivery: z.enum(DELIVERIES),
  address: addressSchema.nullable(),
  first_name: nameField,
  last_name: nameField,
  consent: z.literal(true),
  newsletter: z.boolean(),
  language: z.enum(LANGUAGES),
  /** What the guest saw; with another price now they are asked again. */
  total_cents: z.number().int().min(1),
}

/** Body of POST /api/widget/vouchers. The email comes from the login, the price from the settings; what is on offer: refusedPart(). */
export const voucherOrderSchema = z
  .discriminatedUnion('kind', [
    z.object({
      ...common,
      kind: z.literal('menu'),
      courses: z.literal(COURSES),
      guests: z.number().int().min(1).max(20),
      glasses: z.literal([0, ...GLASSES]),
      wine_guests: z.number().int().min(0).max(20),
      nights: z.number().int().min(0).max(30),
    }).strict(),
    z.object({ ...common, kind: z.literal('value'), value_cents: z.number().int().min(1).max(10_000_000) }).strict(),
  ])
  .refine((order) => (order.delivery === 'physical') === (order.address !== null), { path: ['address'] })

export type VoucherOrderInput = z.infer<typeof voucherOrderSchema>
