import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'

const A = '00000000-0000-0000-0000-00000000000a'
const B = '00000000-0000-0000-0000-00000000000b'
const MANAGER_A = '00000000-0000-0000-0000-0000000000a1'
const GUEST = '00000000-0000-0000-0000-0000000000f1'
const db = new PGlite()

async function as(role: string, user: string | null, sql: string) {
  await db.exec(`SET ROLE ${role}; SELECT set_config('test.uid', '${user ?? ''}', false);`)
  try {
    return (await db.query(sql)).rows
  } finally {
    await db.exec('RESET ROLE')
  }
}

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
    CREATE TABLE public.restaurants (id uuid PRIMARY KEY);
    CREATE TABLE public.profiles (id uuid PRIMARY KEY, restaurant_id uuid);
    CREATE TABLE public.bookings (id uuid PRIMARY KEY);
    CREATE TABLE public.vouchers (id uuid PRIMARY KEY);
    GRANT SELECT ON public.profiles TO authenticated;
    INSERT INTO public.restaurants VALUES ('${A}'), ('${B}');
    INSERT INTO public.profiles VALUES ('${MANAGER_A}', '${A}');
    INSERT INTO public.vouchers VALUES ('${A}');
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
  `)
  await db.exec(readFileSync(new URL('../migrations/20261206221354_messages.sql', import.meta.url), 'utf8'))
  await as('service_role', null, `INSERT INTO public.messages (restaurant_id, audience, type, recipient, language, voucher_id)
    VALUES ('${A}', 'guest', 'x', 'a@x.si', 'sl', '${A}'), ('${B}', 'guest', 'x', 'b@x.si', 'sl', NULL)`)
}, 30_000)

describe('messages log', () => {
  it('shows a manager only their own restaurant', async () => {
    expect(await as('authenticated', MANAGER_A, 'SELECT recipient FROM public.messages')).toEqual([{ recipient: 'a@x.si' }])
  })

  it('shows nothing to a signed-in guest and refuses the public key', async () => {
    expect(await as('authenticated', GUEST, 'SELECT * FROM public.messages')).toEqual([])
    await expect(as('anon', null, 'SELECT * FROM public.messages')).rejects.toThrow('permission denied')
  })

  it('can be changed only by the server', async () => {
    await expect(as('authenticated', MANAGER_A, 'DELETE FROM public.messages')).rejects.toThrow('permission denied')
    await expect(as('authenticated', MANAGER_A, `UPDATE public.messages SET status = 'sent'`)).rejects.toThrow('permission denied')
  })

  it('goes away with its voucher', async () => {
    await db.exec(`DELETE FROM public.vouchers WHERE id = '${A}'`)
    expect((await db.query('SELECT recipient FROM public.messages')).rows).toEqual([{ recipient: 'b@x.si' }])
  })
})
