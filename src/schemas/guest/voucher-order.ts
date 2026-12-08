import { z } from 'zod'
import { emailField, nameField, optional, phoneField } from './fields'

/** Who buys and who gets it. The order page checks this step with the same schema. */
export const voucherBuyerSchema = z.object({
  buyer_name: nameField,
  buyer_email: emailField,
  buyer_phone: optional(phoneField),
  recipient_name: optional(nameField),
  dedication: z.string().trim().max(500).nullish().transform((value) => value || null),
})

const addressSchema = z
  .object({
    street: z.string().trim().min(1).max(120),
    city: z.string().trim().min(1).max(120),
    postal_code: z.string().trim().max(20).default(''),
    country: z.string().trim().max(60).default(''),
  })
  .strict()

const wholeCents = (amount: number) => Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-6

/** Body of POST /api/widget/vouchers. What the restaurant offers and its limits: isOffered(). */
export const voucherOrderSchema = voucherBuyerSchema
  .extend({
    restaurant_id: z.guid(),
    type: z.enum(['value', 'experience_menu', 'wine_pairing', 'hotel_addon']),
    amount: z.number().min(1).max(10_000).refine(wholeCents).nullish(),
    courses: z.union([z.literal(5), z.literal(7), z.literal(9)]).nullish(),
    wine_guests: z.number().int().min(1).max(100).nullish(),
    hotel_addon: z.boolean().default(false),
    delivery_type: z.enum(['digital', 'print', 'physical']),
    delivery_address: addressSchema.nullish(),
    language: z.string().max(10).optional(),
  })
  .strict()
  .refine((order) => order.type !== 'value' || !!order.amount, { path: ['amount'] })
  .refine((order) => order.type !== 'experience_menu' || !!order.courses, { path: ['courses'] })
  .refine((order) => order.delivery_type !== 'physical' || !!order.delivery_address, { path: ['delivery_address'] })
  // Keep only what belongs to the chosen type, so a voucher can't carry a price or menu it doesn't have.
  .transform((order) => ({
    ...order,
    amount: order.type === 'value' ? order.amount! : null,
    courses: order.type === 'experience_menu' ? order.courses! : null,
    hotel_addon: order.type === 'experience_menu' && order.hotel_addon,
    wine_guests: order.type === 'wine_pairing' ? order.wine_guests ?? null : null,
    delivery_address: order.delivery_type === 'physical' ? order.delivery_address! : null,
  }))
