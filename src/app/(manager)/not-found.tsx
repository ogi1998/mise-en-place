import Link from 'next/link'

export default function ManagerNotFound() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
      <h1 className="text-heading font-semibold">Page not found</h1>
      <p className="text-ui text-muted">It may have moved, or it is switched off for this restaurant.</p>
      <Link href="/dashboard" className="mt-2 text-ui font-medium underline underline-offset-4">Go to Home</Link>
    </div>
  )
}
