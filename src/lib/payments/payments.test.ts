import jsQR from 'jsqr'
import { describe, expect, it } from 'vitest'
import { getPayee, missingForBankTransfer, type BusinessDetails, type Payee } from './bank-transfer'
import { formatIban, isValidIban } from './iban'
import { qrSize } from './qr-image'
import { formatReference, si00Reference, upnQrModules, upnQrText, type UpnPayment } from './upn-qr'

const BUSINESS: BusinessDetails = {
  business_name: 'Novo podjetje d.o.o.',
  address: 'Lepa cesta 15',
  postal_code: '3698',
  city: 'Loški Potok',
  bank_name: 'Banka',
  bank_iban: 'SI56 0510 0801 0486 080',
  upn_purpose_code: 'COST',
}
const PAYEE = getPayee(BUSINESS) as Payee

// Example "A" in the standard.
const EXAMPLE: UpnPayment = {
  payee: PAYEE,
  amountCents: 8105,
  purpose: 'Plačilo obveznosti 10/2016',
  reference: 'SI0598765432100',
  payer: { name: 'Janez Novak', street: 'Dunajska 1', postalCity: '1000 Ljubljana' },
}

describe('IBAN', () => {
  it.each(['SI56 0203 6025 3863 406', 'SI56051008010486080', 'si56 0201 7001 4356 205', 'DE89370400440532013000'])('accepts %s', (iban) => {
    expect(isValidIban(iban)).toBe(true)
  })

  it.each([
    ['one wrong digit', 'SI56 0203 6025 3863 407'],
    ['two digits swapped', 'SI56 0203 6025 3836 406'],
    ['too short', 'SI56 0203 6025 386'],
    ['a Slovenian one with letters', 'SI56 02O3 6025 3863 406'],
    ['empty', ''],
  ])('refuses %s', (_, iban) => {
    expect(isValidIban(iban)).toBe(false)
  })

  it('refuses every single-digit typo', () => {
    const iban = 'SI56051008010486080'
    for (let i = 4; i < iban.length; i++) {
      for (let d = 0; d < 10; d++) {
        if (String(d) === iban[i]) continue
        expect(isValidIban(iban.slice(0, i) + d + iban.slice(i + 1))).toBe(false)
      }
    }
  })

  it('is shown in groups of four', () => {
    expect(formatIban('si56051008010486080')).toBe('SI56 0510 0801 0486 080')
  })
})

describe('bank transfer', () => {
  it('is possible with all details', () => {
    expect(missingForBankTransfer(BUSINESS)).toEqual([])
    expect(PAYEE).toMatchObject({ iban: 'SI56051008010486080', postalCity: '3698 Loški Potok' })
  })

  it.each(['business_name', 'address', 'postal_code', 'city', 'bank_iban'] as const)('is hidden without %s', (field) => {
    expect(getPayee({ ...BUSINESS, [field]: null })).toBeNull()
    expect(getPayee({ ...BUSINESS, [field]: '  ' })).toBeNull()
  })

  it('is hidden with a wrong IBAN', () => {
    expect(getPayee({ ...BUSINESS, bank_iban: 'SI56 0510 0801 0486 081' })).toBeNull()
  })

  it('always has a purpose code of 4 capital letters', () => {
    expect(getPayee({ ...BUSINESS, upn_purpose_code: 'gdsv' })?.purposeCode).toBe('GDSV')
    expect(getPayee({ ...BUSINESS, upn_purpose_code: '12' })?.purposeCode).toBe('OTHR')
    expect(getPayee({ ...BUSINESS, upn_purpose_code: null })?.purposeCode).toBe('OTHR')
  })

  it('does not need the bank name', () => {
    expect(getPayee({ ...BUSINESS, bank_name: null })).not.toBeNull()
  })
})

describe('reference', () => {
  it('keeps digits and hyphens', () => {
    expect(si00Reference('#012-2026')).toBe('SI00012-2026')
    expect(si00Reference('1-2026-12')).toBe('SI001-2026-12')
    expect(formatReference('SI00012-2026')).toBe('SI00 012-2026')
  })

  it('refuses what banks would refuse', () => {
    expect(() => si00Reference('no digits')).toThrow()
    expect(() => si00Reference('1-2-3-4')).toThrow()
    expect(() => si00Reference('1234567890123')).toThrow()
  })
})

describe('UPN QR', () => {
  it('matches the examples in the standard, including the length field', () => {
    expect(upnQrText(EXAMPLE)).toBe(
      'UPNQR\n\n\n\n\nJanez Novak\nDunajska 1\n1000 Ljubljana\n00000008105\n\n\nCOST\nPlačilo obveznosti 10/2016\n\n' +
      'SI56051008010486080\nSI0598765432100\nNovo podjetje d.o.o.\nLepa cesta 15\n3698 Loški Potok\n183\n',
    )
    const rent = upnQrText({
      ...EXAMPLE,
      payee: { ...PAYEE, purposeCode: 'RENT' },
      purpose: 'Plačilo najemnine 10/2016',
      reference: 'SI129990000359896',
      dueDate: '2016-11-15',
    })
    expect(rent).toContain('\n15.11.2016\n')
    expect(rent.endsWith('\n194\n')).toBe(true)
  })

  it('keeps fields on one line, within their length and in ISO 8859-2', () => {
    const fields = upnQrText({
      ...EXAMPLE,
      purpose: 'x'.repeat(60),
      payer: { name: 'Señor\nSI56000000000000000 – 日本', street: 'Ž'.repeat(40) },
    }).split('\n')
    expect(fields).toHaveLength(21)
    expect(fields[5]).toBe('Senor SI56000000000000000 -')
    expect(fields[6]).toHaveLength(33)
    expect(fields[12]).toHaveLength(42)
  })

  it('can leave the amount open', () => {
    expect(upnQrText({ ...EXAMPLE, amountCents: 0 }).split('\n')[8]).toBe('00000000000')
  })

  it.each([-100, 10.5, NaN, 100_000_000_000])('refuses the amount %s', (amountCents) => {
    expect(() => upnQrText({ ...EXAMPLE, amountCents })).toThrow('Invalid UPN amount')
  })

  it('can be scanned back, with the right size and character set', () => {
    const modules = upnQrModules(EXAMPLE)
    expect(modules).toHaveLength(77) // version 15

    // Draw it like a phone camera would see it: 4 pixels per module and a white border.
    const scale = 4
    const border = 4
    const size = (modules.length + 2 * border) * scale
    const pixels = new Uint8ClampedArray(size * size * 4).fill(255)
    modules.forEach((row, y) => row.forEach((dark, x) => {
      if (!dark) return
      for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
        pixels.fill(0, (((y + border) * scale + dy) * size + (x + border) * scale + dx) * 4, (((y + border) * scale + dy) * size + (x + border) * scale + dx) * 4 + 3)
      }
    }))
    const scanned = jsQR(pixels, size, size)
    expect(scanned?.version).toBe(15)
    expect(new TextDecoder('iso-8859-2').decode(Uint8Array.from(scanned!.binaryData))).toBe(upnQrText(EXAMPLE))
    expect(JSON.stringify(scanned!.chunks)).toContain('"assignmentNumber":4')
  })

  it('fits the longest possible content', () => {
    const long = 'Š'.repeat(60)
    expect(upnQrModules({
      payee: { ...PAYEE, name: long, street: long, postalCity: long },
      amountCents: 99_999_999_999,
      purpose: long,
      reference: 'SI00123456789012-1234-1234',
      payer: { name: long, street: long, postalCity: long },
      dueDate: '2026-12-31',
    })).toHaveLength(77)
  })
})

describe('QR size on screen', () => {
  it.each([1, 1.1, 1.25, 1.5, 1.75, 2, 2.625, 3])('has whole pixels per module at a pixel ratio of %s', (ratio) => {
    const perModule = (qrSize(85, ratio) * ratio) / 85
    expect(perModule).toBeCloseTo(Math.round(perModule), 6)
    expect(perModule).toBeGreaterThanOrEqual(2)
    expect(qrSize(85, ratio)).toBeGreaterThanOrEqual(150)
    expect(qrSize(85, ratio)).toBeLessThanOrEqual(235)
  })
})
