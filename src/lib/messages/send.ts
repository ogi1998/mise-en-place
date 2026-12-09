import 'server-only'
import { Resend } from 'resend'
import { dayStart, today } from '@/lib/dates'
import type { Language } from '@/lib/i18n/languages'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { renderEmail, type EmailContent } from './layout'

/** Guest messages one address can get per Ljubljana day, from all restaurants and forms together. */
export const DAILY_LIMIT = 10

export type MessageType =
  | 'booking_received' | 'booking_confirmed' | 'booking_declined' | 'booking_cancelled' | 'booking_moved' | 'booking_payment' | 'booking_unpaid' | 'voucher_ordered' | 'voucher_ready' | 'voucher_unpaid'
  | 'event_place_held' | 'event_signed_up' | 'event_waiting' | 'event_cancelled' | 'event_payment_too_late'
  | 'owner_new_booking' | 'owner_booking_cancelled' | 'owner_booking_unpaid' | 'owner_voucher_ordered' | 'owner_voucher_paid' | 'owner_voucher_unpaid'
  | 'owner_event_signup' | 'owner_event_place_free' | 'owner_event_payment_too_late' | 'owner_event_not_informed'

type Message = {
  restaurant: { id: string; name: string; email: string | null }
  audience: 'guest' | 'owner'
  type: MessageType
  to: string
  language: Language
  content: EmailContent
  /** Where a reply goes. Guest messages: always the restaurant. */
  replyTo?: string | null
  bookingId?: string
  voucherId?: string
  signupId?: string
}

/** 'Test "Gostilna"' + 'Name <mail@x.si>' → 'Test Gostilna <mail@x.si>' */
export function senderFor(restaurantName: string, configured: string): string {
  const address = configured.match(/<([^>]+)>/)?.[1] ?? configured.trim()
  const name = restaurantName.replace(/["<>,;:@\\\r\n]/g, ' ').replace(/\s+/g, ' ').trim()
  return name ? `${name} <${address}>` : address
}

/**
 * The only place that sends email. Writes the log first, holds the message back over the daily limit, and records
 * whether it went out. Never throws: a booking or order must not fail because of its email.
 */
export async function sendMessage(message: Message): Promise<'sent' | 'failed' | 'held'> {
  const { restaurant, audience, type, language, content, bookingId, voucherId, signupId } = message
  const recipient = message.to.trim().toLowerCase()
  const supabase = createAdminSupabaseClient()

  const { data: entry, error: logError } = await supabase
    .from('messages')
    .insert({ restaurant_id: restaurant.id, audience, type, recipient, language, booking_id: bookingId, voucher_id: voucherId, signup_id: signupId })
    .select('id')
    .single()
  if (logError || !entry) {
    console.error(`[messages] ${type}: could not write the log, not sent`, logError)
    return 'failed'
  }

  const finish = async (status: 'sent' | 'failed' | 'held', details: { provider_id?: string; error?: string } = {}) => {
    const { error } = await supabase
      .from('messages')
      .update({ status, ...details, sent_at: status === 'sent' ? new Date().toISOString() : null })
      .eq('id', entry.id)
    if (error) console.error(`[messages] ${type}: could not update the log`, error)
    if (status !== 'sent') console.error(`[messages] ${type} ${status}`, details.error ?? '')
    return status
  }

  if (audience === 'guest') {
    // Counted after our own row is in the log, so simultaneous requests can't slip past the limit together.
    const { count, error } = await supabase
      .from('messages')
      .select('id', { count: 'exact', head: true })
      .eq('recipient', recipient)
      .eq('audience', 'guest')
      .in('status', ['sending', 'sent'])
      .gte('created_at', dayStart(today()).toISOString())
    if (error || count === null) return finish('failed', { error: `limit check: ${error?.message ?? 'no count'}` })
    if (count > DAILY_LIMIT) return finish('held', { error: `more than ${DAILY_LIMIT} messages today` })
  }

  try {
    const resend = new Resend(process.env.RESEND_API_KEY)
    // Resend reports problems in `error`; it only throws when the network fails.
    const { data, error } = await resend.emails.send(
      {
        from: senderFor(restaurant.name, process.env.RESEND_FROM_EMAIL ?? ''),
        to: recipient,
        replyTo: (audience === 'guest' ? restaurant.email : message.replyTo) || undefined,
        subject: content.subject.replace(/\s+/g, ' '),
        ...renderEmail(content, restaurant.name, language),
      },
      { idempotencyKey: entry.id },
    )
    return error ? finish('failed', { error: `${error.name}: ${error.message}` }) : finish('sent', { provider_id: data?.id })
  } catch (error) {
    return finish('failed', { error: error instanceof Error ? error.message : String(error) })
  }
}
