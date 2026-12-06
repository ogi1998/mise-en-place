import { notFound } from 'next/navigation'
import UiKit from '@/components/manager/ui-kit/UiKit'

/** Every shared component on one page, to check them in light and dark. Development only. */
export default function UiKitPage() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <UiKit />
}
