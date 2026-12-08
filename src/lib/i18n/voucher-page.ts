import type { Refusal } from '@/lib/voucher-settings'
import type { TicketState } from '@/services/guest/vouchers/ticket'
import type { DocumentKind, DocumentState } from '@/services/vouchers/documents'
import type { Language } from './languages'

type Step = { title: string; question: string }

type Texts = {
  steps: Record<'kind' | 'wine' | 'stay' | 'delivery' | 'details', Step>
  title: string
  summary: string
  menu_kind: string
  menu_hint: string
  value_kind: string
  value_hint: string
  courses_label: string
  courses: string
  per_guest: string
  guests_label: string
  fewer_guests: string
  more_guests: string
  value_label: string
  less: string
  more: string
  value_range: (min: string, max: string, step: string) => string
  no_wine: string
  glasses: (count: number) => string
  from_courses: (count: number) => string
  not_offered: string
  wine_guests_label: string
  wine_note: string
  stay_name: string
  per_night: (price: string) => string
  no_stay: string
  nights: (count: number) => string
  fewer_nights: string
  more_nights: string
  stay_two: string
  stay_set: string
  stay_removed: string
  free: string
  street: string
  postal_code: string
  city: string
  postal_code_error: string
  pay_note: string
  signed_in: string
  code_sent: (email: string) => string
  consent: (restaurant: string) => string
  consent_missing: string
  order: string
  /** For value vouchers, which have no VAT at the sale */
  total: string
  validity: string
  validity_text: string
  uncertain: string
  try_again: string
  failed: string
  closed: string
  sample: string
  order_number: string
  voucher_number: string
  valid_until: string
  paid: string
  keep_link: string
  again: string
  /** What is no longer on offer, or a new price. */
  refused: Record<Refusal | 'price', string>
  documents: string
  document_names: Record<DocumentKind, string>
  document_states: Record<DocumentState, string>
  link_wrong: string
  link_expired: string
  /** The private link. */
  ticket: Record<TicketState, { title: string; text: string }>
}

/** Ordering a gift voucher (#70): the page with its steps, and the guest's private link to the voucher. */
export const VOUCHER_PAGE_TEXTS: Record<Language, Texts> = {
  sl: {
    steps: {
      kind: { title: 'Bon', question: 'Kaj želite podariti?' },
      wine: { title: 'Vino', question: 'Želite dodati vino?' },
      stay: { title: 'Prenočitev', question: 'Ostanete čez noč?' },
      delivery: { title: 'Dostava', question: 'Kako naj bon pride do vas?' },
      details: { title: 'Vaši podatki', question: 'Kdo naroča?' },
    },
    title: 'Darilni bon',
    summary: 'Vaše naročilo',
    menu_kind: 'Degustacijski meni',
    menu_hint: 'Po želji z vinom in prenočitvijo',
    value_kind: 'Vrednostni bon',
    value_hint: 'Znesek po vaši izbiri',
    courses_label: 'Število hodov',
    courses: 'hodov',
    per_guest: 'na osebo',
    guests_label: 'Število oseb',
    fewer_guests: 'Ena oseba manj',
    more_guests: 'Ena oseba več',
    value_label: 'Vrednost bona',
    less: 'Manj',
    more: 'Več',
    value_range: (min, max, step) => `Od ${min} do ${max}, v korakih po ${step}`,
    no_wine: 'Brez vina',
    glasses: (count) => (count < 5 ? 'kozarci' : 'kozarcev'),
    from_courses: (count) => `od ${count} hodov`,
    not_offered: 'ni na voljo',
    wine_guests_label: 'Za koliko oseb vino?',
    wine_note: 'Cena velja za meni z vinom na osebo.',
    stay_name: 'Prenočitev z zajtrkom',
    per_night: (price) => `${price} na noč`,
    no_stay: 'Brez prenočitve',
    nights: (count) => ['noči', 'noč', 'noči', 'noči'][count] ?? 'noči',
    fewer_nights: 'Ena noč manj',
    more_nights: 'Ena noč več',
    stay_two: 'Prenočitev je za 2 osebi.',
    stay_set: 'Prenočitev je za 2 osebi, zato smo število oseb nastavili na 2.',
    stay_removed: 'Prenočitev je možna samo za 2 osebi, zato smo jo odstranili.',
    free: 'Brezplačno',
    street: 'Ulica in hišna številka',
    postal_code: 'Poštna številka',
    city: 'Kraj',
    postal_code_error: 'Vpišite 4-mestno poštno številko.',
    pay_note: 'Plačate z bančnim nakazilom. Podatke dobite takoj po naročilu.',
    signed_in: 'Naročate kot',
    code_sent: (email) => `Kodo smo poslali na ${email}. Vpišite jo, da oddate naročilo.`,
    consent: (restaurant) => `Strinjam se, da ${restaurant} moje podatke uporabi za to naročilo.`,
    consent_missing: 'Za naročilo potrebujemo vaše soglasje.',
    order: 'Naroči bon',
    total: 'Skupaj',
    validity: 'Veljavnost',
    validity_text: '6 mesecev od plačila',
    uncertain: 'Povezava se je prekinila, zato ne vemo, ali je naročilo prispelo. Poskusite znova: naročilo se ne bo podvojilo.',
    try_again: 'Poskusi znova',
    failed: 'Naročilo ni uspelo. Poskusite znova.',
    closed: 'Spletna naročila darilnih bonov odpremo kmalu.',
    sample: 'Vzorec: stran je v preizkusu. Ne plačujte, bon ne velja.',
    order_number: 'Številka naročila',
    voucher_number: 'Številka bona',
    valid_until: 'Velja do',
    paid: 'plačano',
    keep_link: 'Shranite to povezavo: na njej vedno vidite stanje svojega bona. Ne delite je z drugimi.',
    again: 'Naroči nov bon',
    refused: {
      menu: 'Degustacijskega menija trenutno ne prodajamo. Izberite drug bon.',
      guests: 'Bon je mogoč za 2 do 4 osebe.',
      wine: 'Izbrana vinska spremljava ni več na voljo. Izberite znova.',
      stay: 'Izbrana prenočitev ni več na voljo. Izberite znova.',
      value: 'Bona za ta znesek ne prodajamo več. Izberite znova.',
      post: 'Pošiljanje po pošti ni več na voljo. Izberite drugo dostavo.',
      pickup: 'Osebni prevzem ni več na voljo. Izberite drugo dostavo.',
      price: 'Cena se je medtem spremenila. Preverite nov znesek in naročite znova.',
    },
    documents: 'Dokumenti',
    document_names: { bon: 'Darilni bon', predracun: 'Predračun', racun: 'Račun' },
    document_states: { open: 'Čaka na plačilo', closed: 'Zaključen, velja račun', paid: 'Plačano', later: 'Na voljo po plačilu', ready: 'Za tisk ali na telefonu' },
    link_wrong: 'Ta povezava ne deluje. Odprite povezavo iz našega e-sporočila ali nas pokličite.',
    link_expired: 'Ta povezava je potekla.',
    ticket: {
      awaiting_payment: { title: 'Hvala za naročilo', text: 'Bon velja, ko prejmemo plačilo.' },
      paid: { title: 'Bon je plačan', text: 'Hvala! Ob obisku povejte številko bona.' },
      redeemed: { title: 'Bon je unovčen', text: 'Hvala za obisk.' },
      void: { title: 'Naročilo ne velja več', text: 'Tega bona ni več mogoče plačati ali unovčiti.' },
    },
  },
  en: {
    steps: {
      kind: { title: 'Voucher', question: 'What would you like to give?' },
      wine: { title: 'Wine', question: 'Would you like to add wine?' },
      stay: { title: 'Overnight stay', question: 'Staying the night?' },
      delivery: { title: 'Delivery', question: 'How should the voucher reach you?' },
      details: { title: 'Your details', question: 'Who is ordering?' },
    },
    title: 'Gift voucher',
    summary: 'Your order',
    menu_kind: 'Tasting menu',
    menu_hint: 'With wine and an overnight stay if you like',
    value_kind: 'Value voucher',
    value_hint: 'An amount of your choice',
    courses_label: 'Number of courses',
    courses: 'courses',
    per_guest: 'per guest',
    guests_label: 'Number of guests',
    fewer_guests: 'One guest fewer',
    more_guests: 'One guest more',
    value_label: 'Value of the voucher',
    less: 'Less',
    more: 'More',
    value_range: (min, max, step) => `From ${min} to ${max}, in steps of ${step}`,
    no_wine: 'No wine',
    glasses: () => 'glasses',
    from_courses: (count) => `from ${count} courses`,
    not_offered: 'not offered',
    wine_guests_label: 'Wine for how many guests?',
    wine_note: 'The price is for the menu with wine, per guest.',
    stay_name: 'Overnight stay with breakfast',
    per_night: (price) => `${price} per night`,
    no_stay: 'No overnight stay',
    nights: (count) => (count === 1 ? 'night' : 'nights'),
    fewer_nights: 'One night fewer',
    more_nights: 'One night more',
    stay_two: 'The stay is for 2 guests.',
    stay_set: 'The stay is for 2 guests, so we set the number of guests to 2.',
    stay_removed: 'The stay is only possible for 2 guests, so we removed it.',
    free: 'Free',
    street: 'Street and number',
    postal_code: 'Postcode',
    city: 'Town',
    postal_code_error: 'Enter a postcode with 4 digits.',
    pay_note: 'You pay by bank transfer. You get the details right after ordering.',
    signed_in: 'Ordering as',
    code_sent: (email) => `We sent a code to ${email}. Enter it to place your order.`,
    consent: (restaurant) => `I agree that ${restaurant} uses my details for this order.`,
    consent_missing: 'We need your consent to take the order.',
    order: 'Order voucher',
    total: 'Total',
    validity: 'Validity',
    validity_text: '6 months from payment',
    uncertain: 'The connection was lost, so we don’t know whether your order arrived. Please try again: you will not order twice.',
    try_again: 'Try again',
    failed: 'The order did not work. Please try again.',
    closed: 'Online orders for gift vouchers open soon.',
    sample: 'Sample: we are testing this page. Do not pay, the voucher is not valid.',
    order_number: 'Order number',
    voucher_number: 'Voucher number',
    valid_until: 'Valid until',
    paid: 'paid',
    keep_link: 'Keep this link: it always shows where your voucher stands. Don’t share it with others.',
    again: 'Order another voucher',
    refused: {
      menu: 'We are not selling the tasting menu at the moment. Please choose another voucher.',
      guests: 'The voucher is for 2 to 4 guests.',
      wine: 'The wine you chose is no longer available. Please choose again.',
      stay: 'The overnight stay you chose is no longer available. Please choose again.',
      value: 'We no longer sell a voucher for this amount. Please choose again.',
      post: 'Delivery by post is no longer available. Please choose another way.',
      pickup: 'Pickup is no longer available. Please choose another way.',
      price: 'The price has changed in the meantime. Please check the new total and order again.',
    },
    documents: 'Documents',
    document_names: { bon: 'Gift voucher', predracun: 'Pro-forma invoice', racun: 'Receipt' },
    document_states: { open: 'Awaiting payment', closed: 'Closed, the receipt replaces it', paid: 'Paid', later: 'Available after payment', ready: 'To print or show on your phone' },
    link_wrong: 'This link does not work. Open the link from our email or give us a call.',
    link_expired: 'This link has expired.',
    ticket: {
      awaiting_payment: { title: 'Thank you for your order', text: 'The voucher is valid once we receive your payment.' },
      paid: { title: 'The voucher is paid', text: 'Thank you! Tell us the voucher number when you visit.' },
      redeemed: { title: 'The voucher has been used', text: 'Thank you for your visit.' },
      void: { title: 'This order is no longer valid', text: 'This voucher can no longer be paid or used.' },
    },
  },
  it: {
    steps: {
      kind: { title: 'Buono', question: 'Cosa desiderate regalare?' },
      wine: { title: 'Vino', question: 'Volete aggiungere il vino?' },
      stay: { title: 'Pernottamento', question: 'Restate per la notte?' },
      delivery: { title: 'Consegna', question: 'Come volete ricevere il buono?' },
      details: { title: 'I vostri dati', question: 'Chi ordina?' },
    },
    title: 'Buono regalo',
    summary: 'Il vostro ordine',
    menu_kind: 'Menù degustazione',
    menu_hint: 'A scelta con vino e pernottamento',
    value_kind: 'Buono a valore',
    value_hint: 'L’importo che preferite',
    courses_label: 'Numero di portate',
    courses: 'portate',
    per_guest: 'a persona',
    guests_label: 'Numero di persone',
    fewer_guests: 'Una persona in meno',
    more_guests: 'Una persona in più',
    value_label: 'Valore del buono',
    less: 'Meno',
    more: 'Più',
    value_range: (min, max, step) => `Da ${min} a ${max}, a intervalli di ${step}`,
    no_wine: 'Senza vino',
    glasses: () => 'calici',
    from_courses: (count) => `da ${count} portate`,
    not_offered: 'non disponibile',
    wine_guests_label: 'Vino per quante persone?',
    wine_note: 'Il prezzo vale per il menù con vino, a persona.',
    stay_name: 'Pernottamento con colazione',
    per_night: (price) => `${price} a notte`,
    no_stay: 'Senza pernottamento',
    nights: (count) => (count === 1 ? 'notte' : 'notti'),
    fewer_nights: 'Una notte in meno',
    more_nights: 'Una notte in più',
    stay_two: 'Il pernottamento è per 2 persone.',
    stay_set: 'Il pernottamento è per 2 persone, quindi abbiamo impostato 2 persone.',
    stay_removed: 'Il pernottamento è possibile solo per 2 persone, quindi lo abbiamo tolto.',
    free: 'Gratis',
    street: 'Via e numero civico',
    postal_code: 'Codice postale',
    city: 'Località',
    postal_code_error: 'Inserite un codice postale di 4 cifre.',
    pay_note: 'Pagate con bonifico. Ricevete i dati subito dopo l’ordine.',
    signed_in: 'Ordinate come',
    code_sent: (email) => `Abbiamo inviato un codice a ${email}. Inseritelo per inviare l’ordine.`,
    consent: (restaurant) => `Accetto che ${restaurant} usi i miei dati per questo ordine.`,
    consent_missing: 'Per l’ordine ci serve il vostro consenso.',
    order: 'Ordina il buono',
    total: 'Totale',
    validity: 'Validità',
    validity_text: '6 mesi dal pagamento',
    uncertain: 'La connessione si è interrotta e non sappiamo se l’ordine è arrivato. Riprovate: non ordinerete due volte.',
    try_again: 'Riprova',
    failed: 'L’ordine non è riuscito. Riprovate.',
    closed: 'Gli ordini online dei buoni regalo apriranno presto.',
    sample: 'Campione: stiamo provando questa pagina. Non pagate, il buono non è valido.',
    order_number: 'Numero dell’ordine',
    voucher_number: 'Numero del buono',
    valid_until: 'Valido fino al',
    paid: 'pagato',
    keep_link: 'Conservate questo link: mostra sempre lo stato del vostro buono. Non condividetelo con altri.',
    again: 'Ordina un altro buono',
    refused: {
      menu: 'Al momento non vendiamo il menù degustazione. Scegliete un altro buono.',
      guests: 'Il buono è per 2–4 persone.',
      wine: 'Il vino scelto non è più disponibile. Scegliete di nuovo.',
      stay: 'Il pernottamento scelto non è più disponibile. Scegliete di nuovo.',
      value: 'Non vendiamo più un buono di questo importo. Scegliete di nuovo.',
      post: 'La spedizione per posta non è più disponibile. Scegliete un’altra consegna.',
      pickup: 'Il ritiro di persona non è più disponibile. Scegliete un’altra consegna.',
      price: 'Nel frattempo il prezzo è cambiato. Controllate il nuovo totale e ordinate di nuovo.',
    },
    documents: 'Documenti',
    document_names: { bon: 'Buono regalo', predracun: 'Fattura proforma', racun: 'Ricevuta' },
    document_states: { open: 'In attesa di pagamento', closed: 'Chiusa, vale la ricevuta', paid: 'Pagato', later: 'Disponibile dopo il pagamento', ready: 'Da stampare o mostrare sul telefono' },
    link_wrong: 'Questo link non funziona. Aprite il link dalla nostra e-mail o chiamateci.',
    link_expired: 'Questo link è scaduto.',
    ticket: {
      awaiting_payment: { title: 'Grazie per l’ordine', text: 'Il buono è valido al ricevimento del pagamento.' },
      paid: { title: 'Il buono è pagato', text: 'Grazie! Durante la visita comunicateci il numero del buono.' },
      redeemed: { title: 'Il buono è stato utilizzato', text: 'Grazie per la visita.' },
      void: { title: 'Questo ordine non è più valido', text: 'Questo buono non può più essere pagato o utilizzato.' },
    },
  },
  de: {
    steps: {
      kind: { title: 'Gutschein', question: 'Was möchten Sie schenken?' },
      wine: { title: 'Wein', question: 'Möchten Sie Wein dazu?' },
      stay: { title: 'Übernachtung', question: 'Bleiben Sie über Nacht?' },
      delivery: { title: 'Lieferung', question: 'Wie soll der Gutschein zu Ihnen kommen?' },
      details: { title: 'Ihre Daten', question: 'Wer bestellt?' },
    },
    title: 'Geschenkgutschein',
    summary: 'Ihre Bestellung',
    menu_kind: 'Degustationsmenü',
    menu_hint: 'Auf Wunsch mit Wein und Übernachtung',
    value_kind: 'Wertgutschein',
    value_hint: 'Ein Betrag Ihrer Wahl',
    courses_label: 'Anzahl der Gänge',
    courses: 'Gänge',
    per_guest: 'pro Person',
    guests_label: 'Anzahl der Personen',
    fewer_guests: 'Eine Person weniger',
    more_guests: 'Eine Person mehr',
    value_label: 'Wert des Gutscheins',
    less: 'Weniger',
    more: 'Mehr',
    value_range: (min, max, step) => `Von ${min} bis ${max}, in Schritten von ${step}`,
    no_wine: 'Ohne Wein',
    glasses: () => 'Gläser',
    from_courses: (count) => `ab ${count} Gängen`,
    not_offered: 'nicht verfügbar',
    wine_guests_label: 'Wein für wie viele Personen?',
    wine_note: 'Der Preis gilt für das Menü mit Wein pro Person.',
    stay_name: 'Übernachtung mit Frühstück',
    per_night: (price) => `${price} pro Nacht`,
    no_stay: 'Ohne Übernachtung',
    nights: (count) => (count === 1 ? 'Nacht' : 'Nächte'),
    fewer_nights: 'Eine Nacht weniger',
    more_nights: 'Eine Nacht mehr',
    stay_two: 'Die Übernachtung ist für 2 Personen.',
    stay_set: 'Die Übernachtung ist für 2 Personen, daher haben wir die Anzahl auf 2 gesetzt.',
    stay_removed: 'Die Übernachtung ist nur für 2 Personen möglich, daher haben wir sie entfernt.',
    free: 'Kostenlos',
    street: 'Straße und Hausnummer',
    postal_code: 'Postleitzahl',
    city: 'Ort',
    postal_code_error: 'Geben Sie eine 4-stellige Postleitzahl ein.',
    pay_note: 'Sie zahlen per Überweisung. Die Daten erhalten Sie gleich nach der Bestellung.',
    signed_in: 'Sie bestellen als',
    code_sent: (email) => `Wir haben einen Code an ${email} gesendet. Geben Sie ihn ein, um zu bestellen.`,
    consent: (restaurant) => `Ich bin einverstanden, dass ${restaurant} meine Daten für diese Bestellung verwendet.`,
    consent_missing: 'Für die Bestellung benötigen wir Ihr Einverständnis.',
    order: 'Gutschein bestellen',
    total: 'Gesamt',
    validity: 'Gültigkeit',
    validity_text: '6 Monate ab Zahlung',
    uncertain: 'Die Verbindung wurde unterbrochen, daher wissen wir nicht, ob Ihre Bestellung angekommen ist. Versuchen Sie es erneut: Sie bestellen nicht doppelt.',
    try_again: 'Erneut versuchen',
    failed: 'Die Bestellung hat nicht funktioniert. Bitte versuchen Sie es erneut.',
    closed: 'Online-Bestellungen von Gutscheinen sind bald möglich.',
    sample: 'Muster: Wir testen diese Seite. Bitte nicht bezahlen, der Gutschein ist nicht gültig.',
    order_number: 'Bestellnummer',
    voucher_number: 'Gutscheinnummer',
    valid_until: 'Gültig bis',
    paid: 'bezahlt',
    keep_link: 'Bewahren Sie diesen Link auf: Er zeigt immer den Stand Ihres Gutscheins. Geben Sie ihn nicht weiter.',
    again: 'Weiteren Gutschein bestellen',
    refused: {
      menu: 'Das Degustationsmenü verkaufen wir derzeit nicht. Bitte wählen Sie einen anderen Gutschein.',
      guests: 'Der Gutschein ist für 2 bis 4 Personen.',
      wine: 'Der gewählte Wein ist nicht mehr verfügbar. Bitte wählen Sie erneut.',
      stay: 'Die gewählte Übernachtung ist nicht mehr verfügbar. Bitte wählen Sie erneut.',
      value: 'Einen Gutschein über diesen Betrag verkaufen wir nicht mehr. Bitte wählen Sie erneut.',
      post: 'Der Postversand ist nicht mehr verfügbar. Bitte wählen Sie eine andere Lieferung.',
      pickup: 'Die Abholung ist nicht mehr verfügbar. Bitte wählen Sie eine andere Lieferung.',
      price: 'Der Preis hat sich inzwischen geändert. Bitte prüfen Sie den neuen Betrag und bestellen Sie erneut.',
    },
    documents: 'Dokumente',
    document_names: { bon: 'Geschenkgutschein', predracun: 'Proforma-Rechnung', racun: 'Rechnung' },
    document_states: { open: 'Wartet auf Zahlung', closed: 'Abgeschlossen, es gilt die Rechnung', paid: 'Bezahlt', later: 'Nach der Zahlung verfügbar', ready: 'Zum Drucken oder auf dem Handy' },
    link_wrong: 'Dieser Link funktioniert nicht. Öffnen Sie den Link aus unserer E-Mail oder rufen Sie uns an.',
    link_expired: 'Dieser Link ist abgelaufen.',
    ticket: {
      awaiting_payment: { title: 'Vielen Dank für Ihre Bestellung', text: 'Der Gutschein ist gültig, sobald Ihre Zahlung eingegangen ist.' },
      paid: { title: 'Der Gutschein ist bezahlt', text: 'Vielen Dank! Nennen Sie uns bei Ihrem Besuch die Gutscheinnummer.' },
      redeemed: { title: 'Der Gutschein wurde eingelöst', text: 'Vielen Dank für Ihren Besuch.' },
      void: { title: 'Diese Bestellung ist nicht mehr gültig', text: 'Dieser Gutschein kann nicht mehr bezahlt oder eingelöst werden.' },
    },
  },
}
