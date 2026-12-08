import type { DeliveryType, Voucher, VoucherType } from '@/services/manager/vouchers/types'
import { formatMoney, type Language } from './languages'

type Option = { label: string; description: string }

/** Texts of the voucher order page and the bank transfer block. */
export type VoucherTexts = {
  title: string
  not_available: string
  contact_us: string
  steps: { type: string; configure: string; delivery: string; details: string; summary: string }
  back: string
  continue: string
  optional: string

  type_title: string
  type_subtitle: string
  types: Record<VoucherType, Option>

  configure_title: string
  amount: string
  amount_range: (min: string, max: string, step: string) => string
  courses: string
  courses_option: (n: number) => string
  hotel: string
  hotel_note: string
  wine_guests: string

  delivery_title: string
  delivery_subtitle: string
  deliveries: Record<DeliveryType, Option>
  address: string
  street: string
  city: string
  postal_code: string
  country: string

  details_title: string
  details_subtitle: string
  name: string
  email: string
  phone: string
  recipient: string
  recipient_name: string
  recipient_hint: string
  message: string
  message_hint: string

  summary_title: string
  summary_subtitle: string
  summary_type: string
  summary_delivery: string
  summary_for: string
  summary_email: string
  summary_payment: string
  submit: string
  submitting: string
  error: string

  done_title: string
  done_subtitle: string
  /** The number of the order; the voucher gets its own once it is paid. */
  code: string
  valid_note: string
  /** Practice mode */
  sample_note: string
  pay_title: string
  pay_how: string
  pay_after: string
  next_title: string
  next_steps: (email: string) => string[]
  done_email: string
  questions: string

  /** What was bought, in one line. */
  item_value: (amount: string) => string
  item_menu: (courses: number, hotel: boolean) => string
  item_wine: (guests: number | null) => string
  item_hotel: string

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
  title: 'Darilni boni',
  not_available: 'Spletna naročila darilnih bonov odpremo kmalu.',
  contact_us: 'Do takrat se za naročilo obrnite neposredno na restavracijo.',
  steps: { type: 'Vrsta', configure: 'Možnosti', delivery: 'Dostava', details: 'Podatki', summary: 'Pregled' },
  back: 'Nazaj',
  continue: 'Nadaljuj',
  optional: 'neobvezno',
  type_title: 'Izberite darilni bon',
  type_subtitle: 'Kakšno doživetje želite podariti?',
  types: {
    value: { label: 'Vrednostni bon', description: 'Darilni bon za poljuben znesek' },
    experience_menu: { label: 'Degustacijski meni', description: '5-, 7- ali 9-hodni degustacijski meni' },
    wine_pairing: { label: 'Vinska spremljava', description: 'Vina po izboru sommelierja' },
    hotel_addon: { label: 'Prenočitev', description: 'Prenočitev v hotelu' },
  },
  configure_title: 'Prilagodite bon',
  amount: 'Znesek bona',
  amount_range: (min, max, step) => `Od ${min} do ${max}, v korakih po ${step}`,
  courses: 'Število hodov',
  courses_option: (n) => `${n} hodov`,
  hotel: 'Dodaj prenočitev v hotelu',
  hotel_note: 'Meniju dodajte še nočitev',
  wine_guests: 'Število gostov',
  delivery_title: 'Kako naj vam ga dostavimo?',
  delivery_subtitle: 'Izberite način dostave',
  deliveries: {
    digital: { label: 'Po e-pošti', description: 'Bon prejmete po e-pošti' },
    print: { label: 'Natisnem doma', description: 'Bon shranite in natisnete sami' },
    physical: { label: 'V kuverti po pošti', description: 'Bon pošljemo na izbrani naslov' },
  },
  address: 'Naslov za dostavo',
  street: 'Ulica in hišna številka',
  city: 'Kraj',
  postal_code: 'Poštna številka',
  country: 'Država',
  details_title: 'Vaši podatki',
  details_subtitle: 'Sem vam pošljemo potrditev naročila',
  name: 'Ime in priimek',
  email: 'E-poštni naslov',
  phone: 'Telefon',
  recipient: 'Prejemnik',
  recipient_name: 'Ime prejemnika',
  recipient_hint: 'Pustite prazno, če je bon za vas',
  message: 'Osebno posvetilo',
  message_hint: 'npr. Vse najboljše! Želimo ti čudovit večer …',
  summary_title: 'Preglejte naročilo',
  summary_subtitle: 'Tako bo videti vaš bon',
  summary_type: 'Bon',
  summary_delivery: 'Dostava',
  summary_for: 'Za',
  summary_email: 'Potrditev na',
  summary_payment: 'Plačilo: po oddaji naročila prejmete navodila za bančno nakazilo. Bon začne veljati, ko prejmemo plačilo.',
  submit: 'Oddaj naročilo',
  submitting: 'Oddajamo naročilo …',
  error: 'Naročila ni bilo mogoče oddati. Poskusite znova.',
  done_title: 'Naročilo je oddano',
  done_subtitle: 'Prejeli smo vaše naročilo darilnega bona.',
  code: 'Številka naročila',
  valid_note: 'Bon velja 6 mesecev od plačila.',
  sample_note: 'Vzorec: stran je v preizkusu. Ne plačujte, bon ne velja.',
  pay_title: 'Plačilo',
  pay_how: 'Skenirajte kodo ali prepišite spodnje podatke v svojo banko. Reference ne spreminjajte, da bomo prepoznali vaše plačilo.',
  pay_after: 'Bon začne veljati, ko restavracija potrdi plačilo.',
  next_title: 'Kaj sledi',
  next_steps: (email) => [
    `Restavracija vam bo na ${email} poslala podatke za nakazilo.`,
    'Nakažite znesek in pri plačilu navedite številko bona.',
    'Ko prejmemo plačilo, bon začne veljati in vam ga pošljemo.',
  ],
  done_email: 'Potrditev pošljemo na',
  questions: 'Imate vprašanje? Pišite nam ali nas pokličite.',
  item_value: (amount) => `Vrednostni bon, ${amount}`,
  item_menu: (courses, hotel) => `${courses}-hodni degustacijski meni${hotel ? ' s prenočitvijo' : ''}`,
  item_wine: (guests) => (guests ? `Vinska spremljava, število gostov: ${guests}` : 'Vinska spremljava'),
  item_hotel: 'Prenočitev v hotelu',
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
  title: 'Gift vouchers',
  not_available: 'Online orders for gift vouchers open soon.',
  contact_us: 'Please contact the restaurant directly.',
  steps: { type: 'Type', configure: 'Options', delivery: 'Delivery', details: 'Details', summary: 'Summary' },
  back: 'Back',
  continue: 'Continue',
  optional: 'optional',
  type_title: 'Choose your gift voucher',
  type_subtitle: 'What would you like to give?',
  types: {
    value: { label: 'Value voucher', description: 'A gift voucher for any amount' },
    experience_menu: { label: 'Tasting menu', description: '5, 7 or 9-course tasting menu' },
    wine_pairing: { label: 'Wine pairing', description: 'Wines chosen by the sommelier' },
    hotel_addon: { label: 'Hotel stay', description: 'A night at the hotel' },
  },
  configure_title: 'Set up your voucher',
  amount: 'Voucher amount',
  amount_range: (min, max, step) => `From ${min} to ${max}, in steps of ${step}`,
  courses: 'Number of courses',
  courses_option: (n) => `${n} courses`,
  hotel: 'Add a night at the hotel',
  hotel_note: 'Combine the menu with an overnight stay',
  wine_guests: 'Number of guests',
  delivery_title: 'How should we deliver it?',
  delivery_subtitle: 'Choose a delivery method',
  deliveries: {
    digital: { label: 'By email', description: 'You receive the voucher by email' },
    print: { label: 'Print at home', description: 'Save and print the voucher yourself' },
    physical: { label: 'In an envelope by post', description: 'We post the voucher to an address' },
  },
  address: 'Delivery address',
  street: 'Street and number',
  city: 'City',
  postal_code: 'Postal code',
  country: 'Country',
  details_title: 'Your details',
  details_subtitle: 'We will send the order confirmation here',
  name: 'Full name',
  email: 'Email address',
  phone: 'Phone',
  recipient: 'Recipient',
  recipient_name: 'Recipient’s name',
  recipient_hint: 'Leave empty if the voucher is for you',
  message: 'Personal message',
  message_hint: 'e.g. Happy birthday! Have a wonderful evening…',
  summary_title: 'Check your order',
  summary_subtitle: 'This is what your voucher will look like',
  summary_type: 'Voucher',
  summary_delivery: 'Delivery',
  summary_for: 'For',
  summary_email: 'Confirmation to',
  summary_payment: 'Payment: after ordering you get instructions for a bank transfer. The voucher becomes valid when we receive the payment.',
  submit: 'Place order',
  submitting: 'Placing order…',
  error: 'Your order could not be placed. Please try again.',
  done_title: 'Order placed',
  done_subtitle: 'We received your gift voucher order.',
  code: 'Order number',
  valid_note: 'The voucher is valid for 6 months from payment.',
  sample_note: 'Sample: we are testing this page. Do not pay, the voucher is not valid.',
  pay_title: 'Payment',
  pay_how: 'Scan the code or copy the details below into your bank. Keep the reference as it is, so we can match your payment.',
  pay_after: 'The voucher becomes valid when the restaurant confirms the payment.',
  next_title: 'What happens next',
  next_steps: (email) => [
    `The restaurant will send the bank transfer details to ${email}.`,
    'Transfer the amount and mention the voucher number.',
    'When we receive the payment, the voucher becomes valid and we send it to you.',
  ],
  done_email: 'We send the confirmation to',
  questions: 'Questions? Write to us or give us a call.',
  item_value: (amount) => `Value voucher, ${amount}`,
  item_menu: (courses, hotel) => `${courses}-course tasting menu${hotel ? ' with a hotel night' : ''}`,
  item_wine: (guests) => (guests ? `Wine pairing for ${guests}` : 'Wine pairing'),
  item_hotel: 'Hotel stay',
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
  title: 'Buoni regalo',
  not_available: 'Gli ordini online dei buoni regalo apriranno presto.',
  contact_us: 'Vi preghiamo di contattare direttamente il ristorante.',
  steps: { type: 'Tipo', configure: 'Opzioni', delivery: 'Consegna', details: 'Dati', summary: 'Riepilogo' },
  back: 'Indietro',
  continue: 'Continua',
  optional: 'facoltativo',
  type_title: 'Scegliete il buono regalo',
  type_subtitle: 'Quale esperienza volete regalare?',
  types: {
    value: { label: 'Buono a valore', description: 'Un buono regalo dell’importo che preferite' },
    experience_menu: { label: 'Menu degustazione', description: 'Menu degustazione di 5, 7 o 9 portate' },
    wine_pairing: { label: 'Abbinamento vini', description: 'Vini scelti dal sommelier' },
    hotel_addon: { label: 'Pernottamento', description: 'Una notte in hotel' },
  },
  configure_title: 'Personalizzate il buono',
  amount: 'Importo del buono',
  amount_range: (min, max, step) => `Da ${min} a ${max}, a intervalli di ${step}`,
  courses: 'Numero di portate',
  courses_option: (n) => `${n} portate`,
  hotel: 'Aggiungi una notte in hotel',
  hotel_note: 'Abbinate al menu un pernottamento',
  wine_guests: 'Numero di ospiti',
  delivery_title: 'Come desiderate riceverlo?',
  delivery_subtitle: 'Scegliete il tipo di consegna',
  deliveries: {
    digital: { label: 'Via e-mail', description: 'Ricevete il buono via e-mail' },
    print: { label: 'Da stampare a casa', description: 'Salvate e stampate il buono' },
    physical: { label: 'In busta per posta', description: 'Spediamo il buono all’indirizzo scelto' },
  },
  address: 'Indirizzo di consegna',
  street: 'Via e numero civico',
  city: 'Città',
  postal_code: 'CAP',
  country: 'Paese',
  details_title: 'I vostri dati',
  details_subtitle: 'Invieremo qui la conferma dell’ordine',
  name: 'Nome e cognome',
  email: 'Indirizzo e-mail',
  phone: 'Telefono',
  recipient: 'Destinatario',
  recipient_name: 'Nome del destinatario',
  recipient_hint: 'Lasciate vuoto se il buono è per voi',
  message: 'Dedica personale',
  message_hint: 'ad es. Tanti auguri! Vi auguriamo una splendida serata…',
  summary_title: 'Controllate l’ordine',
  summary_subtitle: 'Ecco come sarà il vostro buono',
  summary_type: 'Buono',
  summary_delivery: 'Consegna',
  summary_for: 'Per',
  summary_email: 'Conferma a',
  summary_payment: 'Pagamento: dopo l’ordine riceverete le istruzioni per il bonifico bancario. Il buono sarà valido al ricevimento del pagamento.',
  submit: 'Invia l’ordine',
  submitting: 'Invio dell’ordine…',
  error: 'Non è stato possibile inviare l’ordine. Riprovate.',
  done_title: 'Ordine inviato',
  done_subtitle: 'Abbiamo ricevuto il vostro ordine di un buono regalo.',
  code: 'Numero dell’ordine',
  valid_note: 'Il buono vale 6 mesi dal pagamento.',
  sample_note: 'Campione: stiamo provando questa pagina. Non pagate, il buono non è valido.',
  pay_title: 'Pagamento',
  pay_how: 'Scansionate il codice o copiate i dati qui sotto nella vostra banca. Non modificate il riferimento, così potremo riconoscere il pagamento.',
  pay_after: 'Il buono sarà valido quando il ristorante confermerà il pagamento.',
  next_title: 'Cosa succede ora',
  next_steps: (email) => [
    `Il ristorante invierà i dati per il bonifico a ${email}.`,
    'Effettuate il bonifico indicando il numero del buono.',
    'Al ricevimento del pagamento il buono sarà valido e ve lo invieremo.',
  ],
  done_email: 'Inviamo la conferma a',
  questions: 'Avete domande? Scriveteci o chiamateci.',
  item_value: (amount) => `Buono a valore, ${amount}`,
  item_menu: (courses, hotel) => `Menu degustazione di ${courses} portate${hotel ? ' con pernottamento' : ''}`,
  item_wine: (guests) => (guests ? `Abbinamento vini, ospiti: ${guests}` : 'Abbinamento vini'),
  item_hotel: 'Pernottamento in hotel',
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
  title: 'Geschenkgutscheine',
  not_available: 'Online-Bestellungen von Gutscheinen sind bald möglich.',
  contact_us: 'Bitte wenden Sie sich direkt an das Restaurant.',
  steps: { type: 'Art', configure: 'Optionen', delivery: 'Versand', details: 'Angaben', summary: 'Übersicht' },
  back: 'Zurück',
  continue: 'Weiter',
  optional: 'optional',
  type_title: 'Wählen Sie Ihren Gutschein',
  type_subtitle: 'Was möchten Sie verschenken?',
  types: {
    value: { label: 'Wertgutschein', description: 'Ein Gutschein über einen beliebigen Betrag' },
    experience_menu: { label: 'Degustationsmenü', description: 'Degustationsmenü mit 5, 7 oder 9 Gängen' },
    wine_pairing: { label: 'Weinbegleitung', description: 'Vom Sommelier ausgewählte Weine' },
    hotel_addon: { label: 'Übernachtung', description: 'Eine Nacht im Hotel' },
  },
  configure_title: 'Gutschein gestalten',
  amount: 'Gutscheinbetrag',
  amount_range: (min, max, step) => `Von ${min} bis ${max}, in Schritten von ${step}`,
  courses: 'Anzahl der Gänge',
  courses_option: (n) => `${n} Gänge`,
  hotel: 'Hotelübernachtung hinzufügen',
  hotel_note: 'Verbinden Sie das Menü mit einer Übernachtung',
  wine_guests: 'Anzahl der Gäste',
  delivery_title: 'Wie möchten Sie ihn erhalten?',
  delivery_subtitle: 'Wählen Sie die Versandart',
  deliveries: {
    digital: { label: 'Per E-Mail', description: 'Sie erhalten den Gutschein per E-Mail' },
    print: { label: 'Zu Hause drucken', description: 'Sie speichern und drucken den Gutschein selbst' },
    physical: { label: 'Im Umschlag per Post', description: 'Wir senden den Gutschein an die gewünschte Adresse' },
  },
  address: 'Lieferadresse',
  street: 'Straße und Hausnummer',
  city: 'Ort',
  postal_code: 'Postleitzahl',
  country: 'Land',
  details_title: 'Ihre Angaben',
  details_subtitle: 'Hierhin senden wir die Bestellbestätigung',
  name: 'Vor- und Nachname',
  email: 'E-Mail-Adresse',
  phone: 'Telefon',
  recipient: 'Beschenkte Person',
  recipient_name: 'Name der beschenkten Person',
  recipient_hint: 'Leer lassen, wenn der Gutschein für Sie ist',
  message: 'Persönliche Widmung',
  message_hint: 'z. B. Alles Gute zum Geburtstag! Einen wunderschönen Abend …',
  summary_title: 'Bestellung prüfen',
  summary_subtitle: 'So wird Ihr Gutschein aussehen',
  summary_type: 'Gutschein',
  summary_delivery: 'Versand',
  summary_for: 'Für',
  summary_email: 'Bestätigung an',
  summary_payment: 'Zahlung: Nach der Bestellung erhalten Sie die Angaben für die Überweisung. Der Gutschein wird mit dem Zahlungseingang gültig.',
  submit: 'Bestellung absenden',
  submitting: 'Bestellung wird gesendet …',
  error: 'Die Bestellung konnte nicht gesendet werden. Bitte versuchen Sie es erneut.',
  done_title: 'Bestellung abgeschickt',
  done_subtitle: 'Wir haben Ihre Gutscheinbestellung erhalten.',
  code: 'Bestellnummer',
  valid_note: 'Der Gutschein gilt 6 Monate ab Zahlung.',
  sample_note: 'Muster: Wir testen diese Seite. Bitte nicht bezahlen, der Gutschein ist nicht gültig.',
  pay_title: 'Zahlung',
  pay_how: 'Scannen Sie den Code oder übertragen Sie die Angaben in Ihre Bank. Bitte lassen Sie die Referenz unverändert, damit wir Ihre Zahlung zuordnen können.',
  pay_after: 'Der Gutschein wird gültig, sobald das Restaurant die Zahlung bestätigt.',
  next_title: 'So geht es weiter',
  next_steps: (email) => [
    `Das Restaurant sendet die Angaben für die Überweisung an ${email}.`,
    'Überweisen Sie den Betrag und geben Sie die Gutscheinnummer an.',
    'Nach dem Zahlungseingang wird der Gutschein gültig und wir senden ihn Ihnen zu.',
  ],
  done_email: 'Die Bestätigung senden wir an',
  questions: 'Haben Sie Fragen? Schreiben Sie uns oder rufen Sie uns an.',
  item_value: (amount) => `Wertgutschein, ${amount}`,
  item_menu: (courses, hotel) => `Degustationsmenü mit ${courses} Gängen${hotel ? ' und Übernachtung' : ''}`,
  item_wine: (guests) => (guests ? `Weinbegleitung, Gäste: ${guests}` : 'Weinbegleitung'),
  item_hotel: 'Hotelübernachtung',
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

/** What was bought, in one line, for the order page and emails. */
export function voucherItem(
  voucher: Pick<Voucher, 'type' | 'amount' | 'courses' | 'hotel_addon' | 'wine_guests'>,
  language: Language,
): string {
  const t = VOUCHER_TEXTS[language]
  switch (voucher.type) {
    case 'value': return t.item_value(formatMoney(voucher.amount ?? 0, language))
    case 'experience_menu': return t.item_menu(voucher.courses ?? 0, voucher.hotel_addon)
    case 'wine_pairing': return t.item_wine(voucher.wine_guests)
    case 'hotel_addon': return t.item_hotel
  }
}
