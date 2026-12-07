import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import PrintButton from '@/components/manager/guests/PrintButton'
import { cn } from '@/components/ui/cn'
import { formatDate, today } from '@/lib/dates'
import { GUEST_DATA_TEXTS } from '@/lib/i18n/guest-data'
import { LANGUAGE_NAMES, LANGUAGES, LOCALES, toLanguage } from '@/lib/i18n/languages'
import { requireModule } from '@/lib/require-module'
import { guestDocument, type GuestExport } from '@/services/manager/guests/document'
import { personRecords, toGuest } from '@/services/manager/guests/people'
import { getPerson } from '@/services/manager/guests/queries'

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ lang?: string | string[] }> }

// The browser suggests the title as the name of the PDF.
export const metadata: Metadata = { title: 'Guest data', robots: { index: false, follow: false } }

/**
 * Download data: everything this restaurant holds about one guest, as a document staff save as PDF and send them.
 * Staff only, but outside the app's frame so that only the document is printed. It is in the guest's language.
 */
export default async function GuestDataPage({ params, searchParams }: Props) {
  const { id } = await params
  const { lang } = await searchParams
  const { supabase, restaurantId } = await requireModule('guests')

  const person = await getPerson(supabase, id)
  if (person === undefined) notFound()
  if (!person) throw new Error('The guest could not be loaded')
  const [{ data, error }, { data: restaurant }] = await Promise.all([
    supabase.rpc('guest_export', personRecords(person)),
    supabase.from('restaurants').select('name, business_name, address, postal_code, city, email, phone').eq('id', restaurantId).single(),
  ])
  // Never a document with parts missing.
  if (error || !data || !restaurant) throw new Error(`The guest's data could not be loaded: ${error?.message}`)

  const guest = toGuest(person)
  const language = toLanguage(lang ?? guest.language)
  const t = GUEST_DATA_TEXTS[language]
  const sections = guestDocument(data as unknown as GuestExport, language)
  const contact = [restaurant.business_name, restaurant.address, [restaurant.postal_code, restaurant.city].filter(Boolean).join(' '), restaurant.email, restaurant.phone]

  return (
    <div className="theme-light min-h-screen bg-panel text-ink">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-6 py-3 print:hidden">
        <p className="text-ui text-muted">Save this as a PDF and send it to the guest. It includes what your team wrote about them.</p>
        <div className="flex flex-wrap items-center gap-4">
          <nav aria-label="Language of the document" className="flex gap-3 text-ui">
            {LANGUAGES.map((option) => (
              <Link key={option} href={`/guest-data/${id}?lang=${option}`} replace aria-current={option === language || undefined} className={cn('rounded-chip py-2 focus-visible:outline-2 focus-visible:outline-accent', option === language ? 'font-medium text-ink' : 'text-muted hover:text-ink')}>
                {LANGUAGE_NAMES[option]}
              </Link>
            ))}
          </nav>
          <PrintButton />
        </div>
      </div>

      <main lang={language} className="mx-auto max-w-3xl px-6 py-10 print:max-w-none print:p-0">
        <header className="border-b border-line-strong pb-5">
          <div className="flex justify-between gap-6 text-ui">
            <p className="font-medium">{restaurant.name}</p>
            <p className="shrink-0 text-muted">{formatDate(today(), LOCALES[language], { day: 'numeric', month: 'long', year: 'numeric' })}</p>
          </div>
          <p className="text-label text-muted">{contact.filter(Boolean).join(' · ')}</p>
          <h1 className="mt-6 text-2xl font-semibold tracking-tight">{t.title}: {guest.name}</h1>
          <p className="mt-2 text-ui text-muted">{t.intro}</p>
        </header>

        {sections.map(({ title, records }) => (
          <section key={title} className="mt-8">
            <h2 className="break-after-avoid text-heading font-semibold">{title}</h2>
            {records.length === 0 && <p className="mt-2 text-ui text-muted">{t.none}</p>}
            {records.map(({ heading, lines }, index) => (
              <div key={index} className="mt-3 break-inside-avoid border-t border-line pt-3">
                {heading && <h3 className="mb-1 text-ui font-medium">{heading}</h3>}
                <dl className="grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)] gap-x-4 gap-y-1 text-ui">
                  {lines.map(({ label, value }, line) => (
                    <div key={line} className="contents">
                      <dt className="text-muted">{label}</dt>
                      <dd className="break-words whitespace-pre-wrap">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </section>
        ))}
      </main>
    </div>
  )
}
