import type { Language } from './languages'

/** Messages under the fields of guest forms. The schemas in src/schemas/guest/ refer to them by key. */
export type FormError = 'error_required' | 'error_name' | 'error_email' | 'error_phone'

export const FORM_TEXTS: Record<Language, Record<FormError, string>> = {
  sl: {
    error_required: 'Obvezno polje',
    error_name: 'Vnesite od 2 do 60 črk. Števila, povezave in znaki, kot je @, niso dovoljeni.',
    error_email: 'Vnesite veljaven e-poštni naslov.',
    error_phone: 'Vnesite veljavno telefonsko številko.',
  },
  en: {
    error_required: 'Required',
    error_name: 'Use 2 to 60 letters. Numbers, links and signs such as @ are not allowed.',
    error_email: 'Enter a valid email address.',
    error_phone: 'Enter a valid phone number.',
  },
  it: {
    error_required: 'Campo obbligatorio',
    error_name: 'Inserite da 2 a 60 lettere. Numeri, link e simboli come @ non sono ammessi.',
    error_email: 'Inserite un indirizzo e-mail valido.',
    error_phone: 'Inserite un numero di telefono valido.',
  },
  de: {
    error_required: 'Pflichtfeld',
    error_name: 'Geben Sie 2 bis 60 Buchstaben ein. Zahlen, Links und Zeichen wie @ sind nicht erlaubt.',
    error_email: 'Geben Sie eine gültige E-Mail-Adresse ein.',
    error_phone: 'Geben Sie eine gültige Telefonnummer ein.',
  },
}
