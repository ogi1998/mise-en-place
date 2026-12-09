import type { AreaWish } from '@/lib/bookings'
import type { BookingStatus } from '@/types/database'
import type { VoucherStatus } from '@/lib/vouchers'
import type { Language } from './languages'

type Words<Key extends string> = Record<Key, string>

type Texts = {
  title: string
  intro: string
  none: string
  yes: string
  no: string
  sections: Words<'guest_book' | 'contact_details' | 'bookings' | 'vouchers' | 'voucher_drafts' | 'event_signups' | 'messages_sent'>
  fields: Words<
    | 'name' | 'email' | 'phone' | 'country' | 'language' | 'tags' | 'staff_notes' | 'allergies' | 'diet' | 'dish' | 'wine' | 'seating' | 'birthday' | 'aliases'
    | 'company' | 'position' | 'tax_id' | 'marketing' | 'saved' | 'changed' | 'date' | 'time' | 'guests' | 'area' | 'area_wish' | 'table' | 'status' | 'number' | 'source'
    | 'guest_note' | 'message' | 'spend' | 'reason' | 'confirmed' | 'cancelled' | 'item' | 'delivery' | 'address' | 'recipient' | 'dedication'
    | 'issued' | 'valid_until' | 'redeemed' | 'places' | 'amount' | 'payment' | 'paid' | 'held_until' | 'checked_in' | 'consent' | 'sent_to' | 'sent' | 'package' | 'pay_until' | 'order_number' | 'voucher_number' | 'occasion'
  >
  tags: Words<'vip' | 'allergy' | 'business' | 'local'>
  booking_status: Words<BookingStatus>
  area_wish: Words<AreaWish>
  source: Words<'online' | 'walk_in' | 'phone' | 'email' | 'manual'>
  voucher_status: Words<VoucherStatus>
  delivery: Words<'digital' | 'physical' | 'print'>
  signup_state: Words<'held' | 'confirmed' | 'waiting' | 'expired' | 'cancelled'>
  payment: Words<'bank_transfer' | 'invoice' | 'none'>
  message_type: Words<'booking_received' | 'booking_confirmed' | 'booking_declined' | 'booking_cancelled' | 'booking_moved' | 'booking_payment' | 'booking_unpaid' | 'voucher_ordered' | 'voucher_ready' | 'voucher_unpaid' | 'event_place_held' | 'event_signed_up' | 'event_waiting' | 'event_cancelled' | 'event_payment_too_late'>
  message_status: Words<'sending' | 'sent' | 'failed' | 'held'>
}

/** The document a guest gets when they ask what the restaurant knows about them (#61). */
export const GUEST_DATA_TEXTS: Record<Language, Texts> = {
  sl: {
    title: 'Vaši podatki',
    intro: 'Tu so podatki, ki jih restavracija hrani o vas v svojem sistemu za rezervacije, bone in dogodke.',
    none: 'Ni podatkov.', yes: 'Da', no: 'Ne',
    sections: { guest_book: 'Zapis v knjigi gostov', contact_details: 'Podatki, ki ste jih vpisali ob rezervaciji', bookings: 'Rezervacije miz', vouchers: 'Darilni boni', voucher_drafts: 'Začeti darilni boni', event_signups: 'Prijave na dogodke', messages_sent: 'Poslana sporočila' },
    fields: {
      name: 'Ime', email: 'E-pošta', phone: 'Telefon', country: 'Država', language: 'Jezik', tags: 'Oznake', staff_notes: 'Opombe osebja', allergies: 'Alergije', diet: 'Prehrana', dish: 'Najljubša jed', wine: 'Najljubše vino', seating: 'Želje glede mize', birthday: 'Rojstni dan', aliases: 'Prejšnji podatki',
      company: 'Podjetje', position: 'Položaj v podjetju', tax_id: 'Davčna številka', marketing: 'Soglasje za oglaševanje', saved: 'Shranjeno', changed: 'Nazadnje spremenjeno', date: 'Datum', time: 'Ura', guests: 'Število gostov', area: 'Prostor', area_wish: 'Želeni prostor', table: 'Miza', status: 'Stanje', number: 'Številka', source: 'Način rezervacije',
      guest_note: 'Opomba', message: 'Sporočilo', spend: 'Poraba', reason: 'Razlog odpovedi', confirmed: 'Potrjeno', cancelled: 'Odpovedano', item: 'Bon', delivery: 'Dostava', address: 'Naslov', recipient: 'Prejemnik', dedication: 'Posvetilo',
      issued: 'Izdano', valid_until: 'Velja do', redeemed: 'Unovčeno', places: 'Število mest', amount: 'Znesek', payment: 'Plačilo', paid: 'Plačano', held_until: 'Mesto držimo do', checked_in: 'Prihod', consent: 'Soglasje', sent_to: 'Poslano na', sent: 'Poslano', package: 'Paket', pay_until: 'Plačati do', order_number: 'Številka naročila', voucher_number: 'Številka bona', occasion: 'Priložnost',
    },
    tags: { vip: 'VIP', allergy: 'Alergija', business: 'Poslovni gost', local: 'Domačin' },
    booking_status: { requested: 'Čaka na potrditev', awaiting_payment: 'Čaka na plačilo', confirmed: 'Potrjeno', seated: 'Gost je prišel', cancelled: 'Odpovedano', no_show: 'Gost ni prišel', declined: 'Zavrnjeno' },
    area_wish: { inside: 'Notri', terrace: 'Terasa' },
    source: { online: 'Na spletu', walk_in: 'Brez rezervacije', phone: 'Po telefonu', email: 'Po e-pošti', manual: 'Vpisalo osebje' },
    voucher_status: { awaiting_payment: 'Čaka na plačilo', paid: 'Plačan', gift: 'Darilo hiše', redeemed: 'Unovčen', void: 'Preklican' },
    delivery: { digital: 'Po e-pošti', physical: 'Po pošti', print: 'Za tisk doma' },
    signup_state: { held: 'Čaka na plačilo', confirmed: 'Potrjeno', waiting: 'Na čakalni listi', expired: 'Ni plačano pravočasno', cancelled: 'Odpovedano' },
    payment: { bank_transfer: 'Bančno nakazilo', invoice: 'Račun', none: 'Brez plačila' },
    message_type: { booking_received: 'Prejeta rezervacija', booking_confirmed: 'Potrjena rezervacija', booking_declined: 'Zavrnjeno povpraševanje', booking_cancelled: 'Odpovedana rezervacija', booking_moved: 'Prestavljena rezervacija', booking_payment: 'Plačilo paketa', booking_unpaid: 'Paket ni plačan pravočasno', voucher_ordered: 'Prejeto naročilo bona', voucher_ready: 'Bon je pripravljen', voucher_unpaid: 'Bon ni plačan pravočasno', event_place_held: 'Mesto na dogodku držimo', event_signed_up: 'Prijava na dogodek', event_waiting: 'Čakalna lista', event_cancelled: 'Dogodek je odpovedan', event_payment_too_late: 'Plačilo je prispelo prepozno' },
    message_status: { sending: 'V pošiljanju', sent: 'Poslano', failed: 'Ni bilo poslano', held: 'Zadržano' },
  },
  en: {
    title: 'Your data',
    intro: 'This is the data the restaurant holds about you in its system for bookings, vouchers and events.',
    none: 'No data.', yes: 'Yes', no: 'No',
    sections: { guest_book: 'Entry in the guest book', contact_details: 'Details you gave when booking', bookings: 'Table bookings', vouchers: 'Gift vouchers', voucher_drafts: 'Vouchers begun by staff', event_signups: 'Event sign-ups', messages_sent: 'Messages sent' },
    fields: {
      name: 'Name', email: 'Email', phone: 'Phone', country: 'Country', language: 'Language', tags: 'Tags', staff_notes: 'Staff notes', allergies: 'Allergies', diet: 'Diet', dish: 'Favourite dish', wine: 'Favourite wine', seating: 'Seating wishes', birthday: 'Birthday', aliases: 'Earlier details',
      company: 'Company', position: 'Position', tax_id: 'Tax number', marketing: 'Consent to marketing', saved: 'Saved', changed: 'Last changed', date: 'Date', time: 'Time', guests: 'Guests', area: 'Area', area_wish: 'Preferred area', table: 'Table', status: 'Status', number: 'Number', source: 'Booked',
      guest_note: 'Note', message: 'Message', spend: 'Spend', reason: 'Reason for cancelling', confirmed: 'Confirmed', cancelled: 'Cancelled', item: 'Voucher', delivery: 'Delivery', address: 'Address', recipient: 'Recipient', dedication: 'Dedication',
      issued: 'Issued', valid_until: 'Valid until', redeemed: 'Redeemed', places: 'Places', amount: 'Amount', payment: 'Payment', paid: 'Paid', held_until: 'Place held until', checked_in: 'Arrived', consent: 'Consent given', sent_to: 'Sent to', sent: 'Sent', package: 'Package', pay_until: 'To pay by', order_number: 'Order number', voucher_number: 'Voucher number', occasion: 'Occasion',
    },
    tags: { vip: 'VIP', allergy: 'Allergy', business: 'Business guest', local: 'Local' },
    booking_status: { requested: 'Awaiting confirmation', awaiting_payment: 'Awaiting payment', confirmed: 'Confirmed', seated: 'Arrived', cancelled: 'Cancelled', no_show: 'Did not arrive', declined: 'Declined' },
    area_wish: { inside: 'Inside', terrace: 'Terrace' },
    source: { online: 'Online', walk_in: 'Without a booking', phone: 'By phone', email: 'By email', manual: 'Entered by staff' },
    voucher_status: { awaiting_payment: 'Awaiting payment', paid: 'Paid', gift: 'Gift from the house', redeemed: 'Redeemed', void: 'Cancelled' },
    delivery: { digital: 'By email', physical: 'By post', print: 'To print at home' },
    signup_state: { held: 'Awaiting payment', confirmed: 'Confirmed', waiting: 'On the waiting list', expired: 'Not paid in time', cancelled: 'Cancelled' },
    payment: { bank_transfer: 'Bank transfer', invoice: 'Invoice', none: 'No payment' },
    message_type: { booking_received: 'Booking received', booking_confirmed: 'Booking confirmed', booking_declined: 'Request declined', booking_cancelled: 'Booking cancelled', booking_moved: 'Booking moved', booking_payment: 'Payment for the package', booking_unpaid: 'Package not paid in time', voucher_ordered: 'Voucher order received', voucher_ready: 'Voucher is ready', voucher_unpaid: 'Voucher not paid in time', event_place_held: 'Place at an event held', event_signed_up: 'Signed up for an event', event_waiting: 'Waiting list', event_cancelled: 'Event cancelled', event_payment_too_late: 'Payment arrived too late' },
    message_status: { sending: 'Being sent', sent: 'Sent', failed: 'Not sent', held: 'Held back' },
  },
  it: {
    title: 'I vostri dati',
    intro: 'Questi sono i dati che il ristorante conserva su di voi nel proprio sistema per prenotazioni, buoni ed eventi.',
    none: 'Nessun dato.', yes: 'Sì', no: 'No',
    sections: { guest_book: 'Scheda nel registro degli ospiti', contact_details: 'Dati forniti al momento della prenotazione', bookings: 'Prenotazioni di tavoli', vouchers: 'Buoni regalo', voucher_drafts: 'Buoni iniziati dal personale', event_signups: 'Iscrizioni agli eventi', messages_sent: 'Messaggi inviati' },
    fields: {
      name: 'Nome', email: 'E-mail', phone: 'Telefono', country: 'Paese', language: 'Lingua', tags: 'Etichette', staff_notes: 'Note del personale', allergies: 'Allergie', diet: 'Dieta', dish: 'Piatto preferito', wine: 'Vino preferito', seating: 'Preferenze per il tavolo', birthday: 'Data di nascita', aliases: 'Dati precedenti',
      company: 'Azienda', position: 'Posizione', tax_id: 'Codice fiscale / partita IVA', marketing: 'Consenso al marketing', saved: 'Salvato', changed: 'Ultima modifica', date: 'Data', time: 'Ora', guests: 'Ospiti', area: 'Sala', area_wish: 'Area preferita', table: 'Tavolo', status: 'Stato', number: 'Numero', source: 'Modalità di prenotazione',
      guest_note: 'Nota', message: 'Messaggio', spend: 'Spesa', reason: 'Motivo della cancellazione', confirmed: 'Confermato', cancelled: 'Annullato', item: 'Buono', delivery: 'Consegna', address: 'Indirizzo', recipient: 'Destinatario', dedication: 'Dedica',
      issued: 'Emesso', valid_until: 'Valido fino al', redeemed: 'Utilizzato', places: 'Posti', amount: 'Importo', payment: 'Pagamento', paid: 'Pagato', held_until: 'Posto riservato fino al', checked_in: 'Arrivo', consent: 'Consenso', sent_to: 'Inviato a', sent: 'Inviato', package: 'Pacchetto', pay_until: 'Da pagare entro', order_number: 'Numero dell’ordine', voucher_number: 'Numero del buono', occasion: 'Occasione',
    },
    tags: { vip: 'VIP', allergy: 'Allergia', business: 'Cliente business', local: 'Del posto' },
    booking_status: { requested: 'In attesa di conferma', awaiting_payment: 'In attesa di pagamento', confirmed: 'Confermata', seated: 'Ospite arrivato', cancelled: 'Annullata', no_show: 'Ospite non arrivato', declined: 'Rifiutata' },
    area_wish: { inside: 'All’interno', terrace: 'Terrazza' },
    source: { online: 'Online', walk_in: 'Senza prenotazione', phone: 'Per telefono', email: 'Per e-mail', manual: 'Inserita dal personale' },
    voucher_status: { awaiting_payment: 'In attesa di pagamento', paid: 'Pagato', gift: 'Omaggio della casa', redeemed: 'Utilizzato', void: 'Annullato' },
    delivery: { digital: 'Per e-mail', physical: 'Per posta', print: 'Da stampare a casa' },
    signup_state: { held: 'In attesa di pagamento', confirmed: 'Confermata', waiting: 'In lista d’attesa', expired: 'Non pagata in tempo', cancelled: 'Annullata' },
    payment: { bank_transfer: 'Bonifico bancario', invoice: 'Fattura', none: 'Nessun pagamento' },
    message_type: { booking_received: 'Prenotazione ricevuta', booking_confirmed: 'Prenotazione confermata', booking_declined: 'Richiesta rifiutata', booking_cancelled: 'Prenotazione annullata', booking_moved: 'Prenotazione spostata', booking_payment: 'Pagamento del pacchetto', booking_unpaid: 'Pacchetto non pagato in tempo', voucher_ordered: 'Ordine del buono ricevuto', voucher_ready: 'Il buono è pronto', voucher_unpaid: 'Buono non pagato in tempo', event_place_held: 'Posto riservato a un evento', event_signed_up: 'Iscrizione a un evento', event_waiting: 'Lista d’attesa', event_cancelled: 'Evento annullato', event_payment_too_late: 'Pagamento arrivato troppo tardi' },
    message_status: { sending: 'In corso di invio', sent: 'Inviato', failed: 'Non inviato', held: 'Trattenuto' },
  },
  de: {
    title: 'Ihre Daten',
    intro: 'Das sind die Daten, die das Restaurant in seinem System für Reservierungen, Gutscheine und Veranstaltungen über Sie speichert.',
    none: 'Keine Daten.', yes: 'Ja', no: 'Nein',
    sections: { guest_book: 'Eintrag im Gästebuch', contact_details: 'Ihre Angaben bei der Reservierung', bookings: 'Tischreservierungen', vouchers: 'Geschenkgutscheine', voucher_drafts: 'Vom Personal begonnene Gutscheine', event_signups: 'Anmeldungen zu Veranstaltungen', messages_sent: 'Gesendete Nachrichten' },
    fields: {
      name: 'Name', email: 'E-Mail', phone: 'Telefon', country: 'Land', language: 'Sprache', tags: 'Markierungen', staff_notes: 'Notizen des Personals', allergies: 'Allergien', diet: 'Ernährung', dish: 'Lieblingsgericht', wine: 'Lieblingswein', seating: 'Wünsche zum Tisch', birthday: 'Geburtstag', aliases: 'Frühere Angaben',
      company: 'Firma', position: 'Position', tax_id: 'Steuernummer', marketing: 'Einwilligung in Werbung', saved: 'Gespeichert', changed: 'Zuletzt geändert', date: 'Datum', time: 'Uhrzeit', guests: 'Gäste', area: 'Bereich', area_wish: 'Gewünschter Bereich', table: 'Tisch', status: 'Status', number: 'Nummer', source: 'Art der Reservierung',
      guest_note: 'Anmerkung', message: 'Nachricht', spend: 'Ausgaben', reason: 'Grund der Stornierung', confirmed: 'Bestätigt', cancelled: 'Storniert', item: 'Gutschein', delivery: 'Lieferung', address: 'Adresse', recipient: 'Beschenkte Person', dedication: 'Widmung',
      issued: 'Ausgestellt', valid_until: 'Gültig bis', redeemed: 'Eingelöst', places: 'Plätze', amount: 'Betrag', payment: 'Zahlung', paid: 'Bezahlt', held_until: 'Platz reserviert bis', checked_in: 'Ankunft', consent: 'Einwilligung', sent_to: 'Gesendet an', sent: 'Gesendet', package: 'Paket', pay_until: 'Zu zahlen bis', order_number: 'Bestellnummer', voucher_number: 'Gutscheinnummer', occasion: 'Anlass',
    },
    tags: { vip: 'VIP', allergy: 'Allergie', business: 'Geschäftskunde', local: 'Aus der Umgebung' },
    booking_status: { requested: 'Wartet auf Bestätigung', awaiting_payment: 'Wartet auf Zahlung', confirmed: 'Bestätigt', seated: 'Gast ist gekommen', cancelled: 'Storniert', no_show: 'Gast ist nicht gekommen', declined: 'Abgelehnt' },
    area_wish: { inside: 'Innen', terrace: 'Terrasse' },
    source: { online: 'Online', walk_in: 'Ohne Reservierung', phone: 'Telefonisch', email: 'Per E-Mail', manual: 'Vom Personal eingetragen' },
    voucher_status: { awaiting_payment: 'Wartet auf Zahlung', paid: 'Bezahlt', gift: 'Geschenk des Hauses', redeemed: 'Eingelöst', void: 'Storniert' },
    delivery: { digital: 'Per E-Mail', physical: 'Per Post', print: 'Zum Ausdrucken' },
    signup_state: { held: 'Wartet auf Zahlung', confirmed: 'Bestätigt', waiting: 'Auf der Warteliste', expired: 'Nicht rechtzeitig bezahlt', cancelled: 'Storniert' },
    payment: { bank_transfer: 'Banküberweisung', invoice: 'Rechnung', none: 'Keine Zahlung' },
    message_type: { booking_received: 'Reservierung erhalten', booking_confirmed: 'Reservierung bestätigt', booking_declined: 'Anfrage abgelehnt', booking_cancelled: 'Reservierung storniert', booking_moved: 'Reservierung verschoben', booking_payment: 'Zahlung für das Paket', booking_unpaid: 'Paket nicht rechtzeitig bezahlt', voucher_ordered: 'Gutscheinbestellung erhalten', voucher_ready: 'Gutschein ist bereit', voucher_unpaid: 'Gutschein nicht rechtzeitig bezahlt', event_place_held: 'Platz bei einer Veranstaltung reserviert', event_signed_up: 'Anmeldung zu einer Veranstaltung', event_waiting: 'Warteliste', event_cancelled: 'Veranstaltung abgesagt', event_payment_too_late: 'Zahlung zu spät eingetroffen' },
    message_status: { sending: 'Wird gesendet', sent: 'Gesendet', failed: 'Nicht gesendet', held: 'Zurückgehalten' },
  },
}
