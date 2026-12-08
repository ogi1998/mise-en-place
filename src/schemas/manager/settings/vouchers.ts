import { z } from 'zod'
import { COURSES, GLASSES, possibleGlasses, type Courses } from '@/lib/voucher-settings'

const price = (min: number, max = 1_000_000) =>
  z.number('Write the price like 45 or 45,50').int().min(min, min > 1 ? 'At least €1' : min ? 'At least €0.01' : 'Not below 0').max(max, `At most €${(max / 100).toLocaleString('en-GB')}`)
const whole = (min: number, max: number) => z.number(`From ${min} to ${max.toLocaleString('en-GB')}`).int('Use a whole number').min(min, `At least ${min}`).max(max, `At most ${max.toLocaleString('en-GB')}`)
const glasses = (courses: Courses) =>
  z.array(z.literal(GLASSES)).refine((list) => list.every((count) => possibleGlasses(courses).includes(count)), 'Too many glasses for this menu').transform((list) => [...new Set(list)].sort((a, b) => a - b))

/** Body of PUT /api/manager/voucher-settings; the form checks with the same. */
export const voucherSettingsSchema = z
  .object({
    /** Sell vouchers on the website */
    enabled: z.boolean(),
    offer_menu: z.boolean(),
    offer_wine: z.boolean(),
    offer_stay: z.boolean(),
    offer_value: z.boolean(),
    offer_post: z.boolean(),
    offer_pickup: z.boolean(),
    menu_5_cents: price(1),
    menu_7_cents: price(1),
    menu_9_cents: price(1),
    wine_glass_cents: price(0),
    night_cents: price(0),
    post_cents: price(0),
    value_min_cents: price(100, 10_000_000),
    value_max_cents: price(100, 10_000_000),
    value_step_cents: price(100, 10_000_000),
    pairings: z.object({ 5: glasses(COURSES[0]), 7: glasses(COURSES[1]), 9: glasses(COURSES[2]) }).strict(),
    order_days: whole(7, 14),
    receipt_title: z.enum(['racun', 'predracun']),
    mail_buyer: z.boolean(),
    practice: z.boolean(),
    /** null = not decided yet */
    first_number: whole(1, 99_999).nullable(),
  })
  .strict()
  .superRefine(({ value_min_cents: min, value_max_cents: max, value_step_cents: step }, context) => {
    if (min > max) context.addIssue({ code: 'custom', path: ['value_max_cents'], message: 'Must not be below the lowest value' })
    else if ((max - min) % step !== 0) context.addIssue({ code: 'custom', path: ['value_step_cents'], message: 'The steps must lead from the lowest to the highest value' })
  })

export type VoucherSettingsInput = z.infer<typeof voucherSettingsSchema>
