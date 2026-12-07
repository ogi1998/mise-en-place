import type { Language } from './languages'

type Message = { title: string; text: string }

type Texts = {
  held: Message
  /** Nothing left to pay. */
  confirmed: Message
  /** Added by staff; the bank transfer or invoice is still open. */
  confirmed_unpaid: Message
  confirmed_invoice: Message
  waiting: Message
  /** "This booking is no longer valid": the title is the same, the text says why. */
  invalid_title: string
  hold_ended: string
  event_cancelled: string
  signup_cancelled: string
  refund: string
  gone: Message
  paid: string
  number: string
  to_restaurant: string
  keep_link: string
}

/** The page behind a guest's private link (#58). */
export const SIGNUP_TEXTS: Record<Language, Texts> = {
  sl: {
    held: { title: 'Mesto držimo za vas', text: 'Potrjeno bo, ko prejmemo plačilo. Če ga ne prejmemo pravočasno, se mesto sprosti.' },
    confirmed: { title: 'Vaše mesto je potrjeno', text: 'Veselimo se srečanja z vami!' },
    confirmed_unpaid: { title: 'Vaše mesto je potrjeno', text: 'Prosimo, poravnajte še znesek z nakazilom.' },
    confirmed_invoice: { title: 'Vaše mesto je potrjeno', text: 'Plačate po računu, ki vam ga pošlje restavracija.' },
    waiting: { title: 'Ste na čakalni listi', text: 'Ko se sprosti mesto za vas, se vam oglasimo. Zdaj vam ni treba ničesar plačati.' },
    invalid_title: 'Ta prijava ne velja več',
    hold_ended: 'Plačila nismo prejeli pravočasno, zato se je mesto sprostilo. Prosimo, ne plačujte več.',
    event_cancelled: 'Dogodek je žal odpovedan.',
    signup_cancelled: 'Prijava je bila preklicana.',
    refund: 'Vaše plačilo smo prejeli. Restavracija se vam bo oglasila glede vračila.',
    gone: { title: 'Ta povezava je potekla', text: 'Če imate vprašanje, se obrnite na restavracijo.' },
    paid: 'Plačano',
    number: 'Številka prijave',
    to_restaurant: 'Na stran restavracije',
    keep_link: 'Shranite si to povezavo. Na njej vedno vidite stanje svoje prijave.',
  },
  en: {
    held: { title: 'We are holding your place', text: 'It is confirmed once we receive your payment. If the payment does not arrive in time, the place becomes free again.' },
    confirmed: { title: 'Your place is confirmed', text: 'We look forward to seeing you!' },
    confirmed_unpaid: { title: 'Your place is confirmed', text: 'Please pay the amount by bank transfer.' },
    confirmed_invoice: { title: 'Your place is confirmed', text: 'You pay by the invoice the restaurant sends you.' },
    waiting: { title: 'You are on the waiting list', text: 'We will contact you when a place becomes free for you. There is nothing to pay now.' },
    invalid_title: 'This booking is no longer valid',
    hold_ended: 'The payment did not arrive in time, so the place became free again. Please do not pay any more.',
    event_cancelled: 'We are sorry, the event is cancelled.',
    signup_cancelled: 'The signup was cancelled.',
    refund: 'We received your payment. The restaurant will contact you about the refund.',
    gone: { title: 'This link has expired', text: 'If you have a question, please contact the restaurant.' },
    paid: 'Paid',
    number: 'Signup number',
    to_restaurant: 'To the restaurant’s page',
    keep_link: 'Keep this link. It always shows where your signup stands.',
  },
  it: {
    held: { title: 'Vi teniamo il posto', text: 'Sarà confermato al ricevimento del pagamento. Se il pagamento non arriva in tempo, il posto torna disponibile.' },
    confirmed: { title: 'Il vostro posto è confermato', text: 'Vi aspettiamo con piacere!' },
    confirmed_unpaid: { title: 'Il vostro posto è confermato', text: 'Vi preghiamo di pagare l’importo con bonifico.' },
    confirmed_invoice: { title: 'Il vostro posto è confermato', text: 'Pagate con la fattura che vi invia il ristorante.' },
    waiting: { title: 'Siete in lista d’attesa', text: 'Vi contatteremo quando si libera un posto per voi. Per ora non dovete pagare nulla.' },
    invalid_title: 'Questa prenotazione non è più valida',
    hold_ended: 'Il pagamento non è arrivato in tempo, quindi il posto è tornato disponibile. Vi preghiamo di non pagare più.',
    event_cancelled: 'Ci dispiace, l’evento è annullato.',
    signup_cancelled: 'L’iscrizione è stata annullata.',
    refund: 'Abbiamo ricevuto il vostro pagamento. Il ristorante vi contatterà per il rimborso.',
    gone: { title: 'Questo link è scaduto', text: 'Se avete domande, contattate il ristorante.' },
    paid: 'Pagato',
    number: 'Numero di iscrizione',
    to_restaurant: 'Alla pagina del ristorante',
    keep_link: 'Conservate questo link: mostra sempre lo stato della vostra iscrizione.',
  },
  de: {
    held: { title: 'Wir halten Ihren Platz frei', text: 'Er ist bestätigt, sobald Ihre Zahlung eingegangen ist. Geht sie nicht rechtzeitig ein, wird der Platz wieder frei.' },
    confirmed: { title: 'Ihr Platz ist bestätigt', text: 'Wir freuen uns auf Sie!' },
    confirmed_unpaid: { title: 'Ihr Platz ist bestätigt', text: 'Bitte überweisen Sie noch den Betrag.' },
    confirmed_invoice: { title: 'Ihr Platz ist bestätigt', text: 'Sie zahlen mit der Rechnung, die Ihnen das Restaurant sendet.' },
    waiting: { title: 'Sie stehen auf der Warteliste', text: 'Wir melden uns, sobald ein Platz für Sie frei wird. Jetzt müssen Sie nichts bezahlen.' },
    invalid_title: 'Diese Buchung ist nicht mehr gültig',
    hold_ended: 'Die Zahlung ging nicht rechtzeitig ein, deshalb wurde der Platz wieder frei. Bitte überweisen Sie nichts mehr.',
    event_cancelled: 'Die Veranstaltung ist leider abgesagt.',
    signup_cancelled: 'Die Anmeldung wurde storniert.',
    refund: 'Wir haben Ihre Zahlung erhalten. Das Restaurant meldet sich wegen der Erstattung bei Ihnen.',
    gone: { title: 'Dieser Link ist abgelaufen', text: 'Bei Fragen wenden Sie sich bitte an das Restaurant.' },
    paid: 'Bezahlt',
    number: 'Anmeldenummer',
    to_restaurant: 'Zur Seite des Restaurants',
    keep_link: 'Bewahren Sie diesen Link auf. Er zeigt immer den Stand Ihrer Anmeldung.',
  },
}
