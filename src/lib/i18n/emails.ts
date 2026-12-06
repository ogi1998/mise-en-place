import type { Language } from './languages'

/** Texts of guest emails. For HTML, pass values that are already escaped: these functions only place them. */
export type EmailTexts = {
  hello: (name: string) => string

  booking_subject: (restaurant: string) => string
  booking_title: string
  booking_intro: string
  booking_not_confirmed: string
  date: string
  time: string
  guests: string
  reference: string

  voucher: string
  voucher_number: string
  order_subject: (restaurant: string) => string
  order_title: string
  order_intro: string
  order_item: string
  order_delivery: string
  bank_title: string
  bank_after: string
  bank_later: (email: string) => string
  questions: string

  valid_until: (date: string) => string
  ready_subject: (restaurant: string) => string
  ready_body: string
  print_subject: (restaurant: string) => string
  print_body: string
  print_how: string
  post_subject: (restaurant: string) => string
  post_body: string
  welcome: string
}

const sl: EmailTexts = {
  hello: (name) => `Pozdravljeni, ${name}!`,
  booking_subject: (r) => `Prejeli smo vašo rezervacijo – ${r}`,
  booking_title: 'Prejeli smo vašo rezervacijo',
  booking_intro: 'Hvala za rezervacijo. Restavracija jo bo pregledala in se vam oglasila.',
  booking_not_confirmed: 'Termin še ni potrjen.',
  date: 'Datum',
  time: 'Ura',
  guests: 'Število gostov',
  reference: 'Referenca',
  voucher: 'Darilni bon',
  voucher_number: 'Številka bona',
  order_subject: (r) => `Prejeli smo vaše naročilo darilnega bona – ${r}`,
  order_title: 'Naročilo je prejeto',
  order_intro: 'Hvala! Prejeli smo vaše naročilo darilnega bona.',
  order_item: 'Bon',
  order_delivery: 'Dostava',
  bank_title: 'Podatki za nakazilo',
  bank_after: 'Bon začne veljati, ko prejmemo plačilo.',
  bank_later: (email) => `Navodila za plačilo vam bomo kmalu poslali na ${email}.`,
  questions: 'Imate vprašanje? Obrnite se na restavracijo.',
  valid_until: (date) => `Velja do ${date}`,
  ready_subject: (r) => `Vaš darilni bon je pripravljen – ${r}`,
  ready_body: 'Vaš darilni bon je pripravljen. Ob obisku pokažite zgornjo številko.',
  print_subject: (r) => `Vaš darilni bon je pripravljen za tisk – ${r}`,
  print_body: 'Vaš darilni bon je pripravljen. To sporočilo natisnite ali shranite kot PDF.',
  print_how: 'Tiskanje: izberite Datoteka → Natisni (Ctrl+P ali ⌘+P). Za PDF kot tiskalnik izberite »Shrani kot PDF«.',
  post_subject: (r) => `Vaš darilni bon je na poti – ${r}`,
  post_body: 'Vaš darilni bon pripravljamo in ga bomo poslali po pošti.',
  welcome: 'Veselimo se vašega obiska!',
}

const en: EmailTexts = {
  hello: (name) => `Hello ${name},`,
  booking_subject: (r) => `We received your booking request – ${r}`,
  booking_title: 'We received your booking request',
  booking_intro: 'Thank you for your request. The restaurant will review it and get back to you.',
  booking_not_confirmed: 'Your table is not confirmed yet.',
  date: 'Date',
  time: 'Time',
  guests: 'Guests',
  reference: 'Reference',
  voucher: 'Gift voucher',
  voucher_number: 'Voucher number',
  order_subject: (r) => `We received your gift voucher order – ${r}`,
  order_title: 'Order received',
  order_intro: 'Thank you! We received your gift voucher order.',
  order_item: 'Voucher',
  order_delivery: 'Delivery',
  bank_title: 'Bank transfer details',
  bank_after: 'The voucher becomes valid when we receive the payment.',
  bank_later: (email) => `We will send the payment instructions to ${email} shortly.`,
  questions: 'Questions? Contact the restaurant.',
  valid_until: (date) => `Valid until ${date}`,
  ready_subject: (r) => `Your gift voucher is ready – ${r}`,
  ready_body: 'Your gift voucher is ready. Show the number above when you visit.',
  print_subject: (r) => `Your gift voucher is ready to print – ${r}`,
  print_body: 'Your gift voucher is ready. Print this email or save it as a PDF.',
  print_how: 'To print: File → Print (Ctrl+P or ⌘+P). For a PDF, choose “Save as PDF” as the printer.',
  post_subject: (r) => `Your gift voucher is on its way – ${r}`,
  post_body: 'We are preparing your gift voucher and will send it by post.',
  welcome: 'We look forward to your visit!',
}

const it: EmailTexts = {
  hello: (name) => `Buongiorno ${name},`,
  booking_subject: (r) => `Abbiamo ricevuto la vostra richiesta di prenotazione – ${r}`,
  booking_title: 'Abbiamo ricevuto la vostra richiesta',
  booking_intro: 'Grazie per la richiesta. Il ristorante la esaminerà e vi risponderà.',
  booking_not_confirmed: 'Il tavolo non è ancora confermato.',
  date: 'Data',
  time: 'Ora',
  guests: 'Ospiti',
  reference: 'Riferimento',
  voucher: 'Buono regalo',
  voucher_number: 'Numero del buono',
  order_subject: (r) => `Abbiamo ricevuto il vostro ordine di un buono regalo – ${r}`,
  order_title: 'Ordine ricevuto',
  order_intro: 'Grazie! Abbiamo ricevuto il vostro ordine di un buono regalo.',
  order_item: 'Buono',
  order_delivery: 'Consegna',
  bank_title: 'Dati per il bonifico',
  bank_after: 'Il buono sarà valido al ricevimento del pagamento.',
  bank_later: (email) => `Invieremo a breve le istruzioni per il pagamento a ${email}.`,
  questions: 'Avete domande? Contattate il ristorante.',
  valid_until: (date) => `Valido fino al ${date}`,
  ready_subject: (r) => `Il vostro buono regalo è pronto – ${r}`,
  ready_body: 'Il vostro buono regalo è pronto. Durante la visita mostrate il numero qui sopra.',
  print_subject: (r) => `Il vostro buono regalo è pronto per la stampa – ${r}`,
  print_body: 'Il vostro buono regalo è pronto. Stampate questa e-mail o salvatela in PDF.',
  print_how: 'Per stampare: File → Stampa (Ctrl+P o ⌘+P). Per il PDF scegliete «Salva come PDF» come stampante.',
  post_subject: (r) => `Il vostro buono regalo è in arrivo – ${r}`,
  post_body: 'Stiamo preparando il vostro buono regalo e lo spediremo per posta.',
  welcome: 'Vi aspettiamo con piacere!',
}

const de: EmailTexts = {
  hello: (name) => `Guten Tag ${name},`,
  booking_subject: (r) => `Wir haben Ihre Reservierungsanfrage erhalten – ${r}`,
  booking_title: 'Wir haben Ihre Anfrage erhalten',
  booking_intro: 'Vielen Dank für Ihre Anfrage. Das Restaurant prüft sie und meldet sich bei Ihnen.',
  booking_not_confirmed: 'Ihr Tisch ist noch nicht bestätigt.',
  date: 'Datum',
  time: 'Uhrzeit',
  guests: 'Gäste',
  reference: 'Referenz',
  voucher: 'Geschenkgutschein',
  voucher_number: 'Gutscheinnummer',
  order_subject: (r) => `Wir haben Ihre Gutscheinbestellung erhalten – ${r}`,
  order_title: 'Bestellung erhalten',
  order_intro: 'Vielen Dank! Wir haben Ihre Gutscheinbestellung erhalten.',
  order_item: 'Gutschein',
  order_delivery: 'Versand',
  bank_title: 'Angaben für die Überweisung',
  bank_after: 'Der Gutschein wird mit dem Zahlungseingang gültig.',
  bank_later: (email) => `Die Zahlungsangaben senden wir Ihnen in Kürze an ${email}.`,
  questions: 'Haben Sie Fragen? Wenden Sie sich an das Restaurant.',
  valid_until: (date) => `Gültig bis ${date}`,
  ready_subject: (r) => `Ihr Geschenkgutschein ist fertig – ${r}`,
  ready_body: 'Ihr Geschenkgutschein ist fertig. Zeigen Sie bei Ihrem Besuch die Nummer oben vor.',
  print_subject: (r) => `Ihr Geschenkgutschein ist druckbereit – ${r}`,
  print_body: 'Ihr Geschenkgutschein ist fertig. Drucken Sie diese E-Mail oder speichern Sie sie als PDF.',
  print_how: 'Drucken: Datei → Drucken (Strg+P oder ⌘+P). Für ein PDF wählen Sie „Als PDF speichern“ als Drucker.',
  post_subject: (r) => `Ihr Geschenkgutschein ist unterwegs – ${r}`,
  post_body: 'Wir bereiten Ihren Geschenkgutschein vor und senden ihn per Post.',
  welcome: 'Wir freuen uns auf Ihren Besuch!',
}

export const EMAIL_TEXTS: Record<Language, EmailTexts> = { sl, en, it, de }
