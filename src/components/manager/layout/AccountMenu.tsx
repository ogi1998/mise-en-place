import { useRouter } from 'next/navigation'
import { LogOut, User } from 'lucide-react'
import Button from '@/components/ui/Button'
import { useAuthStore } from '@/store/authStore'
import { railItemClass } from './rail-item-class'

const POPOVER_ID = 'account-menu'

export default function AccountMenu({ expanded, labelClass }: { expanded: boolean; labelClass: string }) {
  const { profile, restaurant, signOut } = useAuthStore()
  const router = useRouter()
  const name = [profile?.first_name, profile?.last_name].filter(Boolean).join(' ')

  async function handleSignOut() {
    await signOut()
    router.push('/login')
  }

  return (
    <>
      <button type="button" popoverTarget={POPOVER_ID} aria-label="Account" title="Account" className={railItemClass(expanded)}>
        <User size={20} className="shrink-0" aria-hidden />
        <span className={labelClass}>Account</span>
      </button>
      {/* Native popover: it closes on Esc or a click outside, and the scrolling phone menu can't clip it. */}
      <div
        id={POPOVER_ID}
        popover="auto"
        className="fixed inset-auto top-14 right-3 m-0 w-60 rounded-card border border-line bg-panel p-4 text-ink shadow-xl md:top-auto md:right-auto md:bottom-16 md:left-3"
      >
        <p className="truncate text-ui font-semibold">{name || profile?.email}</p>
        <p className="truncate text-label text-muted">{restaurant?.name}</p>
        <Button onClick={handleSignOut} className="mt-3 w-full"><LogOut size={16} aria-hidden /> Sign out</Button>
      </div>
    </>
  )
}
