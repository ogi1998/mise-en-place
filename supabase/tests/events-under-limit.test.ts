import { beforeAll, beforeEach, expect, it } from 'vitest'
import { migratedDatabase } from './database'

const A = '00000000-0000-4000-8000-000000000001', EVENT = '00000000-0000-4000-8000-000000000071', WINE = '00000000-0000-4000-8000-000000000072'
let database: Awaited<ReturnType<typeof migratedDatabase>>
const exec = (sql: string) => database.db.exec(sql)
const DAY = '2027-12-31'
const book = (guests: number, extra = '', value = '') =>
  exec(`INSERT INTO public.bookings (restaurant_id, party_size, booking_date, start_time, end_time, status${extra && `, ${extra}`})
    VALUES ('${A}', ${guests}, '${DAY}', '${DAY} 12:00+01', '${DAY} 14:00+01', 'confirmed'${value && `, ${value}`})`)
const signUp = (places: number, state = 'confirmed', event = EVENT) =>
  exec(`INSERT INTO public.event_signups (restaurant_id, event_id, reference, name, places, state, payment_method, amount_cents) VALUES ('${A}', '${event}', '', 'Ana', ${places}, '${state}', 'none', 0)`)

beforeAll(async () => {
  database = await migratedDatabase()
}, 60_000)
beforeEach(async () => {
  await exec(`
    DELETE FROM public.event_signups; DELETE FROM public.bookings; DELETE FROM public.events; DELETE FROM public.restaurants;
    INSERT INTO public.restaurants (id, name, slug, guest_limit) VALUES ('${A}', 'A', 'a', 10);
    INSERT INTO public.events (id, restaurant_id, name, kind, span, date, time_start, time_end, capacity) VALUES
      ('${EVENT}', '${A}', 'New Year', 'restaurant', 'dinner', '${DAY}', '19:00', '23:00', 50), ('${WINE}', '${A}', 'Wine', 'standalone', 'day', '${DAY}', '17:00', '19:00', 50);
  `)
})

it('event guests and table guests share the limit of the day', async () => {
  await book(4)
  await signUp(5)
  await expect(signUp(2)).rejects.toThrow('day_full')
  await expect(book(2)).rejects.toThrow('day_full')
  await signUp(1)
  await book(3, 'source, over_limit', "'manual', true") // "Add anyway"
})

it('only guests with a place count', async () => {
  await signUp(8, 'waiting')
  await book(8)
  await exec(`UPDATE public.bookings SET status = 'cancelled'`)
  await signUp(8)
  await exec(`UPDATE public.event_signups SET state = 'cancelled' WHERE state = 'confirmed'`)
  await book(8)
  await expect(exec(`UPDATE public.event_signups SET state = 'confirmed' WHERE state = 'waiting'`)).rejects.toThrow('day_full')
})

it('an event on its own ignores the limit, and a cancelled event frees the day', async () => {
  for (let i = 0; i < 3; i++) await signUp(8, 'confirmed', WINE)
  await signUp(8)
  await expect(book(4)).rejects.toThrow('day_full')
  await exec(`UPDATE public.events SET status = 'cancelled' WHERE id = '${EVENT}'`)
  await book(4)
})

it('the limit of the date counts, and changes of a signup that take nothing new are always possible', async () => {
  await signUp(8)
  await exec(`INSERT INTO public.guest_limits VALUES ('${A}', '${DAY}', 5)`)
  await exec(`UPDATE public.event_signups SET note = 'x', checked_in_at = now()`)
  await expect(signUp(1)).rejects.toThrow('day_full')
  await exec(`UPDATE public.guest_limits SET guests = 20`)
  await signUp(8)
})

it('the event’s own number of places still counts', async () => {
  await exec(`UPDATE public.events SET capacity = 3 WHERE id = '${EVENT}'`)
  await expect(signUp(4)).rejects.toThrow('event_full')
})
