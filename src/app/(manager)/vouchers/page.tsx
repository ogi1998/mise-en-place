import VouchersShell from '@/components/manager/vouchers/VouchersShell'
import { today } from '@/lib/dates'
import { readOpenLink, type OpenLinkParams } from '@/lib/open-link'
import { BUSINESS_COLUMNS, getPayee } from '@/lib/payments/bank-transfer'
import { requireModule } from '@/lib/require-module'
import { VOUCHER_DEFAULTS } from '@/lib/voucher-settings'
import { staffOffer } from '@/services/manager/vouchers/draft'
import { getDrafts, getVouchers } from '@/services/manager/vouchers/queries'
import { getVoucherNumbers, getVoucherSettings } from '@/services/vouchers/settings'

export default async function VouchersPage({ searchParams }: { searchParams: OpenLinkParams }) {
  const { supabase, restaurantId } = await requireModule('vouchers')
  const { openId, key } = await readOpenLink(searchParams)
  const [vouchers, { data: restaurant }, settings, numbers] = await Promise.all([
    getVouchers(supabase, restaurantId),
    supabase.from('restaurants').select(`${BUSINESS_COLUMNS}, vouchers_enabled` as const).eq('id', restaurantId).single(),
    getVoucherSettings(restaurantId),
    getVoucherNumbers(restaurantId),
  ])
  const offer = staffOffer(settings ?? VOUCHER_DEFAULTS)
  const drafts = await getDrafts(supabase, restaurantId, offer, today())
  if (!vouchers) return <p role="alert" className="text-ui text-risk">Vouchers could not be loaded. Please reload the page.</p>

  return (
    <VouchersShell
      key={key}
      openId={openId}
      vouchers={vouchers}
      drafts={drafts}
      offer={offer}
      today={today()}
      nextNumber={numbers?.next ?? null}
      needsFirstNumber={!!numbers && !numbers.next}
      needsBankDetails={!!restaurant && !getPayee(restaurant)}
      isOnline={restaurant?.vouchers_enabled ?? false}
      isPractice={!!settings?.practice}
    />
  )
}
