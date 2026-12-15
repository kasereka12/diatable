// Shared pieces of the e-mails DiaTable sends through Resend (order-email,
// account-email): same look as the order confirmation, same sender.

export const SITE = Deno.env.get('SITE_ORIGIN') ?? 'https://diatable.com'
export const FROM = 'DiaTable <no-reply@diatable.com>'
export const REPLY_TO = 'support@diatable.com'

export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
export const mad = (n: unknown) => `${(Number(n) || 0).toFixed(2).replace('.', ',')} MAD`

export function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

/** Constant-time comparison of a webhook's shared secret. */
export function sameSecret(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export const firstNameOf = (full: unknown) => String(full ?? '').trim().split(/\s+/)[0] ?? ''

/**
 * One e-mail: title, paragraphs (already HTML), an optional framed note and
 * a button. Texts passed in must already be escaped where they hold user data.
 */
export function layout(o: { title: string; paragraphs: string[]; note?: string; button?: { label: string; href: string }; footer?: string }) {
  const ps = o.paragraphs.map(p => `<p style="margin:0 0 12px;color:#4a3f38;font-size:16px;line-height:1.55;font-family:Arial,sans-serif;">${p}</p>`).join('')
  return `<!doctype html><html lang="fr"><body style="margin:0;background:#f7f2ea;font-family:Georgia,'Times New Roman',serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f7f2ea;padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fffdf9;border:1px solid #e8dfd2;border-radius:16px;">
        <tr><td style="padding:28px 28px 8px;">
          <div style="font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:#a8481c;font-family:Arial,sans-serif;font-weight:700;">DiaTable</div>
          <h1 style="margin:14px 0 14px;font-size:26px;line-height:1.2;color:#1f1a17;">${o.title}</h1>
          ${ps}
        </td></tr>
        ${o.note ? `<tr><td style="padding:4px 28px 0;font-family:Arial,sans-serif;">
          <table role="presentation" width="100%" style="background:#f7f2ea;border-radius:12px;" cellpadding="0" cellspacing="0"><tr><td style="padding:14px 16px;font-size:14px;color:#4a3f38;line-height:1.6;">${o.note}</td></tr></table>
        </td></tr>` : ''}
        ${o.button ? `<tr><td style="padding:22px 28px 8px;font-family:Arial,sans-serif;" align="left">
          <a href="${o.button.href}" style="display:inline-block;background:#1f1a17;color:#ffffff;text-decoration:none;padding:13px 22px;border-radius:999px;font-weight:700;font-size:15px;">${o.button.label}</a>
        </td></tr>` : ''}
        <tr><td style="padding:20px 28px 28px;font-family:Arial,sans-serif;color:#6b5d54;font-size:12px;line-height:1.6;border-top:1px solid #e8dfd2;">
          ${o.footer ?? `Une question ? Répondez à ce mail ou écrivez à <a href="mailto:${REPLY_TO}" style="color:#a8481c;">${REPLY_TO}</a>.`}<br>
          DiaTable · Casablanca
        </td></tr>
      </table>
    </td></tr>
  </table></body></html>`
}

/**
 * Sends through Resend. The idempotency key makes a webhook delivered twice
 * send one mail (Resend keeps keys 24 h). Returns false when Resend refused.
 */
export async function sendEmail(apiKey: string, to: string, subject: string, html: string, idempotencyKey: string): Promise<boolean> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify({ from: FROM, to: [to], reply_to: REPLY_TO, subject, html }),
  })
  if (!res.ok) console.error('email: resend failed', res.status, (await res.text()).slice(0, 300))
  return res.ok
}
