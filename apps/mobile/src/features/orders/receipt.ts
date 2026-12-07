import * as Print from 'expo-print'
import * as Sharing from 'expo-sharing'
import type { TFunction } from 'i18next'
import { optionsLabel, type OrderDetail } from '@diatable/core'

const esc = (s: string | null | undefined) =>
  String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string))

function money(n: number, lang: string) {
  const s = Number(n).toFixed(2)
  return `${lang === 'fr' ? s.replace('.', ',') : s} MAD`
}

/** A one-page receipt (A6-like) for a delivered order, as HTML for expo-print. */
export function receiptHtml(o: OrderDetail, t: TFunction, lang: string): string {
  const locale = lang === 'en' ? 'en-GB' : 'fr-FR'
  const when = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString(locale, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '')
  const lines = o.order_items.map(i => `
    <tr><td>${i.quantity}× ${esc(i.name)}${i.options?.length ? `<div class="muted">${esc(optionsLabel(i.options))}</div>` : ''}</td>
    <td class="r">${money(Number(i.price) * i.quantity, lang)}</td></tr>`).join('')
  const pay = o.payment_method === 'cash_on_delivery' ? t('mobile.receipt.paid_cash') : t('mobile.receipt.paid_card')
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    body{font-family:-apple-system,Roboto,Helvetica,Arial,sans-serif;color:#121212;margin:28px;font-size:13px}
    h1{font-size:20px;margin:0}.muted{color:#6b6b6b;font-size:11px}.r{text-align:right;white-space:nowrap}
    table{width:100%;border-collapse:collapse;margin-top:14px}td{padding:7px 0;border-bottom:1px solid #ececee;vertical-align:top}
    .tot td{border:0;font-weight:700;font-size:15px;padding-top:10px}.head{display:flex;justify-content:space-between;align-items:baseline}
    .accent{color:#c8481a}
  </style></head><body>
    <div class="head"><h1><span class="accent">Dia</span>Table</h1><span class="muted">#${esc(o.id.slice(0, 8).toUpperCase())}</span></div>
    <p class="muted">${esc(t('mobile.receipt.title'))} · ${esc(when(o.created_at))}<br>${esc(o.restaurants?.name ?? '')}</p>
    <table>${lines}
      <tr><td class="muted">${esc(t('mobile.orders.subtotal'))}</td><td class="r">${money(o.subtotal, lang)}</td></tr>
      ${o.delivery_mode === 'delivery' ? `<tr><td class="muted">${esc(t('mobile.orders.delivery_fee'))}</td><td class="r">${money(o.delivery_fee, lang)}</td></tr>` : ''}
      ${Number(o.service_fee) > 0 ? `<tr><td class="muted">${esc(t('mobile.orders.service_fee'))}</td><td class="r">${money(Number(o.service_fee), lang)}</td></tr>` : ''}
      ${Number(o.discount) > 0 ? `<tr><td class="muted">${esc(o.promo_code ? t('mobile.orders.discount_code', { code: o.promo_code }) : t('mobile.checkout.discount'))}</td><td class="r">-${money(Number(o.discount), lang)}</td></tr>` : ''}
      <tr class="tot"><td>${esc(t('mobile.orders.total'))}</td><td class="r">${money(o.total, lang)}</td></tr>
    </table>
    <p class="muted">${esc(pay)}${o.delivered_at ? ` · ${esc(t('mobile.receipt.delivered_at', { date: when(o.delivered_at) }))}` : ''}</p>
    ${o.delivery_mode === 'delivery' && o.delivery_address ? `<p class="muted">${esc(t('mobile.orders.address'))} : ${esc(o.delivery_address)}</p>` : ''}
    <p class="muted">${esc(t('mobile.receipt.thanks'))}</p>
  </body></html>`
}

/** Builds the PDF and opens the share sheet (WhatsApp, e-mail, save to files…). */
export async function shareReceipt(o: OrderDetail, t: TFunction, lang: string): Promise<void> {
  const { uri } = await Print.printToFileAsync({ html: receiptHtml(o, t, lang), width: 420, height: 595 })
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: t('mobile.receipt.share') })
  } else {
    await Print.printAsync({ uri })
  }
}
