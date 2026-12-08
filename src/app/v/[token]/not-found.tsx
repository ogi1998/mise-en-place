import { cookies } from 'next/headers'
import { LANGUAGE_COOKIE, toLanguage } from '@/lib/i18n/languages'
import { VOUCHER_PAGE_TEXTS } from '@/lib/i18n/voucher-page'

/** A wrong link: we don't know the restaurant, and the language only from this device. */
export default async function VoucherLinkNotFound() {
  const language = toLanguage((await cookies()).get(LANGUAGE_COOKIE)?.value)
  return (
    <main lang={language} className="theme-dark flex min-h-dvh flex-col items-center justify-center gap-3 bg-panel p-6 text-center text-ink">
      <h1 className="max-w-md text-[22px] font-semibold text-balance">{VOUCHER_PAGE_TEXTS[language].link_wrong}</h1>
      {language !== 'en' && <p lang="en" className="max-w-md text-balance text-muted">{VOUCHER_PAGE_TEXTS.en.link_wrong}</p>}
    </main>
  )
}
