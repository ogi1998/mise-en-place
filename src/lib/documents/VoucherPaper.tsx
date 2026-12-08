import 'server-only'
import { Document, Page, Path, StyleSheet, Svg, Text, View } from '@react-pdf/renderer'
import { formatDate } from '@/lib/dates'
import { formatMoney } from '@/lib/i18n/languages'
import { formatIban } from '@/lib/payments/iban'
import { formatReference, upnQrModules } from '@/lib/payments/upn-qr'
import { vatRows, type VoucherDocument } from '@/services/vouchers/documents'
import './fonts'

const INK = '#1c1c1b'
const QUIET = '#62615d'
const LINE = '#d9d8d4'

const s = StyleSheet.create({
  page: { paddingTop: 44, paddingBottom: 56, paddingHorizontal: 48, fontFamily: 'Barlow', fontSize: 10, lineHeight: 1.4, color: INK },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  bold: { fontWeight: 600 },
  quiet: { color: QUIET },
  // Every size needs its own line height: an inherited one stays that of the page's text.
  label: { fontSize: 8, lineHeight: 1.2, color: QUIET, marginBottom: 2 },
  big: { fontSize: 13, fontWeight: 600, lineHeight: 1.3 },
  title: { fontSize: 24, fontWeight: 600, lineHeight: 1.2 },
  cell: { paddingVertical: 7, paddingHorizontal: 4 },
  right: { textAlign: 'right' },
  footer: { position: 'absolute', left: 48, right: 48, bottom: 26, fontSize: 8, lineHeight: 1.2, color: QUIET, textAlign: 'center' },
  sample: { position: 'absolute', top: 330, left: 60, fontSize: 130, fontWeight: 600, lineHeight: 1, color: '#c0392b', opacity: 0.13, transform: 'rotate(-30deg)' },
})

const money = (cents: number) => formatMoney(cents / 100, 'sl')
const day = (value: string) => formatDate(value, 'sl-SI', { day: 'numeric', month: 'numeric', year: 'numeric' })

/** Vector squares, so the code is sharp at every size. 4 squares of white around it, as the standard asks. */
function QrCode({ modules, side }: { modules: boolean[][]; side: number }) {
  const border = 4
  const size = modules.length + 2 * border
  // One strip per run of dark squares: no hairlines between neighbours.
  const strips = modules.flatMap((row, y) => {
    const runs: string[] = []
    for (let x = 0; x < row.length; x++) {
      if (!row[x]) continue
      let end = x
      while (row[end + 1]) end++
      runs.push(`M${x + border} ${y + border}h${end - x + 1}v1h-${end - x + 1}z`)
      x = end
    }
    return runs
  })
  return (
    <Svg viewBox={`0 0 ${size} ${size}`} style={{ width: side, height: side }}>
      <Path d={`M0 0h${size}v${size}h-${size}z`} fill="#ffffff" />
      <Path d={strips.join('')} fill="#000000" />
    </Svg>
  )
}

function Fact({ label, value, bold = false }: { label: string; value: string | null; bold?: boolean }) {
  return value ? <View style={{ marginBottom: 6 }}><Text style={s.label}>{label}</Text><Text style={bold ? s.bold : {}}>{value}</Text></View> : null
}

const COLUMNS = [{ width: '46%' }, { width: '11%', textAlign: 'right' }, { width: '17%', textAlign: 'right' }, { width: '9%', textAlign: 'right' }, { width: '17%', textAlign: 'right' }] as const
const percent = (rate: number) => `${String(rate).replace('.', ',')} %`

function TableRow({ cells, isHead = false }: { cells: string[]; isHead?: boolean }) {
  return (
    <View wrap={false} style={{ flexDirection: 'row', borderBottomWidth: 0.7, borderBottomColor: isHead ? INK : LINE }}>
      {cells.map((cell, index) => <Text key={index} style={[s.cell, COLUMNS[index], isHead ? { fontSize: 8, lineHeight: 1.2, color: QUIET } : {}]}>{cell}</Text>)}
    </View>
  )
}

/** Pro-forma or receipt, A4. On a paid one PLAČANO stands where the payment details were. */
export default function VoucherPaper({ paper }: { paper: VoucherDocument }) {
  const { title, number, state, seller, buyer, payment, total } = paper
  const rates = vatRows(paper.lines)
  const hasNoVat = rates.some(({ rate }) => rate === null)
  const town = [seller.postal_code, seller.city].filter(Boolean).join(' ')

  return (
    <Document title={`${title} ${number}`} author={seller.business_name ?? seller.name} language="sl">
      <Page size="A4" style={s.page}>
        {paper.isSample && <Text fixed style={s.sample}>VZOREC</Text>}

        <View style={s.row}>
          <View style={{ width: '55%' }}>
            <Text style={[s.big, { marginBottom: 3 }]}>{seller.name}</Text>
            <Text>{seller.business_name}</Text>
            <Text>{[seller.address, town].filter(Boolean).join(', ')}</Text>
            {seller.vat_id && <Text>ID za DDV: {seller.vat_id}</Text>}
            <Text style={s.quiet}>{[seller.phone, seller.email].filter(Boolean).join(' · ')}</Text>
          </View>
          <View style={{ width: '42%', alignItems: 'flex-end' }}>
            <Text style={s.title}>{title}</Text>
            <Text style={s.big}>{number}</Text>
          </View>
        </View>

        <View style={[s.row, { marginTop: 30, marginBottom: 26 }]}>
          <View style={{ width: '50%' }}>
            <Text style={s.label}>Kupec</Text>
            <Text style={s.bold}>{buyer.name}</Text>
            {buyer.address.map((line) => <Text key={line}>{line}</Text>)}
            <Text style={s.quiet}>{buyer.email}</Text>
          </View>
          <View style={{ width: '42%', flexDirection: 'row', flexWrap: 'wrap' }}>
            <View style={{ width: '50%' }}>
              <Fact label="Datum izdaje" value={day(paper.issuedOn)} />
              <Fact label="Plačati do" value={paper.payUntil && day(paper.payUntil)} bold />
              <Fact label="Plačano dne" value={paper.paidOn && day(paper.paidOn)} />
            </View>
            <View style={{ width: '50%' }}>
              <Fact label="Številka naročila" value={paper.orderNumber !== number ? paper.orderNumber : null} />
              <Fact label="Številka bona" value={paper.voucherNumber !== number ? paper.voucherNumber : null} />
              <Fact label="Način plačila" value="Bančno nakazilo" />
            </View>
          </View>
        </View>

        <TableRow isHead cells={['Opis', 'Količina', 'Cena z DDV', 'DDV', 'Znesek']} />
        {paper.lines.map((line) => <TableRow key={line.text} cells={[line.text, String(line.count), money(line.unit), line.vat === null ? '/' : percent(line.vat), money(line.cents)]} />)}

        <View wrap={false} style={{ alignSelf: 'flex-end', width: '48%', marginTop: 10, paddingHorizontal: 4 }}>
          {rates.map(({ rate, net, vat }) => rate === null
            ? <View key="none" style={[s.row, { paddingVertical: 2 }]}><Text style={s.quiet}>Ni predmet DDV ob prodaji</Text><Text>{money(net)}</Text></View>
            : (
              <View key={rate}>
                <View style={[s.row, { paddingVertical: 2 }]}><Text style={s.quiet}>Osnova za DDV {percent(rate)}</Text><Text>{money(net)}</Text></View>
                <View style={[s.row, { paddingVertical: 2 }]}><Text style={s.quiet}>DDV {percent(rate)}</Text><Text>{money(vat)}</Text></View>
              </View>
            ))}
          <View style={[s.row, { marginTop: 4, paddingTop: 6, borderTopWidth: 0.7, borderTopColor: INK }]}>
            <Text style={s.big}>{state === 'open' ? 'Za plačilo' : 'Skupaj'}</Text><Text style={s.big}>{money(total)}</Text>
          </View>
        </View>

        {payment ? (
          <View wrap={false} style={{ flexDirection: 'row', gap: 20, marginTop: 30, padding: 14, borderWidth: 0.7, borderColor: LINE, borderRadius: 6 }}>
            <View style={{ alignItems: 'center' }}>
              {/* 35.98 mm with the border, as on the printed UPN form */}
              <QrCode side={(35.98 / 25.4) * 72} modules={upnQrModules({ payee: payment.payee, amountCents: payment.details.amountCents ?? 0, purpose: payment.details.purpose, reference: payment.details.reference, dueDate: payment.details.dueDate, payer: { name: payment.payerName } })} />
              <Text style={[s.label, { marginTop: 3 }]}>UPN QR</Text>
            </View>
            <View style={{ flexGrow: 1, flexDirection: 'row', flexWrap: 'wrap' }}>
              <View style={{ width: '58%' }}>
                <Fact label="Prejemnik" value={`${payment.payee.name}\n${payment.payee.street}, ${payment.payee.postalCity}`} />
                <Fact label="IBAN" value={formatIban(payment.payee.iban)} bold />
              </View>
              <View style={{ width: '42%' }}>
                <Fact label="Referenca" value={formatReference(payment.details.reference)} bold />
                <Fact label="Namen" value={payment.details.purpose} />
                <Fact label="Banka" value={payment.payee.bankName} />
              </View>
              <Text style={[s.quiet, { width: '100%', fontSize: 9 }]}>Bon velja, ko prejmemo plačilo, šest mesecev od plačila.</Text>
            </View>
          </View>
        ) : (
          <View wrap={false} style={{ alignSelf: 'flex-start', marginTop: 30, paddingVertical: 8, paddingHorizontal: 18, borderWidth: 1.5, borderColor: INK, borderRadius: 6 }}>
            <Text style={[s.bold, { fontSize: 18, lineHeight: 1.2 }]}>PLAČANO</Text>
            {state === 'closed' && <Text style={[s.quiet, { fontSize: 9 }]}>Predračun je zaključen. Velja račun {paper.voucherNumber}.</Text>}
          </View>
        )}

        <View style={{ marginTop: 16 }}>
          {hasNoVat && <Text style={[s.quiet, { fontSize: 9 }]}>Večnamenski kupon: DDV se obračuna ob unovčenju (členi 18.a do 18.c ZDDV-1).</Text>}
          {paper.hasStay && <Text style={[s.quiet, { fontSize: 9 }]}>Turistična taksa ni vključena. Gostje jo plačajo ob prihodu.</Text>}
        </View>

        <Text fixed style={s.footer}>{paper.isSample ? 'Vzorec: ta dokument ne velja.' : [seller.business_name, seller.vat_id].filter(Boolean).join(' · ')}</Text>
      </Page>
    </Document>
  )
}
