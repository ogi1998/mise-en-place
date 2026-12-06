import { z } from 'zod'
import { isValidIban, normalizeIban } from '@/lib/payments/iban'

const text = (max: number) => z.string().trim().max(max)

/** Every field may be empty, but what is filled in must be right. */
export const businessSchema = z.object({
  business_name: text(120),
  address: text(120),
  postal_code: text(10),
  city: text(120),
  email: text(120).refine((v) => !v || z.email().safeParse(v).success, 'Enter a valid email'),
  phone: text(30),
  vat_id: z.string().transform((v) => v.replace(/\s+/g, '').toUpperCase())
    .refine((v) => !v || /^([A-Z]{2})?[A-Z0-9]{8,12}$/.test(v), 'Enter a valid VAT ID, e.g. SI12345678'),
  bank_name: text(120),
  bank_iban: z.string().transform(normalizeIban)
    .refine((v) => !v || isValidIban(v), 'This IBAN is not right. A Slovenian one has 19 characters, e.g. SI56 …'),
  upn_purpose_code: z.string().transform((v) => v.trim().toUpperCase() || 'OTHR')
    .refine((v) => /^[A-Z]{4}$/.test(v), 'The code has 4 letters, e.g. OTHR'),
})

export type BusinessFormData = z.infer<typeof businessSchema>
