import { describe, expect, it } from 'vitest'
import { guestsCsv } from './csv'
import type { Guest } from './types'

const ana: Guest = {
  id: '1', ids: ['1'], inBook: true, sources: [], name: 'Ana Žnidaršič', email: 'ana@x.si', phone: '+38640123456', country: 'Slovenia', language: 'sl', birthday: '1988-08-02',
  favourite_dish: null, favourite_wine: 'Teran', seating: null, allergies: 'nuts', diet: null, notes: 'Likes "the window"; quiet\nsecond line', ticked: ['Gluten', 'Vegan'], hasAllergies: true,
  staffTags: ['vip'], tags: ['returning', 'vip'], visits: 3, lastVisit: '2026-12-01', nextVisit: '2026-12-20T17:30:00+00:00', isToday: false, noShows: 1, loyaltyTier: null, spend: 0,
}
const row = (changes: Partial<Guest> = {}) => guestsCsv([{ ...ana, ...changes }], (tag) => tag.toUpperCase()).split('\r\n')[1]

describe('the guest list for Excel', () => {
  it('has a title row and everything about each guest', () => {
    const [titles, ...rows] = guestsCsv([ana, ana], String).split('\r\n')
    expect(titles.startsWith('﻿"Name";"Email";"Phone"')).toBe(true)
    expect(rows).toHaveLength(2)
    expect(row()).toBe('"Ana Žnidaršič";"ana@x.si";"\t+38640123456";"Slovenia";"Slovenščina";"1988-08-02";"RETURNING, VIP";3;"2026-12-01";"2026-12-20 18:30";1;"";"Teran";"";"nuts";"";"Gluten";"Vegan";"Likes ""the window""; quiet\nsecond line"')
  })
  it('never lets a guest’s text run as a formula', () => {
    for (const name of ['=HYPERLINK("http://x")', '+1', '-1', '@SUM(A1)', ' =1+1', '\t=1+1']) expect(row({ name })).toMatch(/^"\t/)
  })
  it('keeps the 0 of a phone number', () => expect(row({ phone: '040123456' })).toContain(';"\t040123456";'))
})
