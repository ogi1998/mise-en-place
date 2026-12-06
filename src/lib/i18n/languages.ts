/** Languages of guest pages and messages. Slovenian is always on and is the fallback for everything (#46). */
export const LANGUAGES = ['sl', 'en', 'it', 'de'] as const
export type Language = (typeof LANGUAGES)[number]

export const LANGUAGE_NAMES: Record<Language, string> = {
  sl: 'Slovenščina',
  en: 'English',
  it: 'Italiano',
  de: 'Deutsch',
}

/** For dates, numbers and money. */
export const LOCALES: Record<Language, string> = { sl: 'sl-SI', en: 'en-GB', it: 'it-IT', de: 'de-DE' }

/** Remembers the guest's choice on this device. */
export const LANGUAGE_COOKIE = 'mep-guest-lang'

/** The restaurant's languages in display order, always with Slovenian. Unknown codes are dropped. */
export function enabledLanguages(saved: string[] | null | undefined): Language[] {
  return LANGUAGES.filter((language) => language === 'sl' || saved?.includes(language))
}

/** The first candidate that is a known language (link, then device). If it is switched off: Slovenian. */
export function pickLanguage(enabled: Language[], ...candidates: unknown[]): Language {
  const wanted = candidates.map((c) => LANGUAGES.find((language) => language === c)).find(Boolean)
  return wanted && enabled.includes(wanted) ? wanted : 'sl'
}

/** A language read from the database. */
export function toLanguage(value: unknown): Language {
  return pickLanguage([...LANGUAGES], value)
}

/** Always euro (#81). */
export function formatMoney(amount: number, language: Language): string {
  return amount.toLocaleString(LOCALES[language], { style: 'currency', currency: 'EUR' })
}
