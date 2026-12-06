import { requireModule } from '@/lib/require-module'
import { BUSINESS_COLUMNS, getPayee } from '@/lib/payments/bank-transfer'
import { getVouchers } from '@/services/manager/vouchers/queries'
import VouchersShell from '@/components/manager/vouchers/VouchersShell'

export default async function VouchersPage() {
  const { supabase, restaurantId } = await requireModule('vouchers')
  const [vouchers, { data: restaurant }] = await Promise.all([
    getVouchers(supabase, restaurantId),
    supabase
      .from('restaurants')
      .select(`${BUSINESS_COLUMNS}, currency, vouchers_enabled` as const)
      .eq('id', restaurantId)
      .single(),
  ])
  const r = restaurant

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <VouchersShell
        initialVouchers={vouchers}
        restaurantId={restaurantId}
        payee={getPayee(r)}
        currency={r?.currency ?? 'EUR'}
        vouchersEnabled={r?.vouchers_enabled ?? false}
      />
    </div>
  )
}
