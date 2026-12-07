import { readOpenLink, type OpenLinkParams } from '@/lib/open-link'
import { requireModule } from '@/lib/require-module'
import { BUSINESS_COLUMNS, getPayee } from '@/lib/payments/bank-transfer'
import { getVouchers } from '@/services/manager/vouchers/queries'
import VouchersShell from '@/components/manager/vouchers/VouchersShell'

export default async function VouchersPage({ searchParams }: { searchParams: OpenLinkParams }) {
  const { supabase, restaurantId } = await requireModule('vouchers')
  const { openId, key } = await readOpenLink(searchParams)
  const [vouchers, { data: restaurant }] = await Promise.all([
    getVouchers(supabase, restaurantId),
    supabase
      .from('restaurants')
      .select(`${BUSINESS_COLUMNS}, vouchers_enabled` as const)
      .eq('id', restaurantId)
      .single(),
  ])
  const r = restaurant

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <VouchersShell
        key={key}
        openId={openId}
        initialVouchers={vouchers}
        restaurantId={restaurantId}
        payee={getPayee(r)}
        vouchersEnabled={r?.vouchers_enabled ?? false}
      />
    </div>
  )
}
