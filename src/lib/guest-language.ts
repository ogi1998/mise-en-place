import 'server-only'
import { cookies } from 'next/headers'
import { enabledLanguages, LANGUAGE_COOKIE, pickLanguage } from '@/lib/i18n/languages'

export type LanguageSearchParams = Promise<{ lang?: string | string[] }>

/** Language of a guest page: from the link (?lang=it), else this device's last choice, else Slovenian. */
export async function getGuestLanguage(savedLanguages: string[] | null, searchParams: LanguageSearchParams) {
  const languages = enabledLanguages(savedLanguages)
  const fromLink = (await searchParams).lang
  const fromDevice = (await cookies()).get(LANGUAGE_COOKIE)?.value
  return { languages, language: pickLanguage(languages, fromLink, fromDevice) }
}
