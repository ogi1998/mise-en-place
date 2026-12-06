import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DAILY_LIMIT, senderFor, sendMessage } from './send'

const mocks = vi.hoisted(() => ({ send: vi.fn(), count: 1 as number | null, insertError: null as object | null, updates: [] as Record<string, unknown>[], inserted: [] as Record<string, unknown>[] }))

vi.mock('server-only', () => ({}))
vi.mock('resend', () => ({ Resend: class { emails = { send: mocks.send } } }))
vi.mock('@/lib/supabase-admin', () => ({
  createAdminSupabaseClient: () => ({
    from: () => ({
      insert: (row: Record<string, unknown>) => {
        mocks.inserted.push(row)
        return { select: () => ({ single: async () => ({ data: mocks.insertError ? null : { id: 'log-1' }, error: mocks.insertError }) }) }
      },
      update: (row: Record<string, unknown>) => {
        mocks.updates.push(row)
        return { eq: async () => ({ error: null }) }
      },
      select: () => {
        const query = { eq: () => query, in: () => query, gte: async () => ({ count: mocks.count, error: null }) }
        return query
      },
    }),
  }),
}))

const MESSAGE: Parameters<typeof sendMessage>[0] = {
  restaurant: { id: 'r', name: 'Test', email: 'info@test.si' },
  audience: 'guest', type: 'booking_received', to: ' Ana@Example.com ', language: 'sl',
  content: { subject: 'S', title: 'T', intro: 'I', rows: [] },
}

beforeEach(() => {
  mocks.send.mockReset().mockResolvedValue({ data: { id: 'mail-1' }, error: null })
  Object.assign(mocks, { count: 1, insertError: null, updates: [], inserted: [] })
  vi.stubEnv('RESEND_FROM_EMAIL', 'App <app@mail.si>')
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('sendMessage', () => {
  it('sends from the restaurant, replies go to it, and logs the result', async () => {
    expect(await sendMessage(MESSAGE)).toBe('sent')
    expect(mocks.send.mock.calls[0][0]).toMatchObject({ from: 'Test <app@mail.si>', to: 'ana@example.com', replyTo: 'info@test.si' })
    expect(mocks.inserted[0]).toMatchObject({ recipient: 'ana@example.com', type: 'booking_received' })
    expect(mocks.updates).toMatchObject([{ status: 'sent', provider_id: 'mail-1' }])
  })

  it('allows the last message of the day and holds the next one', async () => {
    mocks.count = DAILY_LIMIT
    expect(await sendMessage(MESSAGE)).toBe('sent')
    mocks.count = DAILY_LIMIT + 1
    expect(await sendMessage(MESSAGE)).toBe('held')
    expect(mocks.send).toHaveBeenCalledTimes(1)
  })

  it('does not limit notices to the restaurant', async () => {
    mocks.count = DAILY_LIMIT + 50
    expect(await sendMessage({ ...MESSAGE, audience: 'owner', type: 'owner_new_booking', replyTo: 'ana@example.com' })).toBe('sent')
    expect(mocks.send.mock.calls[0][0]).toMatchObject({ replyTo: 'ana@example.com' })
  })

  it('logs a refusal and a network error instead of throwing', async () => {
    mocks.send.mockResolvedValueOnce({ data: null, error: { name: 'validation_error', message: 'bad' } })
    expect(await sendMessage(MESSAGE)).toBe('failed')
    mocks.send.mockRejectedValueOnce(new Error('offline'))
    expect(await sendMessage(MESSAGE)).toBe('failed')
    expect(mocks.updates).toMatchObject([{ status: 'failed', error: 'validation_error: bad' }, { status: 'failed', error: 'offline' }])
  })

  it('sends nothing that cannot be logged', async () => {
    mocks.insertError = { message: 'db down' }
    expect(await sendMessage(MESSAGE)).toBe('failed')
    expect(mocks.send).not.toHaveBeenCalled()
  })
})

describe('senderFor', () => {
  it('uses the restaurant name with the configured address', () => {
    expect(senderFor('Gostilna "Pri <Ančki>"', 'app@mail.si')).toBe('Gostilna Pri Ančki <app@mail.si>')
    expect(senderFor('', 'App <app@mail.si>')).toBe('app@mail.si')
  })
})
