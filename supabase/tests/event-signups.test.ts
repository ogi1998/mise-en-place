import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { migratedDatabase } from './database'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const A = id(1), B = id(2), MANAGER_A = id(11), MANAGER_B = id(12), SIGNED_IN_GUEST = id(13)
const EVENT = id(21), PRIVATE = id(22), DRAFT = id(23), PACKAGE = id(24), OTHER = id(25)
const year = new Intl.DateTimeFormat('en', { timeZone: 'Europe/Ljubljana', year: 'numeric' }).format(new Date())

let database: Awaited<ReturnType<typeof migratedDatabase>>
const sql = async <T = Record<string, unknown>>(query: string) => (await database.db.query<T>(query)).rows

async function signUp(values: Partial<{ event: string; restaurant: string; places: number; state: string; name: string; reference: string }> = {}) {
  const { event = EVENT, restaurant = A, places = 1, state = 'confirmed', name = 'Žiga Črnič', reference = 'mine' } = values
  const [row] = await sql<{ id: string; reference: string }>(`
    INSERT INTO public.event_signups (restaurant_id, event_id, reference, name, email, phone, places, state, payment_method, amount_cents, hold_expires_at)
    VALUES ('${restaurant}', '${event}', '${reference}', '${name}', 'ziga@example.com', '041 123 456', ${places}, '${state}', 'none', 0, now())
    RETURNING id, reference`)
  return row
}

beforeAll(async () => {
  database = await migratedDatabase()
  await database.db.exec(`
    INSERT INTO auth.users (id, email) VALUES ('${MANAGER_A}', 'a@x.si'), ('${MANAGER_B}', 'b@x.si'), ('${SIGNED_IN_GUEST}', 'g@x.si');
    INSERT INTO public.restaurants (id, name, slug) VALUES ('${A}', 'A', 'a'), ('${B}', 'B', 'b');
    INSERT INTO public.profiles (id, restaurant_id, role, email) VALUES ('${MANAGER_A}', '${A}', 'manager', 'a@x.si'), ('${MANAGER_B}', '${B}', 'manager', 'b@x.si')
      ON CONFLICT (id) DO UPDATE SET restaurant_id = excluded.restaurant_id;
  `)
}, 60_000)

beforeEach(async () => {
  await database.db.exec(`
    DELETE FROM public.event_signups; DELETE FROM public.events; DELETE FROM public.number_series;
    INSERT INTO public.events (id, restaurant_id, name, kind, status, is_public, capacity, date, time_start, time_end, notes) VALUES
      ('${EVENT}', '${A}', 'Silvestrovo', 'restaurant', 'published', true, 10, current_date + 9, '19:00', '01:00', 'secret'),
      ('${PRIVATE}', '${A}', 'Zabava', 'standalone', 'published', false, 10, current_date + 9, '19:00', '22:00', NULL),
      ('${DRAFT}', '${A}', 'Osnutek', 'standalone', 'draft', true, NULL, NULL, NULL, NULL, NULL),
      ('${OTHER}', '${B}', 'Drugje', 'standalone', 'published', true, 10, current_date + 9, '19:00', '22:00', NULL);
    INSERT INTO public.events (id, restaurant_id, name, kind, status, price_mode, price_cents, weekdays, valid_from, valid_until, daily_limit) VALUES
      ('${PACKAGE}', '${A}', 'Eat & sleep', 'package', 'published', 'person', 19000, '{4}', current_date, current_date + 30, 3);
  `)
})

describe('events', () => {
  it('are drafts unless they say otherwise', async () => {
    expect(await sql(`INSERT INTO public.events (restaurant_id, name, date, time_start, time_end) VALUES ('${A}', 'x', current_date, '18:00', '22:00')
      RETURNING kind, status, price_mode, waiting_list, payment_days, closes_hours, vat_rate::float, min_places, max_places, span`))
      .toEqual([{ kind: 'restaurant', status: 'draft', price_mode: 'free', waiting_list: true, payment_days: 3, closes_hours: 24, vat_rate: 22, min_places: 1, max_places: 8, span: 'day' }])
  })

  it.each([
    ['a draft without a date', DRAFT, `status = 'published'`],
    ['no price', EVENT, `price_mode = 'person'`],
    ['a menu without courses', EVENT, `price_mode = 'menu', price_cents = 9500`],
    ['a package without weekdays', PACKAGE, `weekdays = '{}'`],
    ['a package without a daily limit', PACKAGE, `daily_limit = NULL`],
    ['a package with a date', PACKAGE, `date = current_date`],
    ['weekday 8', PACKAGE, `weekdays = '{8}'`],
    ['five pictures', EVENT, `pictures = '{a,b,c,d,e}'`],
    ['an unknown language', EVENT, `texts = '{"fr": {}}'`],
    ['a VAT rate that does not exist', EVENT, `vat_rate = 20`],
    ['more than 8 places per signup', EVENT, `max_places = 9`],
    ['least above most places', EVENT, `min_places = 5, max_places = 4`],
  ])('refuse %s', async (_, event, change) => {
    await expect(sql(`UPDATE public.events SET ${change} WHERE id = '${event}'`)).rejects.toThrow('violates check constraint')
  })
})

it('nobody writes or lists event pictures through the API', async () => {
  expect(await sql(`SELECT policyname FROM pg_policies WHERE schemaname = 'storage' AND concat(qual, with_check) LIKE '%event-covers%'`)).toEqual([])
})

describe('signups', () => {
  it('get their number from the database, per restaurant', async () => {
    expect((await signUp()).reference).toBe(`T-${year}-0001`)
    expect((await signUp()).reference).toBe(`T-${year}-0002`)
    expect((await signUp({ event: OTHER, restaurant: B })).reference).toBe(`T-${year}-0001`)
  })

  it('get their own secret link', async () => {
    await signUp()
    await signUp()
    const tokens = (await sql<{ access_token: string }>('SELECT access_token FROM public.event_signups')).map((row) => row.access_token)
    expect(new Set(tokens).size).toBe(2)
    for (const token of tokens) expect(token).toMatch(/^[0-9a-f]{64}$/)
  })

  it('never take more places than there are, and a refused one uses no number', async () => {
    await signUp({ places: 8 })
    await expect(signUp({ places: 3 })).rejects.toThrow('event_full')
    expect((await signUp({ places: 2, state: 'held' })).reference).toBe(`T-${year}-0002`)
    await expect(signUp()).rejects.toThrow('event_full')
  })

  it('that wait, expired or were cancelled take no places', async () => {
    for (const state of ['waiting', 'expired', 'cancelled']) await signUp({ places: 8, state })
    await signUp({ places: 8 })
  })

  it('are checked again when they come back or grow, not when they are confirmed', async () => {
    const held = await signUp({ places: 8, state: 'held' })
    const waiting = await signUp({ places: 3, state: 'waiting' })
    const set = (signup: { id: string }, change: string) => sql(`UPDATE public.event_signups SET ${change} WHERE id = '${signup.id}'`)
    await expect(set(waiting, `state = 'held'`)).rejects.toThrow('event_full')
    await set(waiting, `places = 2`)
    await set(waiting, `state = 'held'`)
    await set(held, `state = 'confirmed', paid_at = now()`)
    await expect(set(waiting, `places = 3`)).rejects.toThrow('event_full')
    await set(held, `state = 'cancelled'`)
    await set(waiting, `places = 3`)
  })

  it('keep the most places from going below what is taken', async () => {
    await signUp({ places: 6 })
    await expect(sql(`UPDATE public.events SET capacity = 5 WHERE id = '${EVENT}'`)).rejects.toThrow('capacity_below_taken')
    await sql(`UPDATE public.events SET capacity = 6 WHERE id = '${EVENT}'`)
  })

  it('lock the kind and free or paid, not the price', async () => {
    const set = (change: string) => sql(`UPDATE public.events SET ${change} WHERE id = '${EVENT}'`)
    await set(`kind = 'standalone', price_mode = 'person', price_cents = 4500`)
    const { id: signup } = await signUp({ state: 'waiting' })
    await expect(set(`kind = 'restaurant'`)).rejects.toThrow('event_has_signups')
    await expect(set(`price_mode = 'free'`)).rejects.toThrow('event_has_signups')
    await set(`price_cents = 5000, price_mode = 'menu', courses = 5, kind = 'standalone'`)
    await sql(`UPDATE public.event_signups SET state = 'cancelled' WHERE id = '${signup}'`)
    await set(`price_mode = 'free'`)
  })

  it('are refused for packages and for another restaurant\'s event', async () => {
    await expect(signUp({ event: PACKAGE })).rejects.toThrow('package_has_no_signups')
    await expect(signUp({ event: OTHER })).rejects.toThrow('foreign key')
  })

  it('keep their number, and their event can\'t be deleted', async () => {
    const { id: signup } = await signUp()
    await expect(sql(`UPDATE public.event_signups SET reference = 'x' WHERE id = '${signup}'`)).rejects.toThrow('signup_is_fixed')
    await expect(sql(`DELETE FROM public.events WHERE id = '${EVENT}'`)).rejects.toThrow('foreign key')
  })
})

it('unpaid holds expire and free their places; nothing else does', async () => {
  const hold = async (state: string, when: string) => {
    const { id: signup } = await signUp({ state, places: 2 })
    await sql(`UPDATE public.event_signups SET hold_expires_at = ${when} WHERE id = '${signup}'`)
  }
  await hold('held', `now() - interval '1 second'`)
  await hold('held', `now() + interval '1 hour'`)
  await hold('confirmed', `now() - interval '1 day'`)
  await hold('waiting', `now() - interval '1 day'`)
  await sql('SELECT public.expire_unpaid_signups()')
  expect((await sql<{ state: string }>('SELECT state FROM public.event_signups ORDER BY reference')).map((row) => row.state)).toEqual(['expired', 'held', 'confirmed', 'waiting'])
  expect(await sql('SELECT taken FROM public.event_totals')).toEqual([{ taken: 4 }])
  await expect(database.as('authenticated', MANAGER_A, 'SELECT public.expire_unpaid_signups()')).rejects.toThrow('permission denied')
})

describe('cancelling an event', () => {
  const cancel = (restaurant = A) => sql<{ cancel_event: string }>(`SELECT public.cancel_event('${restaurant}', '${EVENT}')`)
  const states = async () => (await sql<{ state: string }>('SELECT state FROM public.event_signups ORDER BY reference')).map((row) => row.state)

  it('cancels every active signup, keeps who has paid, and tells which ones', async () => {
    for (const state of ['held', 'confirmed', 'waiting', 'expired', 'cancelled']) await signUp({ state })
    await sql(`UPDATE public.event_signups SET paid_at = now() WHERE state = 'confirmed'`)
    expect(await cancel()).toHaveLength(3)
    expect(await states()).toEqual(['cancelled', 'cancelled', 'cancelled', 'expired', 'cancelled'])
    expect(await sql('SELECT 1 FROM public.event_signups WHERE paid_at IS NOT NULL')).toHaveLength(1)
    expect(await sql(`SELECT status FROM public.events WHERE id = '${EVENT}'`)).toEqual([{ status: 'cancelled' }])
  })

  it('works once, and only for the own restaurant', async () => {
    await signUp()
    await expect(cancel(B)).rejects.toThrow('event_cancelled')
    expect(await states()).toEqual(['confirmed'])
    await cancel()
    await expect(cancel()).rejects.toThrow('event_cancelled')
  })

  it('refuses signups afterwards, new ones and old ones that come back', async () => {
    const { id: signup } = await signUp()
    await cancel()
    for (const state of ['held', 'confirmed', 'waiting']) await expect(signUp({ state })).rejects.toThrow('event_cancelled')
    await expect(sql(`UPDATE public.event_signups SET state = 'confirmed' WHERE id = '${signup}'`)).rejects.toThrow('event_cancelled')
  })

  it('is only for the server', async () => {
    for (const role of ['anon', 'authenticated'] as const) {
      await expect(database.as(role, MANAGER_A, `SELECT public.cancel_event('${A}', '${EVENT}')`)).rejects.toThrow('permission denied')
    }
  })
})

describe('who sees what', () => {
  const names = (role: 'anon' | 'authenticated', user: string | null) =>
    database.as<{ name: string }>(role, user, 'SELECT name FROM public.events ORDER BY name').then((rows) => rows.map((row) => row.name))

  it('the public: published, public events without the staff notes', async () => {
    expect(await names('anon', null)).toEqual(['Drugje', 'Eat & sleep', 'Silvestrovo'])
    await expect(database.as('anon', null, 'SELECT notes FROM public.events')).rejects.toThrow('permission denied')
    await expect(database.as('anon', null, `UPDATE public.events SET name = 'x'`)).rejects.toThrow('permission denied')
  })

  it('managers: everything of their own restaurant', async () => {
    expect(await names('authenticated', MANAGER_A)).toEqual(['Eat & sleep', 'Osnutek', 'Silvestrovo', 'Zabava'])
    expect(await names('authenticated', SIGNED_IN_GUEST)).toEqual([])
  })

  it('signups: only the restaurant\'s manager, who can\'t write them directly', async () => {
    await signUp()
    const count = async (user: string) => (await database.as('authenticated', user, 'SELECT id FROM public.event_signups')).length
    expect([await count(MANAGER_A), await count(MANAGER_B), await count(SIGNED_IN_GUEST)]).toEqual([1, 0, 0])
    await expect(database.as('anon', null, 'SELECT id FROM public.event_signups')).rejects.toThrow('permission denied')
    await expect(database.as('authenticated', MANAGER_A, 'DELETE FROM public.event_signups')).rejects.toThrow('permission denied')
  })
})

describe('totals per event', () => {
  const totals = (user: string) => database.as('authenticated', user, 'SELECT event_id, taken, waiting, paid_cents, unpaid_cents FROM public.event_totals')

  it('count held and confirmed as taken, waiting apart, expired and cancelled never', async () => {
    for (const [state, places] of [['held', 1], ['confirmed', 2], ['waiting', 3], ['expired', 4], ['cancelled', 5]] as const) {
      const { id: signup } = await signUp({ state, places })
      await sql(`UPDATE public.event_signups SET payment_method = 'bank_transfer', amount_cents = ${places * 1000}, paid_at = ${state === 'confirmed' ? 'now()' : 'NULL'} WHERE id = '${signup}'`)
    }
    expect(await totals(MANAGER_A)).toEqual([{ event_id: EVENT, taken: 3, waiting: 3, paid_cents: 2000, unpaid_cents: 1000 }])
  })

  it('are only for the restaurant\'s manager', async () => {
    await signUp()
    expect(await totals(MANAGER_B)).toEqual([])
    expect(await totals(SIGNED_IN_GUEST)).toEqual([])
    await expect(database.as('anon', null, 'SELECT * FROM public.event_totals')).rejects.toThrow('permission denied')
  })
})

describe('search', () => {
  const search = (query: string, user = MANAGER_A) => database.as('authenticated', user, 'SELECT * FROM public.search_restaurant($1)', [query])

  it('finds signups by number, name, email and phone, and opens the event', async () => {
    const { reference } = await signUp({ places: 2, state: 'waiting' })
    for (const query of [reference, reference.toLowerCase(), 'crnic', 'ziga@', '+386 41 123 456']) {
      expect(await search(query)).toMatchObject([{ kind: 'signup', id: EVENT, title: 'Žiga Črnič', detail: 'Silvestrovo', number: reference, party_size: 2, status: 'waiting' }])
      expect(await search(query, MANAGER_B)).toEqual([])
    }
  })

  it('marks drafts', async () => {
    expect(await search('osnutek')).toMatchObject([{ kind: 'event', status: 'draft' }])
    expect(await search('silvestrovo')).toMatchObject([{ kind: 'event', status: null }])
  })
})
