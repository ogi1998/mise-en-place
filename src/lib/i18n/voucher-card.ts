import type { Language } from './languages'

/** The words on the voucher itself (the PDF), from the client's artwork; German is ours. Capitals as they are printed. */
export type VoucherCardTexts = {
  greeting: [string, string]
  /** Three big lines */
  menu: (courses: number) => [string, string, string]
  /** The big line the wine stands next to: the shortest one */
  wine_row: 0 | 2
  wine: (glasses: number) => [string, string]
  /** null: a stay from before #70, without a number of nights */
  stay: (nights: number | null) => [string, string]
  /** Two big lines, then the amount */
  value: [string, string]
  /** Single wine pairings and hotel stays, which only staff can add */
  other: { wine_pairing: [string, string]; hotel_addon: [string, string] }
  online: string
  arrival: string
  no_cash: string
  /** Before 'for 2 people' */
  valid: string
  wine_only: string
  voucher: string
}

const SL_GLASSES: Record<number, string> = { 3: 'S TREMI', 5: 'S PETIMI', 7: 'S SEDMIMI' }

export const VOUCHER_CARD_TEXTS: Record<Language, VoucherCardTexts> = {
  sl: {
    greeting: ['V veliko čast nam je,', 'da bomo imeli priložnost kuhati za vas'],
    menu: (courses) => [`${courses} HODNI`, 'DEGUSTACIJSKI', 'MENI'],
    wine_row: 2,
    wine: (glasses) => (SL_GLASSES[glasses] ? [SL_GLASSES[glasses], 'KOZARCI VIN'] : ['KOZARCI VIN', `NA OSEBO: ${glasses}`]),
    stay: (nights) => [!nights || nights === 1 ? '& NOČITEV' : `& ${nights} ${nights === 2 ? 'NOČITVI' : nights < 5 ? 'NOČITVE' : 'NOČITEV'}`, nights ? 'Z ZAJTRKOM' : ''],
    value: ['DARILNI BON', 'V VREDNOSTI'],
    other: { wine_pairing: ['VINSKA', 'SPREMLJAVA'], hotel_addon: ['PRENOČITEV', 'V HOTELU'] },
    online: 'Obiščite nas na spletu',
    arrival: 'Prosimo, da nas obvestite o prihodu',
    no_cash: 'Darilnega bona ni mogoče delno oziroma v celoti zamenjati za denar.',
    valid: 'Bon velja',
    wine_only: 'Vino',
    voucher: 'Darilni bon',
  },
  en: {
    greeting: ['It is a great honour for us', 'to have the opportunity to cook for you'],
    menu: (courses) => [`${courses} COURSE`, 'DEGUSTATION', 'MENU'],
    wine_row: 2,
    wine: (glasses) => [`WITH ${glasses} ${glasses === 1 ? 'GLASS' : 'GLASSES'}`, 'OF WINE'],
    stay: (nights) => [!nights || nights === 1 ? '& OVERNIGHT STAY' : `& ${nights} NIGHTS`, nights ? 'WITH BREAKFAST' : ''],
    value: ['GIFT VOUCHER', 'TO THE VALUE OF'],
    other: { wine_pairing: ['WINE', 'PAIRING'], hotel_addon: ['HOTEL', 'STAY'] },
    online: 'Visit us online',
    arrival: 'Please let us know of your arrival',
    no_cash: 'This gift voucher cannot be exchanged for cash, in part or in full.',
    valid: 'The voucher is valid',
    wine_only: 'Wine',
    voucher: 'Gift voucher',
  },
  it: {
    greeting: ['È un grande onore per noi', 'poter cucinare per voi'],
    menu: (courses) => ['MENU', 'DEGUSTAZIONE', `${courses} PORTATE`],
    wine_row: 0,
    wine: (glasses) => [`CON ${glasses} ${glasses === 1 ? 'CALICE' : 'CALICI'}`, 'DI VINO'],
    stay: (nights) => [!nights || nights === 1 ? '& PERNOTTAMENTO' : `& ${nights} PERNOTTAMENTI`, nights ? 'CON COLAZIONE' : ''],
    value: ['BUONO REGALO', 'DEL VALORE DI'],
    other: { wine_pairing: ['ABBINAMENTO', 'VINI'], hotel_addon: ['SOGGIORNO', 'IN HOTEL'] },
    online: 'Visitateci online',
    arrival: 'Vi preghiamo di comunicarci il vostro arrivo',
    no_cash: 'Il buono regalo non è convertibile in denaro, né parzialmente né totalmente.',
    valid: 'Il buono è valido',
    wine_only: 'Vino',
    voucher: 'Buono regalo',
  },
  de: {
    greeting: ['Es ist uns eine große Ehre,', 'für Sie kochen zu dürfen'],
    menu: (courses) => [`${courses}-GÄNGE-`, 'DEGUSTATIONS-', 'MENÜ'],
    wine_row: 2,
    wine: (glasses) => [`MIT ${glasses} ${glasses === 1 ? 'GLAS' : 'GLÄSERN'}`, 'WEIN'],
    stay: (nights) => [!nights || nights === 1 ? '& ÜBERNACHTUNG' : `& ${nights} ÜBERNACHTUNGEN`, nights ? 'MIT FRÜHSTÜCK' : ''],
    value: ['GUTSCHEIN', 'IM WERT VON'],
    other: { wine_pairing: ['WEIN-', 'BEGLEITUNG'], hotel_addon: ['HOTEL-', 'AUFENTHALT'] },
    online: 'Besuchen Sie uns online',
    arrival: 'Bitte geben Sie uns vor Ihrem Besuch Bescheid',
    no_cash: 'Der Gutschein kann weder teilweise noch vollständig in bar ausgezahlt werden.',
    valid: 'Der Gutschein gilt',
    wine_only: 'Wein',
    voucher: 'Geschenkgutschein',
  },
}
