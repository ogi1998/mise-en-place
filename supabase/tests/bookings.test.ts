import { readdirSync, readFileSync } from 'node:fs'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { bookingActions, statusAfter } from '@/lib/bookings'
import type { BookingStatus } from '@/types/database'
import { migratedDatabase } from './database'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const A = id(1), B = id(2), MANAGER_A = id(11)
const STATUSES: BookingStatus[] = ['requested', 'confirmed', 'seated', 'no_show', 'cancelled', 'declined'] // awaiting_payment: packages.test.ts

type Booking = { id: string; booking_number: string; status: BookingStatus; previous_status: BookingStatus | null; confirmed_at: Date | null; cancelled_at: Date | null; start_time: Date; over_limit: boolean; package_cents: number | null; paid_at: string | null }
let database: Awaited<ReturnType<typeof migratedDatabase>>
const sql = async <T = Booking>(query: string) => (await database.db.query<T>(query)).rows

/** Days are counted from today in Ljubljana. */
const day = (days: number) => `((now() AT TIME ZONE 'Europe/Ljubljana')::date + (${days}))`
const at = (days: number, time: string) => `((${day(days)} + time '${time}') AT TIME ZONE 'Europe/Ljubljana')`
const add = async ({ restaurant = A, days = 1, from = '12:00', to = '14:00', party_size = 2, extra = {} as Record<string, string> } = {}) =>
  (await sql(`INSERT INTO public.bookings (restaurant_id, service_area_id, party_size, booking_date, start_time, end_time${Object.keys(extra).map((key) => `, ${key}`).join('')})
    VALUES ('${restaurant}', '${restaurant}', ${party_size}, ${day(days)}, ${at(days, from)}, ${at(days, to)}${Object.values(extra).map((value) => `, '${value}'`).join('')}) RETURNING *`))[0]
const set = async (booking: Booking, changes: string) => (await sql(`UPDATE public.bookings SET ${changes} WHERE id = '${booking.id}' RETURNING *`))[0]

/** A booking brought to a status the allowed way. */
async function bookingWith(status: BookingStatus, days = 1) {
  const booking = await add({ days })
  return status === 'requested' ? booking : set(booking, `status = '${status}'`)
}

beforeAll(async () => {
  database = await migratedDatabase()
  await database.db.exec(`
    INSERT INTO auth.users (id, email) VALUES ('${MANAGER_A}', 'a@x.si');
    INSERT INTO public.restaurants (id, name, slug, guest_limit) VALUES ('${A}', 'A', 'a', 500), ('${B}', 'B', 'b', 60);
    INSERT INTO public.service_areas (id, restaurant_id, name, slug) VALUES ('${A}', '${A}', 'Inside', 'inside'), ('${B}', '${B}', 'Inside', 'inside');
    INSERT INTO public.profiles (id, restaurant_id, role, email) VALUES ('${MANAGER_A}', '${A}', 'manager', 'a@x.si') ON CONFLICT (id) DO UPDATE SET restaurant_id = excluded.restaurant_id;
  `)
}, 60_000)

describe('numbers', () => {
  it('run per restaurant, whatever is sent, and never change', async () => {
    const year = (await sql<{ y: number }>(`SELECT extract(year FROM now() AT TIME ZONE 'Europe/Ljubljana')::int AS y`))[0].y
    const first = await add({ restaurant: B })
    const second = await add({ restaurant: B, extra: { booking_number: 'R-1999-0001' } })
    expect([first.booking_number, second.booking_number]).toEqual([`R-${year}-0001`, `R-${year}-0002`])
    expect((await set(first, `booking_number = 'X'`)).booking_number).toBe(`R-${year}-0001`)
  })
})

describe('statuses', () => {
  it.each(STATUSES)('from %s the database allows exactly what the app offers', async (from) => {
    const start = await bookingWith(from)
    const offered = bookingActions({ ...start, start_time: start.start_time.toISOString() }).map((action) => statusAfter(action, start))
    for (const to of STATUSES.filter((status) => status !== from)) {
      const change = set(await bookingWith(from), `status = '${to}'`)
      if (offered.includes(to)) expect((await change).status, `${from} → ${to}`).toBe(to)
      else await expect(change, `${from} → ${to}`).rejects.toThrow('booking_status_not_allowed')
    }
  })

  it('Undo returns to the status before, and only until the end of the day', async () => {
    let booking = await set(await bookingWith('seated', 0), `status = 'cancelled'`)
    expect(booking).toMatchObject({ previous_status: 'seated', cancelled_at: expect.any(Date) })
    await expect(set(booking, `status = 'confirmed'`)).rejects.toThrow('booking_status_not_allowed')
    booking = await set(booking, `status = 'seated'`)
    expect(booking).toMatchObject({ status: 'seated', previous_status: null, cancelled_at: null })

    const yesterday = await set(await bookingWith('confirmed', -1), `status = 'no_show'`)
    await expect(set(yesterday, `status = 'confirmed'`)).rejects.toThrow('booking_status_not_allowed')
  })

  it('seated goes back to the status before, on its day, and only there', async () => {
    const seated = await set(await bookingWith('confirmed', 0), `status = 'seated'`)
    expect(seated.previous_status).toBe('confirmed')
    await expect(set(seated, `status = 'requested'`)).rejects.toThrow('booking_status_not_allowed')
    await expect(set(seated, `status = 'no_show'`)).rejects.toThrow('booking_status_not_allowed')
    expect(await set(seated, `status = 'confirmed'`)).toMatchObject({ status: 'confirmed', previous_status: null })
  })

  it('nobody can choose what Undo goes back to', async () => {
    const booking = await set(await bookingWith('cancelled'), `previous_status = 'seated'`)
    expect(booking.previous_status).toBe('requested')
  })

  it('remembers when it was confirmed', async () => {
    expect((await bookingWith('requested')).confirmed_at).toBeNull()
    expect((await bookingWith('confirmed')).confirmed_at).toBeInstanceOf(Date)
    expect((await add({ extra: { status: 'confirmed' } })).confirmed_at).toBeInstanceOf(Date)
  })

  it.each(['pending', 'completed'])('no longer knows %s', async (status) => {
    await expect(add({ extra: { status } })).rejects.toThrow('bookings_status_check')
  })
})

describe('times', () => {
  it.each([['12:00', '12:30'], ['12:00', '20:00'], ['23:29', '23:59']])('%s–%s is fine', async (from, to) => expect(await add({ from, to })).toBeTruthy())
  it.each([['12:00', '12:29'], ['12:00', '20:01']])('%s–%s is too short or too long', async (from, to) => await expect(add({ from, to })).rejects.toThrow('bookings_length_check'))
  it('never past 23:59', async () => {
    await expect(sql(`INSERT INTO public.bookings (restaurant_id, service_area_id, party_size, booking_date, start_time, end_time)
      VALUES ('${A}', '${A}', 2, ${day(1)}, ${at(1, '22:30')}, ${at(2, '00:00')})`)).rejects.toThrow('bookings_day_check')
  })
  it.each(STATUSES)('a %s booking can be moved only while it holds a place', async (status) => {
    const move = set(await bookingWith(status), `end_time = end_time + interval '1 hour'`)
    if (['requested', 'confirmed', 'seated'].includes(status)) expect(await move).toBeTruthy()
    else await expect(move).rejects.toThrow('booking_not_movable')
  })
})

describe('guest limit', () => {
  const ON = 20 // a day only this block uses
  const party = (size: number, extra: Record<string, string> = {}) => add({ restaurant: B, days: ON, party_size: size, extra: { source: 'manual', status: 'confirmed', ...extra } })
  const online = (size: number, extra = {}) => party(size, { source: 'online', status: 'requested', ...extra })
  const clear = () => database.db.exec(`DELETE FROM public.bookings WHERE restaurant_id = '${B}'; DELETE FROM public.guest_limits`)
  const own = (guests: number) => database.db.exec(`INSERT INTO public.guest_limits VALUES ('${B}', ${day(ON)}, ${guests})`)
  beforeEach(clear)

  it('is 60 for a new restaurant', async () => {
    expect(await sql(`INSERT INTO public.restaurants (name, slug) VALUES ('C', 'c') RETURNING guest_limit`)).toEqual([{ guest_limit: 60 }])
  })

  it('fills exactly up and refuses one more, for guests and staff', async () => {
    await party(58)
    await online(2)
    await expect(online(1)).rejects.toThrow('day_full')
    await expect(party(1)).rejects.toThrow('day_full')
  })

  it('only staff can go over it, and only then the booking is marked', async () => {
    expect((await party(58, { over_limit: 'true' })).over_limit).toBe(false)
    const over = await party(5, { over_limit: 'true' })
    expect(over.over_limit).toBe(true)
    expect((await set(over, 'over_limit = false')).over_limit).toBe(true)
    await expect(online(1, { over_limit: 'true' })).rejects.toThrow('day_full')
  })

  it('a refused booking uses up no number', async () => {
    const number = (booking: Booking) => Number(booking.booking_number.slice(-4))
    const first = await party(60)
    await expect(party(1)).rejects.toThrow('day_full')
    expect(number(await party(1, { over_limit: 'true' }))).toBe(number(first) + 1)
  })

  it.each(['no_show', 'cancelled'])('%s frees the places; Undo needs them back', async (status) => {
    const booking = await party(60)
    await set(booking, `status = '${status}'`)
    await party(10)
    await expect(set(booking, `status = 'confirmed'`)).rejects.toThrow('day_full')
    expect(await set(booking, `status = 'confirmed', over_limit = true`)).toMatchObject({ status: 'confirmed', over_limit: true })
  })

  it('a date can have its own number; 0 closes it', async () => {
    await own(80)
    await party(80)
    await clear()
    await own(0)
    await expect(online(1)).rejects.toThrow('day_full')
    expect(await add({ restaurant: B, days: ON + 1 })).toBeTruthy()
  })

  it('lowering it changes no booking, and they can still be answered and seated', async () => {
    const booking = await online(50)
    await own(10)
    await set(booking, `status = 'confirmed'`)
    expect(await set(booking, `status = 'seated', notes = 'x'`)).toMatchObject({ status: 'seated', over_limit: false })
  })

  it('counts again when the party grows or moves to another day', async () => {
    const booking = await party(30)
    await party(30)
    await expect(set(booking, 'party_size = 31')).rejects.toThrow('day_full')
    const elsewhere = await add({ restaurant: B, days: ON + 1 })
    await expect(set(elsewhere, `booking_date = ${day(ON)}, start_time = ${at(ON, '12:00')}, end_time = ${at(ON, '14:00')}`)).rejects.toThrow('day_full')
    expect(await set(booking, 'party_size = 28')).toBeTruthy()
    expect(await set(elsewhere, `booking_date = ${day(ON)}, start_time = ${at(ON, '12:00')}, end_time = ${at(ON, '14:00')}`)).toBeTruthy()
  })

  it('managers see and set only their own', async () => {
    await own(5)
    const as = (query: string) => database.as('authenticated', MANAGER_A, query)
    expect(await as('SELECT * FROM public.guest_limits')).toEqual([])
    await as(`INSERT INTO public.guest_limits VALUES ('${A}', current_date + 100, 500)`)
    await expect(as(`INSERT INTO public.guest_limits VALUES ('${B}', current_date + 100, 1)`)).rejects.toThrow('row-level security')
    await expect(database.as('anon', null, 'SELECT * FROM public.guest_limits')).rejects.toThrow('permission denied')
  })
})

it('the table is a note of 24 characters that two bookings may share; the area is a wish', async () => {
  const extra = { table_note: 'č'.repeat(24), area_wish: 'terrace' }
  await add({ extra })
  await add({ extra })
  await expect(add({ extra: { table_note: 'x'.repeat(25) } })).rejects.toThrow('table_note')
  await expect(add({ extra: { area_wish: 'roof' } })).rejects.toThrow('area_wish')
})

it('managers read their bookings, but only the server changes them', async () => {
  const { id: booking } = await add()
  const as = (role: 'anon' | 'authenticated', query: string) => database.as<{ restaurant_id: string }>(role, role === 'anon' ? null : MANAGER_A, query)
  const read = await as('authenticated', 'SELECT restaurant_id FROM public.bookings')
  expect(new Set(read.map((row) => row.restaurant_id))).toEqual(new Set([A]))
  for (const query of [`UPDATE public.bookings SET status = 'confirmed' WHERE id = '${booking}'`, 'DELETE FROM public.bookings', 'DELETE FROM public.booking_tables']) {
    await expect(as('authenticated', query)).rejects.toThrow('permission denied')
  }
  await expect(as('anon', 'SELECT id FROM public.bookings')).rejects.toThrow('permission denied')
})

it('converts the bookings from before', async () => {
  const folder = new URL('../migrations/', import.meta.url)
  const files = readdirSync(folder).sort()
  const migration = files.findIndex((name) => name.endsWith('_booking_model.sql'))
  const { db } = await migratedDatabase({ before: files[migration] })
  const TERRACE = id(3)
  const booking = (n: number, restaurant: string, area: string, status: string, source: string, created: string) =>
    `('${id(n)}', '${restaurant}', '${area}', ${n}, '${status}', '${source}', 2, '2026-05-26', '2026-05-26 18:00+02', '2026-05-26 20:00+02', '${created}')`
  await db.exec(`
    INSERT INTO public.restaurants (id, name, slug) VALUES ('${A}', 'A', 'a'), ('${B}', 'B', 'b');
    INSERT INTO public.service_areas (id, restaurant_id, name, slug, is_indoor, sort_order) VALUES ('${A}', '${A}', 'Restavracija', 'r', true, 1), ('${TERRACE}', '${A}', 'Terasa', 't', true, 2), ('${B}', '${B}', 'Inside', 'i', true, 1);
    INSERT INTO public.tables (id, restaurant_id, service_area_id, name, min_seats, seats, max_seats) VALUES ('${id(91)}', '${A}', '${TERRACE}', 'T4', 1, 2, 4);
    INSERT INTO public.bookings (id, restaurant_id, service_area_id, booking_number, status, source, party_size, booking_date, start_time, end_time, created_at) VALUES
      ${[booking(101, A, A, 'completed', 'manual', '2026-05-03'), booking(102, A, TERRACE, 'pending', 'online', '2026-05-01'), booking(103, A, A, 'cancelled', 'online', '2025-12-31 23:30+00'), booking(104, B, B, 'confirmed', 'phone', '2026-05-02')].join(',')};
    INSERT INTO public.booking_tables (booking_id, table_id, restaurant_id) VALUES ('${id(102)}', '${id(91)}', '${A}');
  `)
  await db.exec(`BEGIN; ${readFileSync(new URL(files[migration], folder), 'utf8')}; COMMIT;`)
  expect((await db.query('SELECT id, booking_number, status, table_note, area_wish FROM public.bookings ORDER BY id')).rows).toEqual([
    { id: id(101), booking_number: 'R-2026-0003', status: 'seated', table_note: null, area_wish: null },
    { id: id(102), booking_number: 'R-2026-0002', status: 'requested', table_note: 'T4', area_wish: 'terrace' },
    // New Year in Ljubljana is an hour before UTC.
    { id: id(103), booking_number: 'R-2026-0001', status: 'cancelled', table_note: null, area_wish: 'inside' },
    { id: id(104), booking_number: 'R-2026-0001', status: 'confirmed', table_note: null, area_wish: null },
  ])
}, 60_000)
