import { describe, expect, it } from 'vitest'
import { BOOKING_TEXTS } from './booking'
import { EMAIL_TEXTS } from './emails'
import { EVENT_BOOKING_TEXTS } from './event-booking'
import { EVENT_TEXTS } from './events'
import { FORM_TEXTS } from './forms'
import { GUEST_DATA_TEXTS } from './guest-data'
import { GUEST_HOME_TEXTS } from './guest-home'
import { enabledLanguages, formatMoney, LANGUAGES, pickLanguage, toLanguage } from './languages'
import { SIGNUP_TEXTS } from './signup'
import { TABLE_TEXTS } from './table-booking'
import { VOUCHER_PAGE_TEXTS } from './voucher-page'
import { VOUCHER_TEXTS, voucherItem } from './vouchers'

/** Every text with its path; functions are called so their result is checked too. */
function texts(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'string') return [[path, value]]
  if (typeof value === 'function') return texts(value(3, true, 3), path)
  return Object.entries(value as object).flatMap(([key, child]) => texts(child, `${path}.${key}`))
}

describe.each([
  ['booking words', BOOKING_TEXTS],
  ['table booking', TABLE_TEXTS],
  ['voucher words', VOUCHER_TEXTS],
  ['voucher page', VOUCHER_PAGE_TEXTS],
  ['emails', EMAIL_TEXTS],
  ['events', EVENT_TEXTS],
  ['event booking', EVENT_BOOKING_TEXTS],
  ['guest home', GUEST_HOME_TEXTS],
  ['guest data', GUEST_DATA_TEXTS],
  ['signup page', SIGNUP_TEXTS],
  ['form errors', FORM_TEXTS],
])('%s', (_, all) => {
  it.each(LANGUAGES)('has every text in %s', (language) => {
    const own = texts(all[language])
    expect(own.map(([path]) => path)).toEqual(texts(all.sl).map(([path]) => path))
    expect(own.filter(([, text]) => !text.trim() || text.includes('undefined'))).toEqual([])
  })
})

describe('choosing the language', () => {
  const enabled = enabledLanguages(['en', 'it'])

  it('always has Slovenian and drops unknown languages', () => {
    expect(enabled).toEqual(['sl', 'en', 'it'])
    expect(enabledLanguages(null)).toEqual(['sl'])
    expect(enabledLanguages(['hr', 'fr'])).toEqual(['sl'])
  })

  it('takes the link, then the device, then Slovenian', () => {
    expect(pickLanguage(enabled, 'it', 'en')).toBe('it')
    expect(pickLanguage(enabled, undefined, 'en')).toBe('en')
    expect(pickLanguage(enabled, undefined, undefined)).toBe('sl')
  })

  it('ignores a language that is off or wrong', () => {
    expect(pickLanguage(enabled, 'de', 'en')).toBe('sl') // switched off
    expect(pickLanguage(enabled, 'hr', 'en')).toBe('en') // not a language of ours
    expect(pickLanguage(enabled, ['it', 'en'])).toBe('sl')
    expect(toLanguage('hr')).toBe('sl')
    expect(toLanguage('de')).toBe('de')
  })
})

describe('wording', () => {
  it('uses the right Slovenian plural', () => {
    const { guests } = BOOKING_TEXTS.sl
    expect([1, 2, 3, 4, 5, 8, 11, 12, 101, 102].map(guests)).toEqual([
      'gost', 'gosta', 'gostje', 'gostje', 'gostov', 'gostov', 'gostov', 'gostov', 'gost', 'gosta',
    ])
  })

  it('writes money the local way', () => {
    const spaces = (text: string) => text.replace(/\s/g, ' ')
    expect(spaces(formatMoney(12.5, 'sl'))).toBe('12,50 €')
    expect(spaces(formatMoney(12.5, 'en'))).toBe('€12.50')
  })

  it('describes a voucher in the guest’s language', () => {
    const menu = { type: 'experience_menu', amount: null, courses: 7, hotel_addon: true, wine_guests: null } as const
    expect(voucherItem(menu, 'sl')).toBe('7-hodni degustacijski meni s prenočitvijo')
    expect(voucherItem(menu, 'de')).toBe('Degustationsmenü mit 7 Gängen und Übernachtung')
  })
})
