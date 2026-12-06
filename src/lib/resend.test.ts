import { beforeEach, describe, expect, it, vi } from 'vitest'
import { sendVoucherOrderConfirmation } from './resend'

const send = vi.hoisted(() => vi.fn())
vi.mock('resend', () => ({ Resend: class { emails = { send } } }))

const ORDER = {
  to: 'guest@example.com',
  buyerName: 'Žiga',
  restaurantName: 'Test',
  code: '#014-2026',
  typeLabel: 'Value Voucher',
  deliveryLabel: 'Digital',
  reference: 'SI00 014-2026',
  amount: 12.5,
}

describe('voucher order email', () => {
  beforeEach(() => send.mockReset())

  it('has the bank details when bank transfer is ready', async () => {
    await sendVoucherOrderConfirmation({
      ...ORDER,
      payee: { name: 'A & B d.o.o.', street: 'Lepa cesta 15', postalCity: '3698 Loški Potok', iban: 'SI56051008010486080', bankName: null, purposeCode: 'OTHR' },
    })
    const { html } = send.mock.calls[0][0]
    expect(html).toContain('A &amp; B d.o.o., Lepa cesta 15, 3698 Loški Potok')
    expect(html).toContain('SI56 0510 0801 0486 080')
    expect(html).toContain('SI00 014-2026')
    expect(html).toContain('€12.50')
  })

  it('promises instructions instead when it is not', async () => {
    await sendVoucherOrderConfirmation({ ...ORDER, payee: null })
    const { html } = send.mock.calls[0][0]
    expect(html).not.toContain('IBAN')
    expect(html).toContain('with payment instructions shortly')
  })
})
