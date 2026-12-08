import { describe, expect, it } from 'vitest'
import { guestAreas, openAreas } from './areas'

const hall = (is_active: boolean) => ({ is_indoor: true, is_active })
const terrace = (is_active: boolean) => ({ is_indoor: false, is_active })
const SETTINGS = { guests_choose_area: true, terrace_from: '07-01', terrace_to: '09-13' }

describe('staff', () => {
  it('can choose Inside with any hall open, and Terrace with the terrace open', () => {
    expect(openAreas([hall(false), hall(true), terrace(true)])).toEqual(['inside', 'terrace'])
    expect(openAreas([hall(true), terrace(false)])).toEqual(['inside'])
    expect(openAreas([hall(false), terrace(true)])).toEqual(['terrace'])
    expect(openAreas([hall(false), terrace(false)])).toEqual([])
  })
})

describe('guests', () => {
  const rooms = [hall(true), terrace(true)]
  it.each([['2027-06-30', 0], ['2027-07-01', 2], ['2027-09-13', 2], ['2027-09-14', 0]])('on %s they have %i choices', (date, count) => {
    expect(guestAreas(SETTINGS, rooms, date)).toHaveLength(count)
  })
  it('aren’t asked when it is switched off or only one is open', () => {
    expect(guestAreas({ ...SETTINGS, guests_choose_area: false }, rooms, '2027-07-10')).toEqual([])
    expect(guestAreas(SETTINGS, [hall(true), terrace(false)], '2027-07-10')).toEqual([])
    expect(guestAreas(SETTINGS, [hall(false), terrace(true)], '2027-07-10')).toEqual([])
  })
})
