'use client'

import { useSyncExternalStore } from 'react'
import { Copy, ExternalLink } from 'lucide-react'
import HeaderActions from '@/components/manager/layout/HeaderActions'
import Button from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'

const publicPath = (slug: string) => `/r/${slug}`
const openPublicPage = (slug: string) => window.open(publicPath(slug), '_blank', 'noopener')

const noChanges = () => () => {}

/** Home: opens the restaurant's public page from the page header. */
export function PublicPageAction({ slug }: { slug: string }) {
  return (
    <HeaderActions>
      <Button onClick={() => openPublicPage(slug)}><ExternalLink size={16} aria-hidden /> View public page</Button>
    </HeaderActions>
  )
}

/** Settings › Guest pages: the address of the public page, to open or copy. */
export function PublicPageBlock({ slug }: { slug: string }) {
  const toast = useToast()
  // Only the browser knows the site's address; the server renders the path alone.
  const origin = useSyncExternalStore(noChanges, () => window.location.origin, () => '')
  const address = `${origin}${publicPath(slug)}`

  async function copy() {
    const copied = await navigator.clipboard.writeText(address).then(() => true, () => false)
    toast({ message: copied ? 'Link copied.' : 'Not copied. Please select the address and copy it yourself.' })
  }

  return (
    <section aria-labelledby="public-page" className="rounded-card border border-line bg-panel p-5">
      <h2 id="public-page" className="text-title font-semibold text-ink">Your public page</h2>
      <p className="mt-0.5 text-label text-quiet">Where guests see your events, book a table and order vouchers.</p>
      <p className="mt-3 text-ui break-all text-ink select-all">{address}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={() => openPublicPage(slug)}><ExternalLink size={16} aria-hidden /> Open page</Button>
        <Button onClick={copy}><Copy size={16} aria-hidden /> Copy link</Button>
      </div>
    </section>
  )
}
