import { describe, expect, it } from 'vitest'
import { guestPackage, mostPackages, packagePayment, packagesFor, packageWords, paymentDue, type PackageRow } from './packages'

const ROW: PackageRow = {
  id: 'p', name: 'Za pare', texts: { sl: { included: 'Večerja', text: 'Opis', secret: 'x' }, en: { name: 'For couples' } }, pictures: ['a.jpg', 'b.jpg'], kind: 'package', status: 'published', price_cents: 18000,
  people_per_package: 2, weekdays: [4, 5], valid_from: '2026-12-01', valid_until: '2026-12-31', daily_limit: 5, closes_hours: 24,
}
const NOW = new Date('2026-12-09T14:30:00Z') // Wednesday, 15:30 in Ljubljana
const on = (date: string, changes: Partial<PackageRow> = {}, taken = 0) => guestPackage({ ...ROW, ...changes }, taken, date, NOW)

describe('on offer', () => {
  it('on its weekdays within its period', () => {
    expect(on('2026-12-11')).toMatchObject({ picture: 'a.jpg', left: 5, people: 2, priceCents: 18000, from: '00:00' })
    expect([on('2026-12-12'), on('2027-01-01'), on('2026-12-11', { valid_from: '2026-12-12' })]).toEqual([null, null, null])
  })
  it('only published, with a price', () => expect([on('2026-12-11', { status: 'draft' }), on('2026-12-11', { status: 'cancelled' }), on('2026-12-11', { price_cents: null })]).toEqual([null, null, null]))
  it('must be ordered some hours before', () => {
    expect(on('2026-12-10')?.from).toBe('15:30')
    expect(on('2026-12-10', { closes_hours: 48 })).toBeNull()
    expect(on('2026-12-10', { closes_hours: 0 })?.from).toBe('00:00')
  })
  it('never has fewer than none left', () => expect([on('2026-12-11', {}, 5)?.left, on('2026-12-11', {}, 9)?.left]).toEqual([0, 0]))
  it('lets out only the texts for guests, in their language or Slovenian', () => {
    const found = on('2026-12-11')!
    expect(JSON.stringify(found)).not.toContain('secret')
    expect(packageWords(found, 'en')).toEqual({ name: 'For couples', label: null, text: 'Opis', included: 'Večerja' })
  })
})

describe('a party', () => {
  it.each([[1, 4, 4], [2, 4, 2], [4, 4, 1], [2, 5, 2], [4, 3, 0]])('packages for %i, party of %i: at most %i', (people, party, most) => expect(mostPackages({ people, left: 9 }, party)).toBe(most))
  it('never more than are left', () => expect(mostPackages({ people: 1, left: 3 }, 8)).toBe(3))
  it('sees what fits it and the time', () => {
    const list = [{ ...on('2026-12-11')!, id: 'a' }, { ...on('2026-12-11')!, id: 'b', people: 4 }, { ...on('2026-12-11')!, id: 'c', from: '18:00' }]
    expect(packagesFor(list, 2, '12:00').map(({ id }) => id)).toEqual(['a'])
    expect(packagesFor(list, 4, '18:00').map(({ id }) => id)).toEqual(['a', 'b', 'c'])
  })
})

describe('paying', () => {
  it('until the end of the last day, never past the start', () => {
    expect(paymentDue('2026-12-20T18:00:00Z', 3, NOW).toISOString()).toBe('2026-12-12T22:59:59.999Z')
    expect(paymentDue('2026-12-10T18:00:00Z', 3, NOW).toISOString()).toBe('2026-12-10T18:00:00.000Z')
  })
  it('has a reference from the booking number', () => expect(packagePayment({ number: 'R-2026-0007', cents: 36000, due: '2026-12-10T18:00:00Z' })).toMatchObject({ amountCents: 36000, purpose: 'Paket R-2026-0007', dueDate: '2026-12-10' }))
})
