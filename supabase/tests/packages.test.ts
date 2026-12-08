import { beforeAll, beforeEach, expect, it } from 'vitest'
import { migratedDatabase } from './database'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const A = id(1), B = id(2), COUPLES = id(71), WINE = id(72)
type Row = { id: string; status: string; previous_status: string | null; package_count: number; package_cents: number; paid_at: Date | null; expiry_handled_at: Date | null; confirmed_at: Date | null }
let database: Awaited<ReturnType<typeof migratedDatabase>>
const exec = (sql: string) => database.db.exec(sql)
const DAY = '2099-02-14'
const book = async (count: number | null, { party = 4, restaurant = A, day = DAY, pack = COUPLES, status = 'requested' } = {}) =>
  (await database.db.query<Row>(`INSERT INTO public.bookings (restaurant_id, party_size, booking_date, start_time, end_time, status, package_id, package_count, package_cents)
    VALUES ('${restaurant}', ${party}, '${day}', '${day} 19:00+01', '${day} 21:00+01', '${status}', ${count ? `'${pack}', ${count}, ${count * 18000}` : 'NULL, NULL, NULL'}) RETURNING *`)).rows[0]
const set = async (booking: Row, changes: string) => (await database.db.query<Row>(`UPDATE public.bookings SET ${changes} WHERE id = '${booking.id}' RETURNING *`)).rows[0]
const accept = (booking: Row, due = `now() + interval '3 days'`) => set(booking, `status = 'awaiting_payment', payment_due_at = ${due}`)

beforeAll(async () => {
  database = await migratedDatabase()
}, 60_000)
beforeEach(() => exec(`
  DELETE FROM public.bookings; DELETE FROM public.events; DELETE FROM public.restaurants;
  INSERT INTO public.restaurants (id, name, slug, guest_limit) VALUES ('${A}', 'A', 'a', 60), ('${B}', 'B', 'b', 60);
  INSERT INTO public.events (id, restaurant_id, name, kind, status, weekdays, valid_from, valid_until, daily_limit, price_mode, price_cents) VALUES
    ('${COUPLES}', '${A}', 'Couples', 'package', 'published', '{1,2,3,4,5,6,7}', '2099-01-01', '2099-12-31', 3, 'person', 18000);
  INSERT INTO public.events (id, restaurant_id, name, kind, date, time_start, time_end, capacity) VALUES ('${WINE}', '${A}', 'Wine', 'standalone', '${DAY}', '19:00', '21:00', 10);
`))

it('with a package a booking is confirmed only once it is paid', async () => {
  const booking = await book(1)
  await expect(set(booking, `status = 'confirmed'`)).rejects.toThrow('booking_status_not_allowed')
  await expect(set(booking, `status = 'awaiting_payment'`)).rejects.toThrow('bookings_payment_check')
  const waiting = await accept(booking)
  expect(waiting).toMatchObject({ status: 'awaiting_payment', confirmed_at: null })
  await expect(set(waiting, `status = 'confirmed'`)).rejects.toThrow('booking_status_not_allowed')
  expect(await set(waiting, `status = 'confirmed', paid_at = now()`)).toMatchObject({ status: 'confirmed', paid_at: expect.any(Date), confirmed_at: expect.any(Date) })
})

it('a plain booking never waits for a payment, and a package always starts as a request', async () => {
  await expect(accept(await book(null))).rejects.toThrow('booking_status_not_allowed')
  await expect(book(1, { status: 'confirmed' })).rejects.toThrow('booking_status_not_allowed')
})

it('the daily limit counts packages, from the request on, per day', async () => {
  const first = await book(2)
  await expect(book(2)).rejects.toThrow('package_full')
  await book(1, { day: '2099-02-15' })
  await accept(first)
  await book(1)
  await expect(book(1)).rejects.toThrow('package_full')
  await book(null) // just a table
  await set(first, `status = 'cancelled'`)
  const next = await book(2)
  // Undo needs them back.
  await expect(set(first, `status = 'awaiting_payment'`)).rejects.toThrow('package_full')
  await set(next, `status = 'declined'`)
  expect((await set(first, `status = 'awaiting_payment'`)).status).toBe('awaiting_payment')
})

it('only a published package of the same restaurant', async () => {
  await expect(book(1, { restaurant: B })).rejects.toThrow('package_full')
  await expect(book(1, { pack: WINE })).rejects.toThrow('package_full')
  const booking = await book(1)
  await exec(`UPDATE public.events SET status = 'cancelled' WHERE id = '${COUPLES}'`)
  await expect(book(1)).rejects.toThrow('package_full')
  // Who has it keeps it, also after Undo.
  await accept(booking)
  await set(booking, `status = 'cancelled'`)
  await accept(booking)
})

it('what was ordered never changes', async () => {
  const booking = await set(await book(2), `package_count = 1, package_cents = 1`)
  expect(booking).toMatchObject({ package_count: 2, package_cents: 36000 })
  await exec(`UPDATE public.events SET price_cents = 99 WHERE id = '${COUPLES}'`)
  await expect(exec(`UPDATE public.events SET kind = 'standalone' WHERE id = '${COUPLES}'`)).rejects.toThrow()
  await expect(exec(`DELETE FROM public.events WHERE id = '${COUPLES}'`)).rejects.toThrow('foreign key')
})

it('waiting for a payment holds the places of the day', async () => {
  await exec(`UPDATE public.restaurants SET guest_limit = 6 WHERE id = '${A}'`)
  await accept(await book(1))
  await expect(book(null)).rejects.toThrow('day_full')
})

it('unpaid bookings are cancelled when the time is over, others stay', async () => {
  const late = await accept(await book(1), `now() - interval '1 minute'`)
  const inTime = await accept(await book(1))
  const paid = await set(await accept(await book(1), `now() - interval '1 minute'`), `status = 'confirmed', paid_at = now()`)
  await exec('SELECT public.expire_unpaid_bookings()')
  const statuses = (await database.db.query<Row & { cancellation_reason: string | null }>('SELECT * FROM public.bookings')).rows
  const now = (row: Row) => statuses.find((other) => other.id === row.id)
  expect(now(late)).toMatchObject({ status: 'cancelled', previous_status: 'awaiting_payment', cancellation_reason: 'Not paid in time', expiry_handled_at: null })
  expect([now(inTime)?.status, now(paid)?.status]).toEqual(['awaiting_payment', 'confirmed'])
  // Undo starts again, so people hear about it when it runs out a second time.
  await set(late, 'expiry_handled_at = now()')
  expect(await accept(late)).toMatchObject({ status: 'awaiting_payment', expiry_handled_at: null })
})
