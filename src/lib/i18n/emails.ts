import type { Language } from './languages'

/** `subject` gets the restaurant's name. */
type BookingMessage = { subject: (restaurant: string) => string; title: string; intro: string }

/** `subject` gets the event's name. */
type EventMessage = { subject: (event: string) => string; title: string; intro: string }

/** Texts of guest emails, as plain text; the layout (src/lib/messages/layout.ts) escapes them. */
export type EmailTexts = {
  /** null = no name we can safely repeat */
  hello: (name: string | null) => string

  booking_subject: (restaurant: string) => string
  booking_title: string
  booking_intro: string
  booking_not_confirmed: string
  booking_hold: string
  /** The button to the private link. */
  booking_open: string
  booking_confirmed: BookingMessage
  booking_declined: BookingMessage
  booking_cancelled: BookingMessage
  booking_moved: BookingMessage
  /** The old time of a moved booking. */
  booking_before: string
  booking_moved_note: string
  /** Staff accepted a booking with a package: the guest pays now. */
  booking_payment: BookingMessage
  booking_pay_in_time: string
  booking_link_pay: string
  booking_unpaid: BookingMessage
  booking_unpaid_note: string
  voucher_unpaid: BookingMessage
  /** In the first message, when the guest added a package. */
  booking_package_next: string
  package: string
  package_price: string
  package_paid: string
  /** Above what staff wrote to the guest. */
  booking_message: string
  booking_other: string
  /** The button to the booking page. */
  booking_again: string
  date: string
  time: string
  guests: string
  reference: string

  voucher: string
  voucher_number: string
  order_number: string
  /** Practice mode: in front of the subject and the text. */
  sample: string
  sample_note: string
  validity: string
  validity_unpaid: string
  order_subject: (restaurant: string) => string
  order_title: string
  order_intro: string
  order_item: string
  order_delivery: string
  bank_title: string
  bank_after: string
  bank_later: string
  questions: string

  valid_until: string
  ready_subject: (restaurant: string) => string
  ready_body: string
  print_subject: (restaurant: string) => string
  print_body: string
  /** The button to the private link. */
  voucher_open: string
  pickup_subject: (restaurant: string) => string
  pickup_body: string
  post_subject: (restaurant: string) => string
  post_body: string
  welcome: string

  event: {
    /** Button to the guest's private link, and what it shows. */
    open: string
    link_note: string
    link_note_pay: string
    event: string
    places: string
    pay_in_time: string
    refund: string
    do_not_pay: string
    held: EventMessage
    signed_up: EventMessage
    waiting: EventMessage
    cancelled: EventMessage
    too_late: EventMessage
  }
}

const sl: EmailTexts = {
  hello: (name) => (name ? `Pozdravljeni, ${name}!` : 'Pozdravljeni!'),
  booking_subject: (r) => `Prejeli smo vašo rezervacijo – ${r}`,
  booking_title: 'Prejeli smo vašo rezervacijo',
  booking_intro: 'Hvala za rezervacijo. Restavracija jo bo pregledala in se vam oglasila.',
  booking_not_confirmed: 'Termin še ni potrjen.',
  booking_hold: 'Mizo zadržimo 15 minut po dogovorjeni uri.',
  booking_open: 'Poglejte ali odpovejte rezervacijo',
  booking_confirmed: { subject: (r) => `Vaša miza je potrjena – ${r}`, title: 'Vaša miza je potrjena', intro: 'Vašo rezervacijo smo potrdili. Veselimo se vašega obiska.' },
  booking_declined: { subject: (r) => `Mize žal ne moremo potrditi – ${r}`, title: 'Mize žal ne moremo potrditi', intro: 'Hvala za povpraševanje. Za izbrani termin vam žal ne moremo potrditi mize.' },
  booking_cancelled: { subject: (r) => `Vaša rezervacija je odpovedana – ${r}`, title: 'Vaša rezervacija je odpovedana', intro: 'Spodnjo rezervacijo smo odpovedali. Miza ni več rezervirana.' },
  booking_moved: { subject: (r) => `Vaša rezervacija ima nov termin – ${r}`, title: 'Vaša rezervacija ima nov termin', intro: 'Vašo rezervacijo smo prestavili. Novi termin je:' },
  booking_before: 'Prejšnji termin',
  booking_moved_note: 'Če vam novi termin ne ustreza, se obrnite na restavracijo.',
  booking_payment: { subject: (r) => `Paket še plačajte – ${r}`, title: 'Sprejeli smo vašo rezervacijo, paket še plačajte', intro: 'Mizo in paket držimo za vas. Rezervacija bo potrjena, ko prejmemo plačilo.' },
  booking_pay_in_time: 'Če plačila ne prejmemo pravočasno, se rezervacija sprosti.',
  booking_link_pay: 'Na povezavi je tudi UPN QR koda za plačilo.',
  booking_unpaid: { subject: (r) => `Rezervacija ne velja več – ${r}`, title: 'Rezervacija ne velja več', intro: 'Plačila za paket nismo prejeli pravočasno, zato smo rezervacijo sprostili.' },
  booking_unpaid_note: 'Če ste že plačali, se obrnite na restavracijo.',
  voucher_unpaid: { subject: (r) => `Naročilo bona ne velja več – ${r}`, title: 'Naročilo bona ne velja več', intro: 'Plačila za darilni bon nismo prejeli pravočasno, zato naročilo ne velja več. Prosimo, da ga ne plačate.' },
  booking_package_next: 'Ko restavracija sprejme povpraševanje, vam pošljemo podatke za plačilo paketa.',
  package: 'Paket',
  package_price: 'Cena paketa',
  package_paid: 'plačano',
  booking_message: 'Sporočilo restavracije',
  booking_other: 'Izberite drug termin ali se obrnite na restavracijo.',
  booking_again: 'Izberite drug termin',
  date: 'Datum',
  time: 'Ura',
  guests: 'Število gostov',
  reference: 'Referenca',
  voucher: 'Darilni bon',
  voucher_number: 'Številka bona',
  order_number: 'Številka naročila',
  sample: 'VZOREC',
  sample_note: 'To je preizkusno sporočilo. Ne plačujte, bon ne velja.',
  validity: 'Veljavnost',
  validity_unpaid: '6 mesecev od plačila',
  order_subject: (r) => `Prejeli smo vaše naročilo darilnega bona – ${r}`,
  order_title: 'Naročilo je prejeto',
  order_intro: 'Hvala! Prejeli smo vaše naročilo darilnega bona.',
  order_item: 'Bon',
  order_delivery: 'Dostava',
  bank_title: 'Podatki za nakazilo',
  bank_after: 'Bon začne veljati, ko prejmemo plačilo.',
  bank_later: 'Navodila za plačilo vam bomo kmalu poslali po e-pošti.',
  questions: 'Imate vprašanje? Obrnite se na restavracijo.',
  valid_until: 'Velja do',
  ready_subject: (r) => `Vaš darilni bon je pripravljen – ${r}`,
  ready_body: 'Vaš darilni bon je pripravljen. Odprite ga s spodnjim gumbom, nato ga natisnite ali ob obisku pokažite na telefonu.',
  print_subject: (r) => `Vaš darilni bon je pripravljen za tisk – ${r}`,
  print_body: 'Vaš darilni bon je pripravljen. Odprite ga s spodnjim gumbom in ga natisnite.',
  voucher_open: 'Odprite svoje naročilo',
  pickup_subject: (r) => `Vaš darilni bon je pripravljen za prevzem – ${r}`,
  pickup_body: 'Vaš darilni bon je plačan. Natisnjen vas čaka v restavraciji.',
  post_subject: (r) => `Vaš darilni bon je na poti – ${r}`,
  post_body: 'Vaš darilni bon pripravljamo in ga bomo poslali po pošti.',
  welcome: 'Veselimo se vašega obiska!',
  event: {
    open: 'Odpri prijavo',
    link_note: 'Na povezavi vedno vidite stanje svoje prijave.',
    link_note_pay: 'Na povezavi sta tudi UPN QR koda in stanje vaše prijave.',
    event: 'Dogodek',
    places: 'Število mest',
    pay_in_time: 'Če plačila ne prejmemo pravočasno, se mesto sprosti.',
    refund: 'Vaše plačilo vam bomo vrnili. Restavracija se vam bo oglasila.',
    do_not_pay: 'Če še niste plačali, prosimo, ne plačujte. Če ste že, se vam bo restavracija oglasila glede vračila.',
    held: { subject: (e) => `Mesto držimo za vas: ${e}`, title: 'Mesto držimo za vas', intro: 'Za vas držimo mesto na spodnjem dogodku. Potrjeno bo, ko prejmemo plačilo.' },
    signed_up: { subject: (e) => `Prijavljeni ste: ${e}`, title: 'Prijavljeni ste', intro: 'Vaše mesto je potrjeno. Plačati vam ni treba ničesar.' },
    waiting: { subject: (e) => `Na čakalni listi: ${e}`, title: 'Ste na čakalni listi', intro: 'Dogodek je trenutno zaseden. Ko se sprosti mesto za vas, se vam oglasimo. Zdaj vam ni treba ničesar plačati.' },
    cancelled: { subject: (e) => `Odpovedano: ${e}`, title: 'Dogodek je odpovedan', intro: 'Žal smo spodnji dogodek odpovedali. Vaša prijava ne velja več.' },
    too_late: { subject: (e) => `Plačilo je prispelo prepozno: ${e}`, title: 'Vaše plačilo je prispelo prepozno', intro: 'Vaše plačilo smo prejeli, vendar prijava takrat ni več veljala. Restavracija bo zadevo pregledala in se vam oglasila.' },
  },
}

const en: EmailTexts = {
  hello: (name) => (name ? `Hello ${name},` : 'Hello,'),
  booking_subject: (r) => `We received your booking request – ${r}`,
  booking_title: 'We received your booking request',
  booking_intro: 'Thank you for your request. The restaurant will review it and get back to you.',
  booking_not_confirmed: 'Your table is not confirmed yet.',
  booking_hold: 'We hold your table for 15 minutes after the booked time.',
  booking_open: 'See or cancel your booking',
  booking_confirmed: { subject: (r) => `Your table is confirmed – ${r}`, title: 'Your table is confirmed', intro: 'We have confirmed your booking. We look forward to seeing you.' },
  booking_declined: { subject: (r) => `Sorry, we can’t confirm a table – ${r}`, title: 'Sorry, we can’t confirm a table', intro: 'Thank you for your request. Unfortunately we can’t confirm a table for the time you chose.' },
  booking_cancelled: { subject: (r) => `Your booking is cancelled – ${r}`, title: 'Your booking is cancelled', intro: 'We have cancelled the booking below. The table is no longer booked.' },
  booking_moved: { subject: (r) => `Your booking has a new time – ${r}`, title: 'Your booking has a new time', intro: 'We have moved your booking. This is the new time:' },
  booking_before: 'Before',
  booking_moved_note: 'If the new time doesn’t suit you, please contact the restaurant.',
  booking_payment: { subject: (r) => `Please pay for your package – ${r}`, title: 'We accepted your booking, please pay for the package', intro: 'We are holding the table and the package for you. Your booking is confirmed once we receive the payment.' },
  booking_pay_in_time: 'If the payment does not arrive in time, the booking is released.',
  booking_link_pay: 'The link also has the UPN QR code for the payment.',
  booking_unpaid: { subject: (r) => `Your booking is no longer valid – ${r}`, title: 'Your booking is no longer valid', intro: 'We did not receive the payment for the package in time, so we released the booking.' },
  booking_unpaid_note: 'If you have already paid, please contact the restaurant.',
  voucher_unpaid: { subject: (r) => `Your voucher order is no longer valid – ${r}`, title: 'Your voucher order is no longer valid', intro: 'We did not receive the payment for the gift voucher in time, so the order is no longer valid. Please don’t pay for it any more.' },
  booking_package_next: 'Once the restaurant accepts your request, we send you the payment details for the package.',
  package: 'Package',
  package_price: 'Price of the package',
  package_paid: 'paid',
  booking_message: 'Message from the restaurant',
  booking_other: 'Please choose another time or contact the restaurant.',
  booking_again: 'Choose another time',
  date: 'Date',
  time: 'Time',
  guests: 'Guests',
  reference: 'Reference',
  voucher: 'Gift voucher',
  voucher_number: 'Voucher number',
  order_number: 'Order number',
  sample: 'SAMPLE',
  sample_note: 'This is a test message. Do not pay, the voucher is not valid.',
  validity: 'Validity',
  validity_unpaid: '6 months from payment',
  order_subject: (r) => `We received your gift voucher order – ${r}`,
  order_title: 'Order received',
  order_intro: 'Thank you! We received your gift voucher order.',
  order_item: 'Voucher',
  order_delivery: 'Delivery',
  bank_title: 'Bank transfer details',
  bank_after: 'The voucher becomes valid when we receive the payment.',
  bank_later: 'We will send you the payment instructions by email shortly.',
  questions: 'Questions? Contact the restaurant.',
  valid_until: 'Valid until',
  ready_subject: (r) => `Your gift voucher is ready – ${r}`,
  ready_body: 'Your gift voucher is ready. Open it with the button below, then print it or show it on your phone when you visit.',
  print_subject: (r) => `Your gift voucher is ready to print – ${r}`,
  print_body: 'Your gift voucher is ready. Open it with the button below and print it.',
  voucher_open: 'Open your order',
  pickup_subject: (r) => `Your gift voucher is ready for pickup – ${r}`,
  pickup_body: 'Your gift voucher is paid. You can collect the printed voucher at the restaurant.',
  post_subject: (r) => `Your gift voucher is on its way – ${r}`,
  post_body: 'We are preparing your gift voucher and will send it by post.',
  welcome: 'We look forward to your visit!',
  event: {
    open: 'Open your signup',
    link_note: 'The link always shows where your signup stands.',
    link_note_pay: 'The link also has the UPN QR code and shows where your signup stands.',
    event: 'Event',
    places: 'Places',
    pay_in_time: 'If the payment does not arrive in time, the place becomes free again.',
    refund: 'We will refund your payment. The restaurant will contact you.',
    do_not_pay: 'If you have not paid yet, please do not. If you have, the restaurant will contact you about the refund.',
    held: { subject: (e) => `We are holding your place: ${e}`, title: 'We are holding your place', intro: 'We are holding a place for you at the event below. It is confirmed once we receive your payment.' },
    signed_up: { subject: (e) => `You are signed up: ${e}`, title: 'You are signed up', intro: 'Your place is confirmed. There is nothing to pay.' },
    waiting: { subject: (e) => `On the waiting list: ${e}`, title: 'You are on the waiting list', intro: 'The event is full at the moment. We will contact you when a place becomes free for you. There is nothing to pay now.' },
    cancelled: { subject: (e) => `Cancelled: ${e}`, title: 'The event is cancelled', intro: 'We are sorry, but we had to cancel the event below. Your signup is no longer valid.' },
    too_late: { subject: (e) => `Your payment arrived too late: ${e}`, title: 'Your payment arrived too late', intro: 'We received your payment, but your signup was no longer valid by then. The restaurant will look into it and contact you.' },
  },
}

const it: EmailTexts = {
  hello: (name) => (name ? `Buongiorno ${name},` : 'Buongiorno,'),
  booking_subject: (r) => `Abbiamo ricevuto la vostra richiesta di prenotazione – ${r}`,
  booking_title: 'Abbiamo ricevuto la vostra richiesta',
  booking_intro: 'Grazie per la richiesta. Il ristorante la esaminerà e vi risponderà.',
  booking_not_confirmed: 'Il tavolo non è ancora confermato.',
  booking_hold: 'Teniamo il tavolo per 15 minuti dopo l’orario prenotato.',
  booking_open: 'Vedete o annullate la prenotazione',
  booking_confirmed: { subject: (r) => `Il vostro tavolo è confermato – ${r}`, title: 'Il vostro tavolo è confermato', intro: 'Abbiamo confermato la vostra prenotazione. Vi aspettiamo con piacere.' },
  booking_declined: { subject: (r) => `Purtroppo non possiamo confermare il tavolo – ${r}`, title: 'Purtroppo non possiamo confermare il tavolo', intro: 'Grazie per la richiesta. Purtroppo non possiamo confermare un tavolo per l’orario scelto.' },
  booking_cancelled: { subject: (r) => `La vostra prenotazione è annullata – ${r}`, title: 'La vostra prenotazione è annullata', intro: 'Abbiamo annullato la prenotazione qui sotto. Il tavolo non è più prenotato.' },
  booking_moved: { subject: (r) => `La vostra prenotazione ha un nuovo orario – ${r}`, title: 'La vostra prenotazione ha un nuovo orario', intro: 'Abbiamo spostato la vostra prenotazione. Ecco il nuovo orario:' },
  booking_before: 'Prima',
  booking_moved_note: 'Se il nuovo orario non vi va bene, contattate il ristorante.',
  booking_payment: { subject: (r) => `Pagate il vostro pacchetto – ${r}`, title: 'Abbiamo accettato la prenotazione, ora pagate il pacchetto', intro: 'Teniamo per voi il tavolo e il pacchetto. La prenotazione sarà confermata al ricevimento del pagamento.' },
  booking_pay_in_time: 'Se il pagamento non arriva in tempo, la prenotazione decade.',
  booking_link_pay: 'Nel link trovate anche il codice QR UPN per il pagamento.',
  booking_unpaid: { subject: (r) => `La prenotazione non è più valida – ${r}`, title: 'La prenotazione non è più valida', intro: 'Non abbiamo ricevuto in tempo il pagamento del pacchetto, quindi la prenotazione è decaduta.' },
  booking_unpaid_note: 'Se avete già pagato, contattate il ristorante.',
  voucher_unpaid: { subject: (r) => `L’ordine del buono non è più valido – ${r}`, title: 'L’ordine del buono non è più valido', intro: 'Non abbiamo ricevuto in tempo il pagamento del buono regalo, quindi l’ordine non è più valido. Vi preghiamo di non pagarlo più.' },
  booking_package_next: 'Quando il ristorante accetta la richiesta, vi inviamo i dati per il pagamento del pacchetto.',
  package: 'Pacchetto',
  package_price: 'Prezzo del pacchetto',
  package_paid: 'pagato',
  booking_message: 'Messaggio del ristorante',
  booking_other: 'Scegliete un altro orario o contattate il ristorante.',
  booking_again: 'Scegliete un altro orario',
  date: 'Data',
  time: 'Ora',
  guests: 'Ospiti',
  reference: 'Riferimento',
  voucher: 'Buono regalo',
  voucher_number: 'Numero del buono',
  order_number: 'Numero dell’ordine',
  sample: 'CAMPIONE',
  sample_note: 'Questo è un messaggio di prova. Non pagate, il buono non è valido.',
  validity: 'Validità',
  validity_unpaid: '6 mesi dal pagamento',
  order_subject: (r) => `Abbiamo ricevuto il vostro ordine di un buono regalo – ${r}`,
  order_title: 'Ordine ricevuto',
  order_intro: 'Grazie! Abbiamo ricevuto il vostro ordine di un buono regalo.',
  order_item: 'Buono',
  order_delivery: 'Consegna',
  bank_title: 'Dati per il bonifico',
  bank_after: 'Il buono sarà valido al ricevimento del pagamento.',
  bank_later: 'Vi invieremo a breve le istruzioni per il pagamento via e-mail.',
  questions: 'Avete domande? Contattate il ristorante.',
  valid_until: 'Valido fino al',
  ready_subject: (r) => `Il vostro buono regalo è pronto – ${r}`,
  ready_body: 'Il vostro buono regalo è pronto. Apritelo con il pulsante qui sotto, poi stampatelo o mostratelo sul telefono durante la visita.',
  print_subject: (r) => `Il vostro buono regalo è pronto per la stampa – ${r}`,
  print_body: 'Il vostro buono regalo è pronto. Apritelo con il pulsante qui sotto e stampatelo.',
  voucher_open: 'Aprite il vostro ordine',
  pickup_subject: (r) => `Il vostro buono regalo è pronto per il ritiro – ${r}`,
  pickup_body: 'Il vostro buono regalo è pagato. Potete ritirare il buono stampato al ristorante.',
  post_subject: (r) => `Il vostro buono regalo è in arrivo – ${r}`,
  post_body: 'Stiamo preparando il vostro buono regalo e lo spediremo per posta.',
  welcome: 'Vi aspettiamo con piacere!',
  event: {
    open: 'Aprite la vostra iscrizione',
    link_note: 'Il link mostra sempre lo stato della vostra iscrizione.',
    link_note_pay: 'Nel link trovate anche il codice QR UPN e lo stato della vostra iscrizione.',
    event: 'Evento',
    places: 'Posti',
    pay_in_time: 'Se il pagamento non arriva in tempo, il posto torna disponibile.',
    refund: 'Vi rimborseremo il pagamento. Il ristorante vi contatterà.',
    do_not_pay: 'Se non avete ancora pagato, vi preghiamo di non farlo. Se avete già pagato, il ristorante vi contatterà per il rimborso.',
    held: { subject: (e) => `Vi teniamo il posto: ${e}`, title: 'Vi teniamo il posto', intro: 'Vi teniamo un posto per l’evento qui sotto. Sarà confermato al ricevimento del pagamento.' },
    signed_up: { subject: (e) => `Siete iscritti: ${e}`, title: 'Siete iscritti', intro: 'Il vostro posto è confermato. Non dovete pagare nulla.' },
    waiting: { subject: (e) => `In lista d’attesa: ${e}`, title: 'Siete in lista d’attesa', intro: 'Al momento l’evento è al completo. Vi contatteremo quando si libera un posto per voi. Per ora non dovete pagare nulla.' },
    cancelled: { subject: (e) => `Annullato: ${e}`, title: 'L’evento è annullato', intro: 'Ci dispiace, abbiamo dovuto annullare l’evento qui sotto. La vostra iscrizione non è più valida.' },
    too_late: { subject: (e) => `Il pagamento è arrivato in ritardo: ${e}`, title: 'Il vostro pagamento è arrivato in ritardo', intro: 'Abbiamo ricevuto il vostro pagamento, ma l’iscrizione non era più valida. Il ristorante verificherà e vi contatterà.' },
  },
}

const de: EmailTexts = {
  hello: (name) => (name ? `Guten Tag ${name},` : 'Guten Tag,'),
  booking_subject: (r) => `Wir haben Ihre Reservierungsanfrage erhalten – ${r}`,
  booking_title: 'Wir haben Ihre Anfrage erhalten',
  booking_intro: 'Vielen Dank für Ihre Anfrage. Das Restaurant prüft sie und meldet sich bei Ihnen.',
  booking_not_confirmed: 'Ihr Tisch ist noch nicht bestätigt.',
  booking_hold: 'Wir halten Ihren Tisch 15 Minuten nach der reservierten Zeit frei.',
  booking_open: 'Reservierung ansehen oder stornieren',
  booking_confirmed: { subject: (r) => `Ihr Tisch ist bestätigt – ${r}`, title: 'Ihr Tisch ist bestätigt', intro: 'Wir haben Ihre Reservierung bestätigt und freuen uns auf Ihren Besuch.' },
  booking_declined: { subject: (r) => `Leider können wir keinen Tisch bestätigen – ${r}`, title: 'Leider können wir keinen Tisch bestätigen', intro: 'Vielen Dank für Ihre Anfrage. Für die gewählte Zeit können wir Ihnen leider keinen Tisch bestätigen.' },
  booking_cancelled: { subject: (r) => `Ihre Reservierung ist storniert – ${r}`, title: 'Ihre Reservierung ist storniert', intro: 'Wir haben die folgende Reservierung storniert. Der Tisch ist nicht mehr reserviert.' },
  booking_moved: { subject: (r) => `Ihre Reservierung wurde verschoben – ${r}`, title: 'Ihre Reservierung wurde verschoben', intro: 'Wir haben Ihre Reservierung verschoben. Der neue Termin:' },
  booking_before: 'Bisher',
  booking_moved_note: 'Wenn Ihnen der neue Termin nicht passt, wenden Sie sich bitte an das Restaurant.',
  booking_payment: { subject: (r) => `Bitte bezahlen Sie Ihr Paket – ${r}`, title: 'Wir haben Ihre Reservierung angenommen, bitte bezahlen Sie das Paket', intro: 'Wir halten den Tisch und das Paket für Sie frei. Die Reservierung ist bestätigt, sobald die Zahlung eingegangen ist.' },
  booking_pay_in_time: 'Wenn die Zahlung nicht rechtzeitig eingeht, verfällt die Reservierung.',
  booking_link_pay: 'Unter dem Link finden Sie auch den UPN-QR-Code für die Zahlung.',
  booking_unpaid: { subject: (r) => `Ihre Reservierung ist nicht mehr gültig – ${r}`, title: 'Ihre Reservierung ist nicht mehr gültig', intro: 'Die Zahlung für das Paket ist nicht rechtzeitig eingegangen, daher ist die Reservierung verfallen.' },
  booking_unpaid_note: 'Wenn Sie bereits bezahlt haben, wenden Sie sich bitte an das Restaurant.',
  voucher_unpaid: { subject: (r) => `Ihre Gutscheinbestellung ist nicht mehr gültig – ${r}`, title: 'Ihre Gutscheinbestellung ist nicht mehr gültig', intro: 'Die Zahlung für den Geschenkgutschein ist nicht rechtzeitig eingegangen, daher ist die Bestellung nicht mehr gültig. Bitte bezahlen Sie sie nicht mehr.' },
  booking_package_next: 'Sobald das Restaurant Ihre Anfrage annimmt, senden wir Ihnen die Zahlungsdaten für das Paket.',
  package: 'Paket',
  package_price: 'Preis des Pakets',
  package_paid: 'bezahlt',
  booking_message: 'Nachricht des Restaurants',
  booking_other: 'Bitte wählen Sie eine andere Zeit oder wenden Sie sich an das Restaurant.',
  booking_again: 'Andere Zeit wählen',
  date: 'Datum',
  time: 'Uhrzeit',
  guests: 'Gäste',
  reference: 'Referenz',
  voucher: 'Geschenkgutschein',
  voucher_number: 'Gutscheinnummer',
  order_number: 'Bestellnummer',
  sample: 'MUSTER',
  sample_note: 'Dies ist eine Testnachricht. Bitte nicht bezahlen, der Gutschein ist nicht gültig.',
  validity: 'Gültigkeit',
  validity_unpaid: '6 Monate ab Zahlung',
  order_subject: (r) => `Wir haben Ihre Gutscheinbestellung erhalten – ${r}`,
  order_title: 'Bestellung erhalten',
  order_intro: 'Vielen Dank! Wir haben Ihre Gutscheinbestellung erhalten.',
  order_item: 'Gutschein',
  order_delivery: 'Versand',
  bank_title: 'Angaben für die Überweisung',
  bank_after: 'Der Gutschein wird mit dem Zahlungseingang gültig.',
  bank_later: 'Die Zahlungsangaben senden wir Ihnen in Kürze per E-Mail.',
  questions: 'Haben Sie Fragen? Wenden Sie sich an das Restaurant.',
  valid_until: 'Gültig bis',
  ready_subject: (r) => `Ihr Geschenkgutschein ist fertig – ${r}`,
  ready_body: 'Ihr Geschenkgutschein ist fertig. Öffnen Sie ihn über die Schaltfläche unten und drucken Sie ihn aus oder zeigen Sie ihn bei Ihrem Besuch auf dem Handy.',
  print_subject: (r) => `Ihr Geschenkgutschein ist druckbereit – ${r}`,
  print_body: 'Ihr Geschenkgutschein ist fertig. Öffnen Sie ihn über die Schaltfläche unten und drucken Sie ihn aus.',
  voucher_open: 'Bestellung öffnen',
  pickup_subject: (r) => `Ihr Geschenkgutschein liegt zur Abholung bereit – ${r}`,
  pickup_body: 'Ihr Geschenkgutschein ist bezahlt. Sie können den gedruckten Gutschein im Restaurant abholen.',
  post_subject: (r) => `Ihr Geschenkgutschein ist unterwegs – ${r}`,
  post_body: 'Wir bereiten Ihren Geschenkgutschein vor und senden ihn per Post.',
  welcome: 'Wir freuen uns auf Ihren Besuch!',
  event: {
    open: 'Anmeldung öffnen',
    link_note: 'Der Link zeigt immer den Stand Ihrer Anmeldung.',
    link_note_pay: 'Unter dem Link finden Sie auch den UPN-QR-Code und den Stand Ihrer Anmeldung.',
    event: 'Veranstaltung',
    places: 'Plätze',
    pay_in_time: 'Geht die Zahlung nicht rechtzeitig ein, wird der Platz wieder frei.',
    refund: 'Wir erstatten Ihnen Ihre Zahlung. Das Restaurant meldet sich bei Ihnen.',
    do_not_pay: 'Falls Sie noch nicht bezahlt haben, überweisen Sie bitte nichts mehr. Andernfalls meldet sich das Restaurant wegen der Erstattung bei Ihnen.',
    held: { subject: (e) => `Wir halten Ihren Platz frei: ${e}`, title: 'Wir halten Ihren Platz frei', intro: 'Wir halten für Sie einen Platz bei der unten genannten Veranstaltung frei. Er ist bestätigt, sobald Ihre Zahlung eingegangen ist.' },
    signed_up: { subject: (e) => `Sie sind angemeldet: ${e}`, title: 'Sie sind angemeldet', intro: 'Ihr Platz ist bestätigt. Sie müssen nichts bezahlen.' },
    waiting: { subject: (e) => `Auf der Warteliste: ${e}`, title: 'Sie stehen auf der Warteliste', intro: 'Die Veranstaltung ist zurzeit ausgebucht. Wir melden uns, sobald ein Platz für Sie frei wird. Jetzt müssen Sie nichts bezahlen.' },
    cancelled: { subject: (e) => `Abgesagt: ${e}`, title: 'Die Veranstaltung ist abgesagt', intro: 'Leider mussten wir die unten genannte Veranstaltung absagen. Ihre Anmeldung ist nicht mehr gültig.' },
    too_late: { subject: (e) => `Ihre Zahlung kam zu spät: ${e}`, title: 'Ihre Zahlung kam zu spät', intro: 'Wir haben Ihre Zahlung erhalten, Ihre Anmeldung war zu diesem Zeitpunkt aber nicht mehr gültig. Das Restaurant prüft das und meldet sich bei Ihnen.' },
  },
}

export const EMAIL_TEXTS: Record<Language, EmailTexts> = { sl, en, it, de }
