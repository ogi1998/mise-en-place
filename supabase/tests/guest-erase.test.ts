import { beforeEach, describe, expect, it } from 'vitest'
import { forgottenColumns, type GuestExport } from '@/services/manager/guests/document'
import { migratedDatabase } from './database'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const A = id(1), B = id(2), MANAGER_A = id(11), MANAGER_B = id(12), LOGIN = id(13)
const ANA = id(21), OTHER = id(22), ENTRY = id(31), PAST = id(41), AT_B = id(42), OTHERS = id(43), VOUCHER = id(51), SIGNUP = id(61), EVENT = id(71)
const TODAY = `(now() AT TIME ZONE 'Europe/Ljubljana')::date`

let database: Awaited<ReturnType<typeof migratedDatabase>>
const rows = async (sql: string) => (await database.db.query<Record<string, unknown>>(sql)).rows
const exec = (sql: string) => database.db.exec(sql)
const booking = (bookingId: string, restaurant: string, guest: string, days: number, status = 'seated') => `
  INSERT INTO public.bookings (id, restaurant_id, service_area_id, guest_id, status, party_size, booking_date, start_time, end_time, notes, internal_notes, allergens, spend_amount, table_note, area_wish, allergy_note, occasion)
  VALUES ('${bookingId}', '${restaurant}', '${restaurant}', '${guest}', '${status}', 2, ${TODAY} + (${days}), (${TODAY} + (${days}) + time '12:00') AT TIME ZONE 'Europe/Ljubljana', (${TODAY} + (${days}) + time '14:00') AT TIME ZONE 'Europe/Ljubljana', 'by the window', 'difficult', '{gluten}', 80, 'ana''s corner', 'terrace', 'nuts', 'birthday');`
const erase = (restaurant = A) =>
  rows(`SELECT public.erase_guest('${restaurant}', '${ENTRY}', '{${ANA}}', '{${VOUCHER}}', '{${SIGNUP}}')`)

// A fresh database is slow, so every test starts from the same rows instead.
let first = true
beforeEach(async () => {
  if (first) database = await migratedDatabase()
  first = false
  await exec(`
    TRUNCATE public.restaurants, public.guests, auth.users CASCADE;
    INSERT INTO auth.users (id, email) VALUES ('${MANAGER_A}', 'a@x.si'), ('${MANAGER_B}', 'b@x.si'), ('${LOGIN}', 'ana@x.si');
    INSERT INTO public.restaurants (id, name, slug) VALUES ('${A}', 'A', 'a'), ('${B}', 'B', 'b');
    INSERT INTO public.service_areas (id, restaurant_id, name, slug) VALUES ('${A}', '${A}', 'Inside', 'inside'), ('${B}', '${B}', 'Inside', 'inside');
    INSERT INTO public.profiles (id, restaurant_id, role, email) VALUES ('${MANAGER_A}', '${A}', 'manager', 'a@x.si'), ('${MANAGER_B}', '${B}', 'manager', 'b@x.si');
    INSERT INTO public.guests (id, first_name, last_name, email, auth_user_id, internal_notes) VALUES ('${ANA}', 'Ana', 'Novak', 'ana@x.si', '${LOGIN}', 'from B'), ('${OTHER}', 'Bor', 'Kos', 'bor@x.si', NULL, NULL);
    INSERT INTO public.guest_book (id, restaurant_id, name, email, notes) VALUES ('${ENTRY}', '${A}', 'Ana Novak', 'ana@x.si', 'likes Teran');
    ${booking(PAST, A, ANA, -3)} ${booking(OTHERS, A, OTHER, -3)}
    INSERT INTO public.number_series SELECT r.id, 'voucher', 2020, 10 FROM public.restaurants r;
    INSERT INTO public.vouchers (id, restaurant_id, type, amount, buyer_name, buyer_email, recipient_name, dedication, delivery_address, status)
      VALUES ('${VOUCHER}', '${A}', 'value', 100, 'Ana Novak', 'ana@x.si', 'Mama', 'Vse najboljše', '{"street": "Trg 1"}', 'paid');
    INSERT INTO public.events (id, restaurant_id, name, kind, date, time_start, time_end, capacity, is_public) VALUES ('${EVENT}', '${A}', 'Wine', 'standalone', ${TODAY} - 5, '18:00', '22:00', 10, true);
    INSERT INTO public.event_signups (id, restaurant_id, event_id, reference, name, email, note, places, state, payment_method, amount_cents, paid_at)
      VALUES ('${SIGNUP}', '${A}', '${EVENT}', '', 'Ana Novak', 'ana@x.si', 'vegan', 2, 'confirmed', 'bank_transfer', 9000, now());
    INSERT INTO public.messages (restaurant_id, audience, type, recipient, language, booking_id, voucher_id, signup_id) VALUES
      ('${A}', 'guest', 'booking_received', 'ana@x.si', 'sl', '${PAST}', NULL, NULL), ('${A}', 'owner', 'owner_new_booking', 'a@x.si', 'sl', '${PAST}', NULL, NULL),
      ('${A}', 'guest', 'voucher_ready', 'ana@x.si', 'sl', NULL, '${VOUCHER}', NULL), ('${A}', 'guest', 'event_signed_up', 'ana@x.si', 'sl', NULL, NULL, '${SIGNUP}'),
      ('${A}', 'guest', 'booking_received', 'bor@x.si', 'sl', '${OTHERS}', NULL, NULL);
  `)
}, 60_000)

describe('erasing a guest', () => {
  it('leaves no personal data, but numbers, dates and amounts', async () => {
    const [before] = await rows(`SELECT reference, access_token FROM public.event_signups`)
    await exec(`UPDATE public.vouchers SET paid_note = 'from her mother'`)
    await erase()

    expect(await rows(`SELECT * FROM public.bookings WHERE id = '${PAST}'`)).toMatchObject([
      { guest_id: null, notes: null, internal_notes: null, allergens: null, allergy_note: null, occasion: null, table_note: null, party_size: 2, status: 'seated', spend_amount: '80', erased_at: expect.any(Date) },
    ])
    expect(await rows('SELECT * FROM public.vouchers')).toMatchObject([
      { buyer_name: 'Erased guest', buyer_email: '', recipient_name: null, dedication: null, paid_note: null, delivery_address: null, code: expect.stringMatching(/^DM-/), status: 'paid', amount: '100' },
    ])
    const [signup] = await rows('SELECT * FROM public.event_signups')
    expect(signup).toMatchObject({ name: 'Erased guest', email: null, note: null, reference: before.reference, places: 2, amount_cents: 9000, state: 'confirmed', paid_at: expect.any(Date) })
    expect(signup.access_token).toMatch(/^[0-9a-f]{64}$/)
    expect(signup.access_token).not.toBe(before.access_token)
    expect(await rows('SELECT id FROM public.guest_book')).toEqual([])
    expect(await rows(`SELECT id FROM auth.users WHERE id = '${LOGIN}'`)).toEqual([])

    // Nothing anywhere still has the name or address.
    for (const table of ['bookings', 'vouchers', 'event_signups', 'guests', 'guest_book', 'messages', 'waitlist']) {
      expect(await rows(`SELECT * FROM public.${table} t WHERE to_jsonb(t)::text ~* 'ana@x|novak'`), table).toEqual([])
    }
  })

  it('touches nobody else', async () => {
    await erase()
    expect(await rows(`SELECT guest_id, notes, allergy_note, erased_at FROM public.bookings WHERE id = '${OTHERS}'`)).toEqual([{ guest_id: OTHER, notes: 'by the window', allergy_note: 'nuts', erased_at: null }])
    expect(await rows('SELECT recipient FROM public.messages ORDER BY recipient')).toEqual([{ recipient: 'a@x.si' }, { recipient: 'bor@x.si' }])
  })

  it('keeps the contact details and login another restaurant uses', async () => {
    await exec(booking(AT_B, B, ANA, 4, 'confirmed'))
    await erase()
    expect(await rows(`SELECT email, auth_user_id FROM public.guests WHERE id = '${ANA}'`)).toEqual([{ email: 'ana@x.si', auth_user_id: LOGIN }])
    expect(await rows(`SELECT guest_id, notes FROM public.bookings WHERE id = '${AT_B}'`)).toEqual([{ guest_id: ANA, notes: 'by the window' }])
    expect(await rows(`SELECT guest_id FROM public.bookings WHERE id = '${PAST}'`)).toEqual([{ guest_id: null }])
    // The restaurant that erased them can't read them any more.
    expect(await database.as('authenticated', MANAGER_A, `SELECT id FROM public.guests WHERE id = '${ANA}'`)).toEqual([])
  })

  it('never deletes the login of someone who works at a restaurant', async () => {
    await exec(`UPDATE public.guests SET auth_user_id = '${MANAGER_B}' WHERE id = '${ANA}'`)
    await erase()
    expect(await rows(`SELECT id FROM public.guests WHERE id = '${ANA}'`)).toEqual([])
    expect(await rows(`SELECT p.id FROM public.profiles p JOIN auth.users u ON u.id = p.id WHERE p.id = '${MANAGER_B}'`)).toHaveLength(1)
  })

  it('removes the login of someone who only signed up for events, unless another signup or a staff profile needs it', async () => {
    const eraseSignup = () => rows(`SELECT public.erase_guest('${A}', NULL, '{}', '{}', '{${SIGNUP}}')`)
    const signUpAgain = (email: string) => `UPDATE public.event_signups SET email = '${email}' WHERE id = '${SIGNUP}'`
    const login = () => rows(`SELECT id FROM auth.users WHERE id = '${LOGIN}'`)
    await exec(`DELETE FROM public.vouchers; UPDATE public.bookings SET guest_id = NULL; DELETE FROM public.guests WHERE id = '${ANA}';
      INSERT INTO public.events (id, restaurant_id, name, kind, date, time_start, time_end, capacity) VALUES ('${id(72)}', '${B}', 'Beer', 'standalone', ${TODAY} - 5, '18:00', '22:00', 10);
      INSERT INTO public.event_signups (restaurant_id, event_id, reference, name, email, places, state, payment_method, amount_cents) VALUES ('${B}', '${id(72)}', '', 'Ana Novak', 'Ana@x.si', 1, 'confirmed', 'none', 0)`)
    await eraseSignup()
    expect(await login()).toHaveLength(1)

    await exec(`DELETE FROM public.event_signups WHERE restaurant_id = '${B}'; ${signUpAgain('ana@x.si')}`)
    await eraseSignup()
    expect(await login()).toEqual([])

    await exec(signUpAgain('b@x.si'))
    await eraseSignup()
    expect(await rows(`SELECT id FROM public.profiles WHERE id = '${MANAGER_B}'`)).toHaveLength(1)
  })

  it('removes the login and the private link of someone who only ordered a voucher', async () => {
    const eraseVoucher = () => rows(`SELECT public.erase_guest('${A}', NULL, '{}', '{${VOUCHER}}', '{}')`)
    const login = () => rows(`SELECT id FROM auth.users WHERE id = '${LOGIN}'`)
    await exec(`UPDATE public.bookings SET guest_id = NULL; DELETE FROM public.guests WHERE id = '${ANA}'`)
    const [before] = await rows('SELECT access_token FROM public.vouchers')
    await eraseVoucher()
    expect(await login()).toHaveLength(1) // the event signup still needs it
    expect((await rows('SELECT access_token FROM public.vouchers'))[0].access_token).not.toBe(before.access_token)
    await exec(`DELETE FROM public.event_signups; UPDATE public.vouchers SET buyer_email = 'Ana@x.si'`)
    await eraseVoucher()
    expect(await login()).toEqual([])
  })

  it('does nothing to records of another restaurant', async () => {
    await erase(B)
    expect(await rows(`SELECT (SELECT count(*) FROM public.guest_book)::int AS book, (SELECT count(*) FROM public.guests)::int AS guests, (SELECT count(*) FROM public.messages)::int AS messages,
      (SELECT buyer_name FROM public.vouchers) AS buyer, (SELECT name FROM public.event_signups) AS signup`)).toEqual([{ book: 1, guests: 2, messages: 5, buyer: 'Ana Novak', signup: 'Ana Novak' }])
  })

  it.each([
    ['a booking today', booking(AT_B, A, ANA, 0, 'confirmed'), 'guest_has_coming_visit'],
    ['a coming unconfirmed booking', booking(AT_B, A, ANA, 5, 'requested'), 'guest_has_coming_visit'],
    ['a coming event', `UPDATE public.events SET date = ${TODAY} + 1`, 'guest_has_coming_visit'],
    ['a place on a waiting list', `UPDATE public.events SET date = ${TODAY} + 1; UPDATE public.event_signups SET state = 'waiting'`, 'guest_has_coming_visit'],
    ['an event that ends after midnight', `UPDATE public.events SET date = ${TODAY} - 1, time_end = '01:00'`, 'guest_has_coming_visit'],
    ['an unpaid voucher order', `DELETE FROM public.vouchers; INSERT INTO public.vouchers (id, restaurant_id, type, amount, buyer_name, buyer_email) VALUES ('${VOUCHER}', '${A}', 'value', 100, 'Ana Novak', 'ana@x.si')`, 'guest_has_unpaid_voucher'],
  ])('is refused with %s, and changes nothing', async (_, change, reason) => {
    await exec(change)
    await expect(erase()).rejects.toThrow(reason)
    expect(await rows(`SELECT guest_id FROM public.bookings WHERE id = '${PAST}'`)).toEqual([{ guest_id: ANA }])
    expect(await rows('SELECT name FROM public.guest_book')).toHaveLength(1)
  })

  it('is fine once what was coming is cancelled', async () => {
    await exec(`${booking(AT_B, A, ANA, 5, 'cancelled')} UPDATE public.events SET date = ${TODAY} + 1; UPDATE public.event_signups SET state = 'cancelled'`)
    await erase()
    expect(await rows('SELECT name FROM public.guest_book')).toEqual([])
  })

  it('is only for the server', async () => {
    for (const [role, user] of [['anon', null], ['authenticated', MANAGER_A]] as const) {
      await expect(database.as(role, user, `SELECT public.erase_guest('${A}', NULL, '{}', '{}', '{}')`)).rejects.toThrow('permission denied')
    }
  })

  it('takes them off the guest list; search names their booking', async () => {
    await erase()
    const [{ data }] = await database.as<{ data: { book: unknown[]; contacts: { name: string }[] } }>('authenticated', MANAGER_A, 'SELECT public.guest_book_data() AS data')
    expect(data.book).toEqual([])
    expect(data.contacts.map(({ name }) => name)).toEqual(['Bor Kos'])
    const [{ number }] = await rows(`SELECT booking_number AS number FROM public.bookings WHERE id = '${PAST}'`)
    const found = await database.as<{ kind: string; id: string; title: string }>('authenticated', MANAGER_A, 'SELECT * FROM public.search_restaurant($1)', [number])
    expect(found.find((row) => row.id === PAST)).toMatchObject({ kind: 'booking', title: 'Erased guest' })
  })
})

describe('download', () => {
  type Export = Record<'contact_details' | 'bookings' | 'vouchers' | 'event_signups' | 'messages_sent', Record<string, unknown>[]> & { guest_book?: Record<string, unknown> }
  const download = async (user: string) =>
    (await database.as<{ data: Export }>('authenticated', user, `SELECT public.guest_export('${ENTRY}', '{${ANA}}', '{${VOUCHER}}', '{${SIGNUP}}') AS data`))[0].data

  it('has everything about the guest and nothing that is not theirs', async () => {
    await exec(booking(AT_B, B, ANA, -2))
    const data = await download(MANAGER_A)
    expect(data.guest_book).toMatchObject({ name: 'Ana Novak', notes: 'likes Teran' })
    expect(data.contact_details).toMatchObject([{ first_name: 'Ana', email: 'ana@x.si' }])
    expect(data.bookings).toMatchObject([{ notes: 'by the window', internal_notes: 'difficult', area: 'Inside' }])
    expect(data.vouchers).toMatchObject([{ code: expect.stringMatching(/^DM-/), dedication: 'Vse najboljše' }])
    expect(data.event_signups).toMatchObject([{ event: 'Wine', note: 'vegan' }])
    expect(data.messages_sent.map(({ type }) => type).sort()).toEqual(['booking_received', 'event_signed_up', 'voucher_ready'])
    expect(JSON.stringify(data)).not.toMatch(/access_token|from B|bor@x|"(restaurant_|guest_)?id"/)
  })

  it('has no column that the document leaves out', async () => {
    // Fill every column, because empty ones are not exported. The trigger keeps paid vouchers as they are.
    await exec('ALTER TABLE public.vouchers DISABLE TRIGGER guard_voucher')
    for (const table of ['guest_book', 'guests', 'bookings', 'vouchers', 'event_signups']) {
      const empty = await rows(`SELECT column_name AS name, data_type AS type FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = '${table}' AND is_nullable = 'YES' AND data_type <> 'uuid' AND is_generated = 'NEVER'`)
      const value: Record<string, string> = { date: `'2026-01-01'`, 'timestamp with time zone': 'now()', 'time without time zone': `'18:00'`, jsonb: `'{}'`, ARRAY: `'{x}'`, text: `'12345678'`, boolean: 'true' }
      for (const { name, type } of empty) await exec(`UPDATE public.${table} SET ${name} = coalesce(${name}, ${value[type as string] ?? 1})`).catch(() => exec(`UPDATE public.${table} SET ${name} = 'sl' WHERE ${name} IS NULL`))
    }
    await exec('ALTER TABLE public.vouchers ENABLE TRIGGER guard_voucher')
    const data = await download(MANAGER_A)
    expect(Object.keys(data.bookings[0]).length).toBeGreaterThan(20)
    expect(forgottenColumns(data as unknown as GuestExport)).toEqual([])
  })

  it('gives other restaurants, guests and strangers nothing', async () => {
    const nothing = { contact_details: [], bookings: [], vouchers: [], voucher_drafts: [], event_signups: [], messages_sent: [] }
    expect(await download(MANAGER_B)).toEqual(nothing)
    expect(await download(LOGIN)).toEqual(nothing)
    await expect(database.as('anon', null, `SELECT public.guest_export(NULL, '{}', '{}', '{}')`)).rejects.toThrow('permission denied')
  })
})

it('clears notes and allergies 30 days after the visit, not sooner, and keeps the guest book', async () => {
  const note = async () => (await rows('SELECT note FROM public.event_signups'))[0].note
  await exec(`${booking(id(44), A, ANA, -30)} ${booking(id(45), A, ANA, -29)} UPDATE public.events SET date = ${TODAY} - 29; SELECT public.clear_old_guest_notes()`)
  expect(await rows(`SELECT notes, internal_notes, allergens, allergy_note, occasion, guest_id FROM public.bookings WHERE id IN ('${id(44)}', '${id(45)}') ORDER BY id`)).toEqual([
    { notes: null, internal_notes: null, allergens: null, allergy_note: null, occasion: null, guest_id: ANA },
    { notes: 'by the window', internal_notes: 'difficult', allergens: ['gluten'], allergy_note: 'nuts', occasion: 'birthday', guest_id: ANA },
  ])
  expect(await note()).toBe('vegan')
  await exec(`UPDATE public.events SET date = ${TODAY} - 30; SELECT public.clear_old_guest_notes()`)
  expect(await note()).toBeNull()
  expect(await rows('SELECT notes FROM public.guest_book')).toEqual([{ notes: 'likes Teran' }])
})

describe('vouchers staff have begun', () => {
  const DRAFT = id(901), OTHER = id(902), AT_B_DRAFT = id(903)
  const drafts = async () => (await rows('SELECT id FROM public.voucher_drafts ORDER BY id')).map((row) => row.id)
  const begin = () => exec(`INSERT INTO public.voucher_drafts (id, restaurant_id, draft) VALUES
    ('${DRAFT}', '${A}', '{"name": "Ana", "email": " ANA@x.si", "note": "for her mother"}'), ('${OTHER}', '${A}', '{"name": "Bor", "email": "bor@x.si"}'), ('${AT_B_DRAFT}', '${B}', '{"email": "ana@x.si"}')`)

  it('are in the download and go with the guest, only at this restaurant', async () => {
    await begin()
    const [{ data }] = await database.as<{ data: { voucher_drafts: unknown[] } }>('authenticated', MANAGER_A, `SELECT public.guest_export('${ENTRY}', '{${ANA}}', '{${VOUCHER}}', '{${SIGNUP}}') AS data`)
    expect(data.voucher_drafts).toMatchObject([{ name: 'Ana', note: 'for her mother' }])
    await erase()
    expect(await drafts()).toEqual([OTHER, AT_B_DRAFT])
  })
  it('are read by their own managers and written by nobody but the server', async () => {
    await begin()
    expect(await database.as('authenticated', MANAGER_A, 'SELECT id FROM public.voucher_drafts ORDER BY id')).toEqual([{ id: DRAFT }, { id: OTHER }])
    await expect(database.as('authenticated', MANAGER_A, 'DELETE FROM public.voucher_drafts')).rejects.toThrow('permission denied')
    await expect(database.as('anon', null, 'SELECT id FROM public.voucher_drafts')).rejects.toThrow('permission denied')
  })
  it('go after 30 days without a change', async () => {
    await begin()
    await exec(`UPDATE public.voucher_drafts SET updated_at = now() - interval '31 days' WHERE id = '${DRAFT}'; SELECT public.delete_old_voucher_drafts()`)
    expect(await drafts()).toEqual([OTHER, AT_B_DRAFT])
  })
})
