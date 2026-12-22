// Branded layout shared by every JuanT system email. Email clients ignore stylesheets and
// modern CSS, so the markup uses tables and inline styles, and every email also has a plain
// text version for clients that do not show HTML.

export type EmailDetail = { label: string; value: string; href?: string }

export type EmailContent = {
  /** Short summary shown next to the subject in the inbox list. */
  preheader: string
  /** Small uppercase label above the heading, such as "Employee invitation". */
  eyebrow: string
  heading: string
  paragraphs: string[]
  details?: EmailDetail[]
  action?: { label: string; href: string }
  /** Smaller text under the button, such as who to contact. */
  note?: string
}

const color = { paper: '#f6f6f3', ink: '#111111', blue: '#3159ff', lime: '#d8f06a', muted: '#5f5f5b', line: '#e4e4df' }
const sans = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
const mono = "'SFMono-Regular',Menlo,Consolas,'Liberation Mono',monospace"

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!)
}

/** Only http(s) links become clickable, so stored values cannot inject other URL schemes. */
export function safeHref(value: string | undefined) {
  if (!value || !URL.canParse(value)) return null
  const url = new URL(value)
  return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
}

function label(text: string, tint: string = color.blue) {
  return `<p style="margin:0;font-family:${mono};font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:${tint};">${escapeHtml(text)}</p>`
}

function detailRows(details: EmailDetail[]) {
  return details.map((detail, index) => {
    const href = safeHref(detail.href)
    const value = href
      ? `<a href="${escapeHtml(href)}" style="color:${color.blue};text-decoration:underline;word-break:break-all;">${escapeHtml(detail.value)}</a>`
      : escapeHtml(detail.value)
    const border = index === 0 ? '' : `border-top:1px solid ${color.line};`
    return `<tr><td style="padding:14px 18px;${border}">
      ${label(detail.label, color.muted)}
      <p style="margin:6px 0 0;font-family:${sans};font-size:15px;line-height:22px;font-weight:600;color:${color.ink};word-break:break-word;">${value}</p>
    </td></tr>`
  }).join('')
}

export function renderEmail(content: EmailContent) {
  const action = content.action && safeHref(content.action.href)
    ? { label: content.action.label, href: safeHref(content.action.href)! }
    : null

  const paragraphs = content.paragraphs.map((text) =>
    `<p style="margin:0 0 14px;font-family:${sans};font-size:16px;line-height:25px;color:${color.muted};">${escapeHtml(text)}</p>`).join('')

  const details = content.details?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:10px 0 6px;border:1px solid ${color.line};border-radius:12px;background:${color.paper};border-collapse:separate;">${detailRows(content.details)}</table>`
    : ''

  const button = action
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 0;"><tr>
        <td style="border-radius:10px;background:${color.blue};">
          <a href="${escapeHtml(action.href)}" style="display:inline-block;padding:15px 26px;font-family:${sans};font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;">${escapeHtml(action.label)} &rarr;</a>
        </td></tr></table>
      <p style="margin:22px 0 0;font-family:${sans};font-size:13px;line-height:20px;color:${color.muted};">If the button does not work, copy this link into your browser:<br>
        <a href="${escapeHtml(action.href)}" style="color:${color.blue};text-decoration:underline;word-break:break-all;">${escapeHtml(action.href)}</a></p>`
    : ''

  const note = content.note
    ? `<p style="margin:22px 0 0;padding-top:18px;border-top:1px solid ${color.line};font-family:${sans};font-size:13px;line-height:20px;color:${color.muted};">${escapeHtml(content.note)}</p>`
    : ''

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<title>${escapeHtml(content.heading)}</title>
</head>
<body style="margin:0;padding:0;background:${color.paper};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(content.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${color.paper};">
  <tr><td align="center" style="padding:36px 16px 40px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
      <tr><td style="padding:0 4px 22px;">
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td style="width:34px;height:34px;background:${color.blue};border-radius:8px;text-align:center;vertical-align:middle;font-family:${sans};font-size:13px;font-weight:800;color:#ffffff;">JT</td>
          <td style="padding-left:10px;font-family:${sans};font-size:17px;font-weight:800;letter-spacing:1px;color:${color.ink};">JUANT<span style="color:${color.blue};">.</span></td>
        </tr></table>
      </td></tr>
      <tr><td style="background:#ffffff;border:1px solid ${color.line};border-radius:16px;overflow:hidden;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="height:6px;line-height:6px;font-size:0;background:${color.blue};width:72%;">&nbsp;</td>
            <td style="height:6px;line-height:6px;font-size:0;background:${color.lime};">&nbsp;</td>
          </tr>
          <tr><td colspan="2" style="padding:34px 34px 32px;">
            ${label(content.eyebrow)}
            <h1 style="margin:14px 0 18px;font-family:${sans};font-size:28px;line-height:32px;font-weight:700;letter-spacing:-0.8px;color:${color.ink};">${escapeHtml(content.heading)}</h1>
            ${paragraphs}${details}${button}${note}
          </td></tr>
        </table>
      </td></tr>
      <tr><td style="padding:22px 6px 0;font-family:${sans};font-size:12px;line-height:18px;color:${color.muted};">
        <p style="margin:0;"><strong style="color:${color.ink};">JuanT</strong> &middot; The HR workspace for Philippine teams.</p>
        <p style="margin:6px 0 0;">This is an automated message from JuanT. Replies to this address are not monitored.</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`

  const text = [
    content.heading,
    ...content.paragraphs,
    ...(content.details ?? []).map((detail) => detail.label + ': ' + detail.value),
    ...(action ? [action.label + ': ' + action.href] : []),
    ...(content.note ? [content.note] : []),
    'The JuanT team',
  ].join('\n\n')

  return { html, text }
}
