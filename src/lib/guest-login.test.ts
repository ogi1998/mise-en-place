import { expect, it } from 'vitest'
import { isFreshLogin } from './guest-login'

const NOW = new Date('2026-12-08T12:00:00Z')
const minutesAgo = (minutes: number) => NOW.getTime() / 1000 - minutes * 60
const token = (claims: object) => `x.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.x`

it('a sign-in is good for an hour, however often the session was renewed', () => {
  const renewed = { iat: minutesAgo(1) }
  expect(isFreshLogin(token({ ...renewed, amr: [{ method: 'otp', timestamp: minutesAgo(59) }] }), NOW)).toBe(true)
  expect(isFreshLogin(token({ ...renewed, amr: [{ method: 'otp', timestamp: minutesAgo(60) }] }), NOW)).toBe(false)
  expect(isFreshLogin(token({ ...renewed, amr: [{ method: 'otp', timestamp: minutesAgo(900) }, { method: 'oauth', timestamp: minutesAgo(2) }] }), NOW)).toBe(true)
})

it('refuses what it can’t read', () => {
  for (const value of ['', 'abc', 'a.b.c', token({}), token({ amr: [] }), token({ amr: [{}] })]) expect(isFreshLogin(value, NOW)).toBe(false)
})
