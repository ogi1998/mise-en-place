import { escapeHtml } from '@/lib/escape-html'

export type Row = { label: string; value: string }

/** What a message says. Plain text only: renderEmail() escapes everything, so callers never handle HTML. */
export type EmailContent = {
  subject: string
  title: string
  greeting?: string
  intro: string
  /** Big number on top: voucher number. */
  highlight?: Row
  rows: Row[]
  /** Second block with its own heading: bank details. */
  block?: { title: string; rows: Row[]; note?: string }
  note?: string
  link?: { label: string; url: string }
}

const QUIET = '#62615d'
const LINE = '#e4e4e2'

function table(rows: Row[]): string {
  const cells = rows.map(({ label, value }) => `<tr>
    <td style="padding:8px 16px 8px 0;color:${QUIET};font-size:14px;vertical-align:top;border-bottom:1px solid ${LINE};">${escapeHtml(label)}</td>
    <td style="padding:8px 0;font-size:14px;font-weight:500;border-bottom:1px solid ${LINE};">${escapeHtml(value).replace(/\n/g, '<br>')}</td>
  </tr>`)
  return `<table role="presentation" style="width:100%;border-collapse:collapse;margin:16px 0;">${cells.join('')}</table>`
}

const paragraph = (text: string, style = '') => `<p style="font-size:15px;line-height:1.5;margin:0 0 12px;${style}">${escapeHtml(text)}</p>`

/** The one layout of all emails, as HTML and as plain text. */
export function renderEmail(content: EmailContent, restaurantName: string, language: string): { html: string; text: string } {
  const { title, greeting, intro, highlight, rows, block, note, link } = content

  const html = `<!doctype html><html lang="${language}"><body style="margin:0;padding:24px 12px;background:#f6f6f5;">
<div style="max-width:520px;margin:0 auto;padding:28px;background:#ffffff;border:1px solid ${LINE};border-radius:16px;color:#1c1c1b;font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;">
  <p style="margin:0 0 20px;font-size:13px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;">${escapeHtml(restaurantName)}</p>
  <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;">${escapeHtml(title)}</h1>
  ${greeting ? paragraph(greeting) : ''}
  ${paragraph(intro)}
  ${highlight ? `<div style="margin:20px 0;padding:16px;border-radius:12px;background:#1c1c1b;text-align:center;color:#ffffff;">
    <p style="margin:0 0 4px;font-size:12px;color:#c9a96e;">${escapeHtml(highlight.label)}</p>
    <p style="margin:0;font-size:24px;font-weight:600;letter-spacing:0.04em;">${escapeHtml(highlight.value)}</p>
  </div>` : ''}
  ${rows.length ? table(rows) : ''}
  ${block ? `<h2 style="margin:24px 0 0;font-size:16px;">${escapeHtml(block.title)}</h2>${table(block.rows)}${block.note ? paragraph(block.note, `color:${QUIET};`) : ''}` : ''}
  ${link ? `<p style="margin:20px 0;"><a href="${escapeHtml(link.url)}" style="display:inline-block;padding:10px 18px;border-radius:10px;background:#1c1c1b;color:#ffffff;font-size:14px;text-decoration:none;">${escapeHtml(link.label)}</a></p>` : ''}
  ${note ? paragraph(note, `margin-top:16px;color:${QUIET};`) : ''}
</div></body></html>`

  const lines = (list: Row[]) => list.map(({ label, value }) => `${label}: ${value}`)
  const text = [
    ...(greeting ? [greeting, ''] : [title, '']),
    intro,
    '',
    ...(highlight ? lines([highlight]) : []),
    ...lines(rows),
    ...(block ? ['', block.title, ...lines(block.rows), ...(block.note ? ['', block.note] : [])] : []),
    ...(link ? ['', `${link.label}: ${link.url}`] : []),
    ...(note ? ['', note] : []),
    '',
    restaurantName,
  ].join('\n')

  return { html, text }
}
