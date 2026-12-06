import { Resend } from 'resend'
import { escapeHtml } from '@/lib/escape-html'
import { formatDate } from '@/lib/dates'
import { EMAIL_TEXTS } from '@/lib/i18n/emails'
import { formatMoney, LOCALES, type Language } from '@/lib/i18n/languages'
import { VOUCHER_TEXTS } from '@/lib/i18n/vouchers'
import type { Payee } from '@/lib/payments/bank-transfer'
import { formatIban } from '@/lib/payments/iban'

const resend = new Resend(process.env.RESEND_API_KEY!)

// ─── Voucher order confirmation ───────────────────────────────────────────────

export type VoucherOrderConfirmationData = {
  to: string
  buyerName: string
  restaurantName: string
  code: string
  language: Language
  /** What was bought and how it is delivered, in that language. */
  item: string
  delivery: string
  /** null = bank transfer is not set up, so the email promises instructions instead. */
  payee: Payee | null
  reference: string
  currency?: string
  amount?: number | null
}

export async function sendVoucherOrderConfirmation(data: VoucherOrderConfirmationData) {
  const { to, buyerName, restaurantName, code, language, item, delivery, payee, reference, currency = 'EUR', amount } = data
  const t = EMAIL_TEXTS[language]
  const bank = VOUCHER_TEXTS[language]

  // HTML-safe copies of every value that goes into the HTML body.
  const h = {
    to: escapeHtml(to),
    buyerName: escapeHtml(buyerName),
    restaurantName: escapeHtml(restaurantName),
    code: escapeHtml(code),
    item: escapeHtml(item),
    delivery: escapeHtml(delivery),
    payee: payee ? escapeHtml(`${payee.name}, ${payee.street}, ${payee.postalCity}`) : '',
    iban: payee ? escapeHtml(formatIban(payee.iban)) : '',
    reference: escapeHtml(reference),
    amount: amount ? escapeHtml(formatMoney(amount, currency, language)) : '',
  }

  const bankSection = payee ? `
    <div style="background:#faf9f6;border:1px solid #e8e4dc;border-radius:8px;padding:20px;margin:24px 0;">
      <p style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.1em;color:#7a7060;margin:0 0 12px 0;">${t.bank_title}</p>
      <table style="width:100%;border-collapse:collapse;">
        ${h.amount ? `<tr><td style="padding:4px 0;color:#7a7060;font-size:13px;width:130px;">${bank.bank_amount}</td><td style="padding:4px 0;font-size:13px;font-weight:600;">${h.amount}</td></tr>` : ''}
        <tr><td style="padding:4px 0;color:#7a7060;font-size:13px;">${bank.bank_payee}</td><td style="padding:4px 0;font-size:13px;font-weight:500;">${h.payee}</td></tr>
        <tr><td style="padding:4px 0;color:#7a7060;font-size:13px;">IBAN</td><td style="padding:4px 0;font-size:13px;font-family:monospace;">${h.iban}</td></tr>
        <tr><td style="padding:4px 0;color:#7a7060;font-size:13px;">${bank.bank_reference}</td><td style="padding:4px 0;font-size:13px;font-family:monospace;font-weight:600;">${h.reference}</td></tr>
      </table>
      <p style="color:#a09880;font-size:11px;margin:12px 0 0 0;">${t.bank_after}</p>
    </div>
  ` : `
    <div style="background:#fff8e8;border:1px solid #f0d88a;border-radius:8px;padding:16px;margin:24px 0;">
      <p style="color:#7a5c00;font-size:13px;margin:0;">${t.bank_later(`<strong>${h.to}</strong>`)}</p>
    </div>
  `

  await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL!,
    to,
    subject: t.order_subject(restaurantName),
    html: `
      <div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#1a1a18;">
        <div style="background:#1a1a18;padding:28px 32px;text-align:center;border-radius:12px 12px 0 0;">
          <p style="color:#c9a96e;font-size:10px;letter-spacing:0.3em;text-transform:uppercase;margin:0 0 6px 0;">${t.voucher}</p>
          <p style="color:#f5f0e8;font-size:20px;font-weight:normal;margin:0;">${t.order_title}</p>
        </div>
        <div style="background:white;padding:28px 32px;border-radius:0 0 12px 12px;border:1px solid #e8e4dc;border-top:none;">
          <p style="font-size:15px;margin:0 0 4px 0;">${t.hello(h.buyerName)}</p>
          <p style="color:#7a7060;font-size:13px;margin:0 0 24px 0;">${t.order_intro}</p>
          <div style="background:#1a1a18;border-radius:10px;padding:20px;text-align:center;margin:0 0 24px 0;">
            <p style="color:#c9a96e;font-size:10px;letter-spacing:0.2em;text-transform:uppercase;margin:0 0 8px 0;">${t.voucher_number}</p>
            <p style="color:#c9a96e;font-size:26px;font-weight:bold;font-family:monospace;margin:0;">${h.code}</p>
          </div>
          <table style="width:100%;border-collapse:collapse;margin:0 0 0 0;">
            <tr>
              <td style="padding:8px 0;color:#7a7060;font-size:13px;width:100px;border-bottom:1px solid #e8e4dc;">${t.order_item}</td>
              <td style="padding:8px 0;font-weight:500;font-size:13px;border-bottom:1px solid #e8e4dc;">${h.item}</td>
            </tr>
            <tr>
              <td style="padding:8px 0;color:#7a7060;font-size:13px;">${t.order_delivery}</td>
              <td style="padding:8px 0;font-weight:500;font-size:13px;">${h.delivery}</td>
            </tr>
          </table>
          ${bankSection}
          <hr style="border:none;border-top:1px solid #e8e4dc;margin:24px 0;" />
          <p style="color:#a09880;font-size:12px;margin:0;">${t.questions}<br>${h.restaurantName}</p>
        </div>
      </div>
    `,
  })
}

// ─── Voucher activation (voucher ready) ───────────────────────────────────────

export type VoucherActivationData = {
  to: string
  buyerName: string
  recipientName?: string | null
  restaurantName: string
  code: string
  language: Language
  item: string
  expiresAt: string
  dedication?: string | null
  deliveryType: 'digital' | 'print' | 'physical'
  deliveryAddress?: { street?: string; city?: string; postal_code?: string; country?: string } | null
}

export async function sendVoucherActivation(data: VoucherActivationData) {
  const { to, buyerName, recipientName, restaurantName, code, language, item, expiresAt, dedication, deliveryType, deliveryAddress } = data
  const t = EMAIL_TEXTS[language]
  const displayName = recipientName && recipientName !== buyerName ? recipientName : buyerName

  // HTML-safe copies of every value that goes into the HTML body.
  const h = {
    displayName: escapeHtml(displayName),
    buyerName: escapeHtml(buyerName),
    restaurantName: escapeHtml(restaurantName),
    code: escapeHtml(code),
    item: escapeHtml(item),
    expiresAt: escapeHtml(expiresAt),
    dedication: escapeHtml(dedication),
  }

  const dedicationSection = dedication ? `
    <div style="border-top:1px solid #3a3530;margin-top:24px;padding-top:20px;">
      <p style="color:#f5f0e8;font-style:italic;font-size:13px;margin:0 0 8px 0;">"${h.dedication}"</p>
      <p style="color:#7a7060;font-size:12px;margin:0;">— ${h.buyerName}</p>
    </div>
  ` : ''

  let subject: string
  let bodyText: string
  let extraSection = ''

  if (deliveryType === 'physical') {
    const addrLine = deliveryAddress
      ? [deliveryAddress.street, deliveryAddress.city, deliveryAddress.postal_code, deliveryAddress.country].filter(Boolean).join(', ')
      : null
    subject = t.post_subject(restaurantName)
    bodyText = t.post_body
    if (addrLine) {
      extraSection = `<p style="color:#1a1a18;font-size:13px;font-weight:500;margin:4px 0 16px 0;">${escapeHtml(addrLine)}</p>`
    }
  } else if (deliveryType === 'print') {
    subject = t.print_subject(restaurantName)
    bodyText = t.print_body
    extraSection = `
      <div style="background:#faf9f6;border:1px solid #e8e4dc;border-radius:6px;padding:12px 16px;margin:16px 0 0 0;">
        <p style="color:#7a7060;font-size:12px;margin:0;">
          ${t.print_how}
        </p>
      </div>
    `
  } else {
    subject = t.ready_subject(restaurantName)
    bodyText = t.ready_body
  }

  await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL!,
    to,
    subject,
    html: `
      <div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#1a1a18;">
        <div style="background:#1a1a18;padding:36px 32px;text-align:center;border-radius:12px 12px 0 0;">
          <p style="color:#c9a96e;font-size:10px;letter-spacing:0.3em;text-transform:uppercase;margin:0 0 6px 0;">${t.voucher}</p>
          <p style="color:#f5f0e8;font-size:20px;font-weight:normal;margin:0 0 24px 0;">${h.restaurantName}</p>
          <div style="border:1px solid #c9a96e;border-radius:8px;padding:16px 32px;margin:0 auto 20px auto;max-width:260px;">
            <p style="color:#a09880;font-size:9px;letter-spacing:0.2em;text-transform:uppercase;margin:0 0 6px 0;">${t.voucher_number}</p>
            <p style="color:#c9a96e;font-size:26px;font-family:monospace;font-weight:bold;margin:0;letter-spacing:0.05em;">${h.code}</p>
          </div>
          <p style="color:#f5f0e8;font-size:14px;margin:0 0 6px 0;">${h.item}</p>
          <p style="color:#7a7060;font-size:12px;margin:0;">${t.valid_until(h.expiresAt)}</p>
          ${dedicationSection}
        </div>
        <div style="background:white;padding:28px 32px;border-radius:0 0 12px 12px;border:1px solid #e8e4dc;border-top:none;">
          <p style="font-size:15px;margin:0 0 8px 0;">${t.hello(h.displayName)}</p>
          <p style="color:#7a7060;font-size:13px;margin:0 0 0 0;">${bodyText}</p>
          ${extraSection}
          <p style="color:#a09880;font-size:12px;margin:20px 0 0 0;">${t.welcome}</p>
        </div>
      </div>
    `,
  })
}

// ─── Booking request received ─────────────────────────────────────────────────

export type BookingReceivedData = {
  to: string
  language: Language
  firstName: string
  restaurantName: string
  /** 'YYYY-MM-DD' */
  date: string
  slot: string
  partySize: number
  bookingNumber: string | number
}

/** Sent right after an online booking. The restaurant has not confirmed anything yet, so neither does this. */
export async function sendBookingReceived(data: BookingReceivedData) {
  const { to, language, firstName, restaurantName, date, slot, partySize, bookingNumber } = data
  const t = EMAIL_TEXTS[language]

  const rows = [
    [t.date, formatDate(date, LOCALES[language], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })],
    [t.time, slot],
    [t.guests, String(partySize)],
    [t.reference, `#${bookingNumber}`],
  ]

  await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL!,
    to,
    subject: t.booking_subject(restaurantName),
    text: [
      t.hello(firstName),
      '',
      t.booking_intro,
      '',
      ...rows.map(([label, value]) => `${label}: ${value}`),
      '',
      t.booking_not_confirmed,
      '',
      restaurantName,
    ].join('\n'),
    html: `
      <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; color: #1a1a18;">
        <h2 style="font-size: 20px; margin-bottom: 4px;">${t.booking_title}</h2>
        <p style="color: #7a7060; margin-top: 0;">${escapeHtml(restaurantName)}</p>
        <hr style="border: none; border-top: 1px solid #e8e4dc; margin: 24px 0;" />
        <p>${t.hello(escapeHtml(firstName))}</p>
        <p>${t.booking_intro}</p>
        <table style="width: 100%; border-collapse: collapse; margin: 24px 0;">
          ${rows.map(([label, value]) => `<tr>
            <td style="padding: 8px 16px 8px 0; color: #7a7060; white-space: nowrap;">${label}</td>
            <td style="padding: 8px 0; font-weight: 500; width: 100%;">${escapeHtml(value)}</td>
          </tr>`).join('')}
        </table>
        <hr style="border: none; border-top: 1px solid #e8e4dc; margin: 24px 0;" />
        <p style="color: #7a7060; font-size: 14px;">${t.booking_not_confirmed}</p>
      </div>
    `,
  })
}
