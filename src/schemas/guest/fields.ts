import { z } from 'zod'
import type { FormError } from '@/lib/i18n/forms'

/**
 * Fields every guest form shares. Messages are keys of FORM_TEXTS, so the form shows them in the guest's language;
 * the same schemas run on the server.
 */
const message = (key: FormError) => key

// Letters of any alphabet with their accents, spaces, apostrophes, hyphens and dots.
const NAME = /^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u

// Dots are allowed for "J. R. Novak", but not where a mail program would make a link: evil.com, t.me, T.ME.
const LINK = /\p{L}{2,}\.\p{L}{2,}|\.\p{Ll}{2,}|\.\p{Lu}{2,}/u

/** 2–60 characters, only what a name can have. Keeps spam and links out of the emails we send. */
export function isName(value: string): boolean {
  return value.length >= 2 && value.length <= 60 && NAME.test(value) && !LINK.test(value)
}

const text = z.string().trim().transform((value) => value.replace(/\s+/g, ' '))

/** A forgotten space is no reason to refuse someone: 'dr.Novak' becomes 'dr. Novak'. Links have no capital there. */
const addMissingSpaces = (value: string) => value.replace(/\.(?=\p{Lu}\p{Ll})/gu, '. ')

export const nameField = text
  .transform(addMissingSpaces)
  .refine((value) => value !== '', { error: message('error_required'), abort: true })
  .refine(isName, message('error_name'))

export const emailField = z.string().trim().toLowerCase().max(254, message('error_email')).pipe(z.email(message('error_email')))

export const phoneField = text.refine(
  (value) => /^\+?[\d ()/.-]{6,25}$/.test(value) && value.replace(/\D/g, '').length >= 6,
  message('error_phone'),
)

/** An optional field: empty or missing becomes null, anything else must pass the rule. */
export function optional<T extends z.ZodType<string, string>>(field: T) {
  return z.preprocess((value) => (typeof value === 'string' && value.trim() === '' ? null : value ?? null), field.nullable())
}
