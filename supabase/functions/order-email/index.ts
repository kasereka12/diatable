// E-mails the customer at the key moments of an order: confirmed by the
// restaurant, delivered (or collected), cancelled.
//
// Called by a Database Webhook, not by the apps. Setup (dashboard, once):
//   1. Edge Functions → Secrets:
//        RESEND_API_KEY      a Resend API key (Sending access, diatable.com)
//        ORDER_EMAIL_SECRET  a long random string
//      (optional: SITE_ORIGIN, default https://diatable.com)
//   2. Database → Webhooks → Create: table public.orders, event UPDATE,
//      type "Supabase Edge Functions" → order-email, method POST,
//      HTTP header  x-email-secret: <the same secret>.
// verify_jwt is off (supabase/config.toml): the shared secret header is what
// authenticates the webhook. The confirmation is sent once per order
// (orders.confirmation_email_sent_at, migration 20261229); delivered and
// cancelled once thanks to Resend's idempotency key.

import { createClient } from 'npm:@supabase/supabase-js@2'
import { esc, json, layout, mad, REPLY_TO, sameSecret, sendEmail, SITE } from '../_shared/email.ts'

const PAYMENT: Record<string, string> = {
  cash_on_delivery: 'Espèces à la livraison',
  card: 'Carte bancaire (payée)',
  mobile_payment: 'Paiement mobile',
}

function dateFr(iso: string) {
  return new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Casablanca',
  }).format(new Date(iso))
}

type Item = { name: string; quantity: number; price: number; options?: { group?: string; name: string }[] | null; notes?: string | null }

function render(o: any, items: Item[], restaurant: { name: string; phone?: string | null }, firstName: string) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const ref = String(o.id).slice(0, 8).toUpperCase()
  const pickup = o.delivery_mode === 'pickup'
  const when = o.scheduled_for
    ? `Prévue pour ${dateFr(o.scheduled_for)}`
    : o.estimated_time ? `Environ ${o.estimated_time} min` : null

  const rows = items.map(i => {
    const opts = (i.options ?? []).map(op => esc(op.name)).join(', ')
    return `<tr>
      <td style="padding:10px 0;border-bottom:1px solid #e8dfd2;color:#1f1a17;font-size:15px;">
        <strong>${i.quantity} × ${esc(i.name)}</strong>
        ${opts ? `<div style="color:#6b5d54;font-size:13px;margin-top:2px;">${opts}</div>` : ''}
        ${i.notes ? `<div style="color:#6b5d54;font-size:13px;margin-top:2px;font-style:italic;">« ${esc(i.notes)} »</div>` : ''}
      </td>
      <td style="padding:10px 0;border-bottom:1px solid #e8dfd2;text-align:right;white-space:nowrap;color:#1f1a17;font-size:15px;">${mad(i.price * i.quantity)}</td>
    </tr>`
  }).join('')

  const line = (label: string, value: string, strong = false) => `<tr>
    <td style="padding:4px 0;color:${strong ? '#1f1a17' : '#6b5d54'};font-size:${strong ? 16 : 14}px;${strong ? 'font-weight:700;' : ''}">${label}</td>
    <td style="padding:4px 0;text-align:right;color:#1f1a17;font-size:${strong ? 16 : 14}px;${strong ? 'font-weight:700;' : ''}">${value}</td>
  </tr>`

  const fees = Number(o.service_fee) > 0 ? line('Frais de service', mad(o.service_fee)) : ''
  const delivery = pickup ? line('Retrait sur place', mad(0)) : line('Livraison', mad(o.delivery_fee))
  const discount = Number(o.discount) > 0 ? line(`Réduction${o.promo_code ? ` (${esc(o.promo_code)})` : ''}`, `− ${mad(o.discount)}`) : ''

  return `<!doctype html><html lang="fr"><body style="margin:0;background:#f7f2ea;font-family:Georgia,'Times New Roman',serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f7f2ea;padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fffdf9;border:1px solid #e8dfd2;border-radius:16px;">
        <tr><td style="padding:28px 28px 8px;">
          <div style="font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:#a8481c;font-family:Arial,sans-serif;font-weight:700;">DiaTable</div>
          <h1 style="margin:14px 0 6px;font-size:26px;line-height:1.2;color:#1f1a17;">${firstName ? `${esc(firstName)}, votre` : 'Votre'} commande est confirmée</h1>
          <p style="margin:0;color:#4a3f38;font-size:16px;line-height:1.5;font-family:Arial,sans-serif;">
            <strong>${esc(restaurant.name)}</strong> a accepté votre commande et commence à la préparer.
          </p>
        </td></tr>
        <tr><td style="padding:16px 28px 0;font-family:Arial,sans-serif;">
          <table role="presentation" width="100%" style="background:#f7f2ea;border-radius:12px;" cellpadding="0" cellspacing="0"><tr><td style="padding:14px 16px;font-size:14px;color:#4a3f38;line-height:1.6;">
            Commande <strong style="color:#1f1a17;">#${ref}</strong><br>
            ${when ? `${esc(when)}<br>` : ''}
            ${pickup ? 'À retirer au restaurant' : `Livraison : ${esc(o.delivery_address)}`}
          </td></tr></table>
        </td></tr>
        <tr><td style="padding:18px 28px 0;font-family:Arial,sans-serif;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:10px;">
            ${line('Sous-total', mad(o.subtotal))}${delivery}${fees}${discount}${line('Total', mad(o.total), true)}
            ${line('Paiement', esc(PAYMENT[o.payment_method] ?? o.payment_method))}
          </table>
        </td></tr>
        <tr><td style="padding:24px 28px 8px;font-family:Arial,sans-serif;" align="left">
          <a href="${SITE}/mes-commandes" style="display:inline-block;background:#1f1a17;color:#ffffff;text-decoration:none;padding:13px 22px;border-radius:999px;font-weight:700;font-size:15px;">Suivre ma commande</a>
          ${pickup ? '' : '<p style="margin:14px 0 0;color:#6b5d54;font-size:13px;line-height:1.5;">Le code de remise à donner au livreur se trouve dans le suivi de la commande.</p>'}
        </td></tr>
        <tr><td style="padding:20px 28px 28px;font-family:Arial,sans-serif;color:#6b5d54;font-size:12px;line-height:1.6;border-top:1px solid #e8dfd2;">
          Une question ? Répondez à ce mail ou écrivez à <a href="mailto:${REPLY_TO}" style="color:#a8481c;">${REPLY_TO}</a>${restaurant.phone ? `, ou appelez le restaurant au ${esc(restaurant.phone)}` : ''}.<br>
          DiaTable · Casablanca
        </td></tr>
      </table>
    </td></tr>
  </table></body></html>`
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type Db = ReturnType<typeof createClient>

/** The customer's address and first name, or null without an e-mail. */
async function customerOf(db: Db, o: any): Promise<{ email: string; firstName: string } | null> {
  if (!o.customer_id) return null
  const { data: profile } = await db.from('profiles').select('email, full_name').eq('id', o.customer_id).maybeSingle()
  let email = (profile as any)?.email as string | null | undefined
  if (!email) {
    const { data } = await db.auth.admin.getUserById(o.customer_id)
    email = data?.user?.email
  }
  if (!email) return null
  return { email, firstName: String(o.customer_name || (profile as any)?.full_name || '').trim().split(/\s+/)[0] ?? '' }
}

/** Delivered (or collected at the table): thanks, and an invitation to rate. */
function renderDelivered(o: any, restaurant: string, firstName: string) {
  const ref = String(o.id).slice(0, 8).toUpperCase()
  const pickup = o.delivery_mode === 'pickup'
  return layout({
    title: `${firstName ? `${esc(firstName)}, bon` : 'Bon'} appétit !`,
    paragraphs: [
      pickup
        ? `Votre commande <strong>#${ref}</strong> chez <strong>${esc(restaurant)}</strong> a bien été récupérée.`
        : `Votre commande <strong>#${ref}</strong> de <strong>${esc(restaurant)}</strong> a bien été livrée.`,
      'Votre avis aide les autres clients et la cuisine : il ne prend qu’une minute.',
    ],
    note: `Total payé : <strong style="color:#1f1a17;">${mad(o.total)}</strong>`,
    button: { label: 'Donner mon avis', href: `${SITE}/mes-commandes` },
  })
}

/** Cancelled: what happens next. */
function renderCancelled(o: any, restaurant: string, firstName: string) {
  const ref = String(o.id).slice(0, 8).toUpperCase()
  const paidByCard = o.payment_method === 'card' && o.payment_status === 'paid'
  return layout({
    title: `${firstName ? `${esc(firstName)}, votre` : 'Votre'} commande a été annulée`,
    paragraphs: [
      `La commande <strong>#${ref}</strong> chez <strong>${esc(restaurant)}</strong> a été annulée.`,
      paidByCard
        ? 'Vous l’aviez payée par carte : elle vous sera remboursée sur la carte utilisée. Écrivez-nous si vous ne voyez pas le remboursement.'
        : 'Vous n’avez rien à payer pour cette commande.',
    ],
    button: { label: 'Commander à nouveau', href: `${SITE}/restaurants` },
  })
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json(405, { error: 'Method Not Allowed' })

  const expected = Deno.env.get('ORDER_EMAIL_SECRET')
  const given = req.headers.get('x-email-secret') ?? ''
  if (!expected || !sameSecret(given, expected)) return json(401, { error: 'Unauthorized' })

  const apiKey = Deno.env.get('RESEND_API_KEY')
  if (!apiKey) return json(200, { sent: false, skipped: 'RESEND_API_KEY not set' })

  try {
    const payload = await req.json()
    const rec = payload?.record
    const old = payload?.old_record
    if (payload?.table !== 'orders' || payload?.type !== 'UPDATE' || !rec?.id) return json(200, { skipped: 'not an order update' })
    if (old?.status === rec.status) return json(200, { skipped: 'status unchanged' })

    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

    // Delivered / cancelled: one short mail each.
    if (rec.status === 'delivered' || rec.status === 'cancelled') {
      const who = await customerOf(db, rec)
      if (!who) return json(200, { sent: false, skipped: 'customer has no e-mail' })
      const { data: r } = await db.from('restaurants').select('name').eq('id', rec.restaurant_id).maybeSingle()
      const name = (r as any)?.name ?? 'DiaTable'
      const ref = String(rec.id).slice(0, 8).toUpperCase()
      const delivered = rec.status === 'delivered'
      const ok = await sendEmail(
        apiKey, who.email,
        delivered ? `Commande #${ref} ${rec.delivery_mode === 'pickup' ? 'récupérée' : 'livrée'} · ${name}` : `Commande #${ref} annulée · ${name}`,
        delivered ? renderDelivered(rec, name, who.firstName) : renderCancelled(rec, name, who.firstName),
        `order-${rec.status}-${rec.id}`,
      )
      return json(ok ? 200 : 502, { sent: ok })
    }

    // Only the moment the restaurant confirms.
    if (rec.status !== 'confirmed') return json(200, { skipped: 'no e-mail for this status' })
    if (rec.confirmation_email_sent_at) return json(200, { skipped: 'already sent' })

    // Claim the order first, so two deliveries of the webhook send one mail.
    const { data: claimed, error: claimErr } = await db.from('orders')
      .update({ confirmation_email_sent_at: new Date().toISOString() })
      .eq('id', rec.id).is('confirmation_email_sent_at', null)
      .select('*').maybeSingle()
    if (claimErr) throw claimErr
    if (!claimed) return json(200, { skipped: 'already sent' })

    const [{ data: items }, { data: restaurant }, who] = await Promise.all([
      db.from('order_items').select('name, quantity, price, options, notes').eq('order_id', rec.id),
      db.from('restaurants').select('name, phone').eq('id', (claimed as any).restaurant_id).maybeSingle(),
      customerOf(db, claimed),
    ])
    if (!who) return json(200, { sent: false, skipped: 'customer has no e-mail' })

    const ref = String((claimed as any).id).slice(0, 8).toUpperCase()
    const html = render(claimed, (items ?? []) as Item[], (restaurant as any) ?? { name: 'Votre restaurant' }, who.firstName)
    const ok = await sendEmail(apiKey, who.email, `Commande #${ref} confirmée · ${(restaurant as any)?.name ?? 'DiaTable'}`, html, `order-confirmed-${(claimed as any).id}`)
    if (!ok) {
      // Give the order back so a later retry can send it.
      await db.from('orders').update({ confirmation_email_sent_at: null }).eq('id', rec.id)
      return json(502, { sent: false })
    }
    return json(200, { sent: true })
  } catch (e) {
    console.error('order-email', e instanceof Error ? e.message : e)
    return json(500, { error: 'order_email_failed' })
  }
})
