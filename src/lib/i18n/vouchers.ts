import type { Delivery } from '@/lib/voucher-settings'
import type { DeliveryType, Voucher } from '@/services/manager/vouchers/types'
import { EVENT_TEXTS } from './events'
import { formatMoney, type Language } from './languages'

/** Words for vouchers everywhere, and the bank transfer block. The order page has its own: voucher-page.ts. */
export type VoucherTexts = {
  deliveries: Record<DeliveryType, string>
  delivery_hints: Record<Delivery, string>

  /** What was bought, in one line. */
  item_value: (amount: string) => string
  item_menu: (courses: number, hotel: boolean) => string
  item_wine: (guests: number | null) => string
  item_hotel: string
  /** Added to a menu; `people`: 'for 2 people' */
  with_wine: (glasses: number, people: string) => string
  with_nights: (count: number) => string
  /** One package, with one price per person */
  menu_with_wine: (courses: number, glasses: number) => string
  tourist_tax: string

  bank_scan: string
  bank_amount: string
  bank_no_amount: string
  bank_payee: string
  bank_reference: string
  bank_purpose: string
  bank_due: string
  bank_name: string
}

const sl: VoucherTexts = {
  deliveries: { digital: 'Po e-pošti', physical: 'V kuverti po pošti', pickup: 'Osebni prevzem', print: 'Natisnem doma' },
  delivery_hints: { digital: 'Bon prejmete po e-pošti, ko je plačan', physical: 'Natisnjen bon pošljemo na vaš naslov', pickup: 'Natisnjen bon prevzamete v restavraciji' },
  item_value: (amount) => `Vrednostni bon, ${amount}`,
  item_menu: (courses, hotel) => `${courses}-hodni degustacijski meni${hotel ? ' s prenočitvijo' : ''}`,
  item_wine: (guests) => (guests ? `Vinska spremljava, število gostov: ${guests}` : 'Vinska spremljava'),
  item_hotel: 'Prenočitev v hotelu',
  with_wine: (count, people) => `po ${count} ${count < 5 ? 'kozarce' : 'kozarcev'} vina ${people}`,
  with_nights: (count) => `${count} ${['', 'nočitev', 'nočitvi', 'nočitve', 'nočitve'][count] ?? 'nočitev'} z zajtrkom`,
  menu_with_wine: (courses, glasses) => `${courses}-hodni meni s ${glasses} kozarci vina`,
  tourist_tax: 'Turistična taksa ni vključena. Gostje jo plačajo ob prihodu.',
  bank_scan: 'Skenirajte z aplikacijo slovenske banke',
  bank_amount: 'Znesek',
  bank_no_amount: 'Po dogovoru',
  bank_payee: 'Prejemnik',
  bank_reference: 'Referenca',
  bank_purpose: 'Namen',
  bank_due: 'Rok plačila',
  bank_name: 'Banka',
}

const en: VoucherTexts = {
  deliveries: { digital: 'By email', physical: 'In an envelope by post', pickup: 'Pickup at the restaurant', print: 'Print at home' },
  delivery_hints: { digital: 'You get the voucher by email once it is paid', physical: 'We post the printed voucher to your address', pickup: 'Collect the printed voucher at the restaurant' },
  item_value: (amount) => `Value voucher, ${amount}`,
  item_menu: (courses, hotel) => `${courses}-course tasting menu${hotel ? ' with a hotel night' : ''}`,
  item_wine: (guests) => (guests ? `Wine pairing for ${guests}` : 'Wine pairing'),
  item_hotel: 'Hotel stay',
  with_wine: (count, people) => `${count} glasses of wine each ${people}`,
  with_nights: (count) => `${count} ${count === 1 ? 'night' : 'nights'} with breakfast`,
  menu_with_wine: (courses, glasses) => `${courses}-course menu with ${glasses} glasses of wine`,
  tourist_tax: 'Tourist tax is not included and is payable by the staying guests on arrival.',
  bank_scan: 'Scan with the app of a Slovenian bank',
  bank_amount: 'Amount',
  bank_no_amount: 'To be confirmed',
  bank_payee: 'Payee',
  bank_reference: 'Reference',
  bank_purpose: 'Purpose',
  bank_due: 'Due date',
  bank_name: 'Bank',
}

const it: VoucherTexts = {
  deliveries: { digital: 'Via e-mail', physical: 'In busta per posta', pickup: 'Ritiro al ristorante', print: 'Da stampare a casa' },
  delivery_hints: { digital: 'Ricevete il buono via e-mail dopo il pagamento', physical: 'Spediamo il buono stampato al vostro indirizzo', pickup: 'Ritirate il buono stampato al ristorante' },
  item_value: (amount) => `Buono a valore, ${amount}`,
  item_menu: (courses, hotel) => `Menu degustazione di ${courses} portate${hotel ? ' con pernottamento' : ''}`,
  item_wine: (guests) => (guests ? `Abbinamento vini, ospiti: ${guests}` : 'Abbinamento vini'),
  item_hotel: 'Pernottamento in hotel',
  with_wine: (count, people) => `${count} calici di vino a testa ${people}`,
  with_nights: (count) => `${count} ${count === 1 ? 'notte' : 'notti'} con colazione`,
  menu_with_wine: (courses, glasses) => `Menù di ${courses} portate con ${glasses} calici di vino`,
  tourist_tax: 'La tassa di soggiorno non è inclusa e si paga all’arrivo.',
  bank_scan: 'Scansionate con l’app di una banca slovena',
  bank_amount: 'Importo',
  bank_no_amount: 'Da concordare',
  bank_payee: 'Beneficiario',
  bank_reference: 'Riferimento',
  bank_purpose: 'Causale',
  bank_due: 'Scadenza',
  bank_name: 'Banca',
}

const de: VoucherTexts = {
  deliveries: { digital: 'Per E-Mail', physical: 'Im Umschlag per Post', pickup: 'Abholung im Restaurant', print: 'Zu Hause drucken' },
  delivery_hints: { digital: 'Sie erhalten den Gutschein nach der Zahlung per E-Mail', physical: 'Wir senden den gedruckten Gutschein an Ihre Adresse', pickup: 'Sie holen den gedruckten Gutschein im Restaurant ab' },
  item_value: (amount) => `Wertgutschein, ${amount}`,
  item_menu: (courses, hotel) => `Degustationsmenü mit ${courses} Gängen${hotel ? ' und Übernachtung' : ''}`,
  item_wine: (guests) => (guests ? `Weinbegleitung, Gäste: ${guests}` : 'Weinbegleitung'),
  item_hotel: 'Hotelübernachtung',
  with_wine: (count, people) => `je ${count} Gläser Wein ${people}`,
  with_nights: (count) => `${count} ${count === 1 ? 'Übernachtung' : 'Übernachtungen'} mit Frühstück`,
  menu_with_wine: (courses, glasses) => `${courses}-Gänge-Menü mit ${glasses} Gläsern Wein`,
  tourist_tax: 'Die Kurtaxe ist nicht enthalten und wird von den Gästen bei der Ankunft bezahlt.',
  bank_scan: 'Mit der App einer slowenischen Bank scannen',
  bank_amount: 'Betrag',
  bank_no_amount: 'Nach Vereinbarung',
  bank_payee: 'Empfänger',
  bank_reference: 'Referenz',
  bank_purpose: 'Verwendungszweck',
  bank_due: 'Fällig am',
  bank_name: 'Bank',
}

export const VOUCHER_TEXTS: Record<Language, VoucherTexts> = { sl, en, it, de }

/** '7-hodni degustacijski meni za 2 osebi, po 3 kozarce vina za 2 osebi, 1 nočitev z zajtrkom' */
export function voucherItem(
  voucher: Pick<Voucher, 'type' | 'amount' | 'courses' | 'hotel_addon' | 'wine_guests'> & Partial<Pick<Voucher, 'guests' | 'wines' | 'nights'>>,
  language: Language,
): string {
  const t = VOUCHER_TEXTS[language]
  const { forPeople } = EVENT_TEXTS[language]
  switch (voucher.type) {
    case 'value': return t.item_value(formatMoney(voucher.amount ?? 0, language))
    case 'experience_menu': return [
      [t.item_menu(voucher.courses ?? 0, voucher.hotel_addon), voucher.guests && forPeople(voucher.guests)].filter(Boolean).join(' '),
      voucher.wines && voucher.wine_guests && t.with_wine(voucher.wines, forPeople(voucher.wine_guests)),
      voucher.nights && t.with_nights(voucher.nights),
    ].filter(Boolean).join(', ')
    case 'wine_pairing': return t.item_wine(voucher.wine_guests)
    case 'hotel_addon': return t.item_hotel
  }
}
