import { NextRequest, NextResponse } from 'next/server'
import { getApiManager } from '@/lib/manager-api'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { voucherSettingsSchema } from '@/schemas/manager/settings/vouchers'
import { getVoucherNumbers } from '@/services/vouchers/settings'

/** Saves all voucher settings together. New prices count for new orders only. Answers with the numbers as they are now. */
export async function PUT(request: NextRequest) {
  const manager = await getApiManager('vouchers')
  if (manager.response) return manager.response
  const parsed = voucherSettingsSchema.safeParse(await request.json().catch(() => null))
  // The form says what is wrong before it sends anything.
  if (!parsed.success) return NextResponse.json({ error: 'Some of the settings are not valid.' }, { status: 400 })

  const { enabled, first_number, ...settings } = parsed.data
  const { error } = await createAdminSupabaseClient().rpc('save_voucher_settings', {
    p_restaurant_id: manager.restaurantId,
    p_enabled: enabled,
    p_settings: settings,
    // The generated types don't know that null is allowed.
    p_first_number: first_number as number,
  })
  if (error?.message === 'voucher_numbers_in_use') {
    return NextResponse.json({ error: 'A voucher has already been issued, so the first number can’t change any more. Reload the page to see it.' }, { status: 409 })
  }
  const numbers = error ? null : await getVoucherNumbers(manager.restaurantId)
  if (error) console.error('[manager/voucher-settings PUT]', error)
  return numbers ? NextResponse.json(numbers) : NextResponse.json({ error: 'Not saved. Please try again.' }, { status: 500 })
}
