// Google Analytics 4 report for the admin "Audience" section.
//
// Reads the GA4 Data API with a Google service account (read-only), so the
// key never reaches the browser. Only a super admin or an active member of
// the marketing team may call it.
//
// Secrets (Supabase → Edge Functions → Secrets):
//   GA_PROPERTY_ID            numeric GA4 property id (Admin → Property details)
//   GA_SERVICE_ACCOUNT_JSON   the service account key file (JSON), whose
//                             e-mail is added as "Viewer" on the property
// Without them the function answers { configured: false }.
//
// verify_jwt = false (supabase/config.toml): the caller is checked by
// requireCaller (JWKS), like the other functions.

import { createClient } from 'npm:@supabase/supabase-js@2'
import { SignJWT, importPKCS8 } from 'npm:jose@5.9.6'
import { buildResponseHeaders, handleCors } from '../_shared/secureHeaders.ts'
import { validateOrigin } from '../_shared/csrf.ts'
import { requireCaller } from '../_shared/auth.ts'

const PROPERTY = Deno.env.get('GA_PROPERTY_ID') ?? ''
const SA_JSON = Deno.env.get('GA_SERVICE_ACCOUNT_JSON') ?? ''

let cachedToken: { value: string; exp: number } | null = null

/** OAuth access token for the service account (JWT bearer grant), cached ~1 h. */
async function accessToken(): Promise<string> {
  if (cachedToken && cachedToken.exp > Date.now() + 60_000) return cachedToken.value
  const sa = JSON.parse(SA_JSON) as { client_email: string; private_key: string }
  const key = await importPKCS8(sa.private_key, 'RS256')
  const now = Math.floor(Date.now() / 1000)
  const assertion = await new SignJWT({ scope: 'https://www.googleapis.com/auth/analytics.readonly' })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setIssuer(sa.client_email)
    .setAudience('https://oauth2.googleapis.com/token')
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(key)
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
  })
  const data = await res.json()
  if (!res.ok || !data.access_token) throw new Error(`google token: ${data.error_description ?? data.error ?? res.status}`)
  cachedToken = { value: data.access_token, exp: Date.now() + (data.expires_in ?? 3600) * 1000 }
  return cachedToken.value
}

type Row = { dimensionValues?: { value: string }[]; metricValues?: { value: string }[] }
type Report = { rows?: Row[] }

async function batch(token: string, requests: unknown[]): Promise<Report[]> {
  const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${PROPERTY}:batchRunReports`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ requests }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(`ga: ${data.error?.message ?? res.status}`)
  return data.reports ?? []
}

const rows = (r: Report | undefined) => (r?.rows ?? []).map(row => ({
  key: row.dimensionValues?.[0]?.value ?? '',
  values: (row.metricValues ?? []).map(m => Number(m.value) || 0),
}))

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

Deno.serve(async (req: Request) => {
  const preflight = handleCors(req)
  if (preflight) return preflight
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: buildResponseHeaders(req, { 'Content-Type': 'application/json' }) })

  try {
    validateOrigin(req)
    const caller = await requireCaller(req)

    // Super admin, or an active member of the marketing team.
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const { data: me } = await admin.from('profiles').select('role, staff_team, status').eq('id', caller.id).maybeSingle()
    const allowed = me && (me.role === 'admin' || (me.role === 'staff' && me.staff_team === 'marketing' && (me.status ?? 'active') === 'active'))
    // Admin and staff rights need a session confirmed with the 2FA code (migration 20261243).
    if (!allowed || caller.aal !== 'aal2') return json({ error: 'forbidden' }, 403)

    if (!PROPERTY || !SA_JSON) return json({ configured: false })

    const body = await req.json().catch(() => ({})) as { from?: string; to?: string; platform?: string }
    const startDate = body.from && DATE_RE.test(body.from) ? body.from : '30daysAgo'
    const endDate = body.to && DATE_RE.test(body.to) ? body.to : 'today'
    const dateRanges = [{ startDate, endDate }]
    // The app (Firebase Analytics, platform Android / iOS) and the website
    // (platform "web") share the property: 'web' or 'app' keeps one of them.
    const platformFilter = body.platform === 'web'
      ? { filter: { fieldName: 'platform', stringFilter: { value: 'web', matchType: 'EXACT', caseSensitive: false } } }
      : body.platform === 'app'
        ? { filter: { fieldName: 'platform', inListFilter: { values: ['Android', 'iOS'] } } }
        : null
    const only = (filter?: unknown) => {
      const parts = [platformFilter, filter].filter(Boolean)
      return parts.length === 0 ? {} : { dimensionFilter: parts.length === 1 ? parts[0] : { andGroup: { expressions: parts } } }
    }
    const top = (dimension: string, metric: string, limit = 10) => ({
      dateRanges, dimensions: [{ name: dimension }], metrics: [{ name: metric }],
      orderBys: [{ metric: { metricName: metric }, desc: true }], limit, ...only(),
    })

    const token = await accessToken()
    const [a, b] = await Promise.all([
      batch(token, [
        { dateRanges, metrics: ['activeUsers', 'newUsers', 'sessions', 'screenPageViews', 'engagementRate', 'averageSessionDuration'].map(name => ({ name })), ...only() },
        { dateRanges, dimensions: [{ name: 'date' }], metrics: [{ name: 'activeUsers' }, { name: 'sessions' }], orderBys: [{ dimension: { dimensionName: 'date' } }], limit: 400, ...only() },
        top('sessionDefaultChannelGroup', 'sessions'),
        top('sessionSource', 'sessions'),
        // Page path on the website, screen name in the app.
        top('unifiedPagePathScreen', 'screenPageViews'),
      ]),
      batch(token, [
        top('deviceCategory', 'activeUsers', 5),
        top('city', 'activeUsers'),
        {
          dateRanges, dimensions: [{ name: 'eventName' }], metrics: [{ name: 'eventCount' }],
          ...only({ filter: { fieldName: 'eventName', inListFilter: { values: ['page_view', 'screen_view', 'add_to_cart', 'begin_checkout', 'purchase', 'sign_up', 'login'] } } }),
        },
        // Website vs app, always over both.
        { dateRanges, dimensions: [{ name: 'platform' }], metrics: [{ name: 'activeUsers' }, { name: 'sessions' }], orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }], limit: 5 },
      ]),
    ])

    const totals = rows(a[0])[0]?.values ?? []
    return json({
      configured: true,
      period: { from: startDate, to: endDate },
      totals: {
        users: totals[0] ?? 0, newUsers: totals[1] ?? 0, sessions: totals[2] ?? 0,
        pageViews: totals[3] ?? 0, engagementRate: totals[4] ?? 0, avgSessionSec: totals[5] ?? 0,
      },
      daily: rows(a[1]).map(r => ({ date: r.key, users: r.values[0], sessions: r.values[1] })),
      channels: rows(a[2]).map(r => ({ name: r.key, sessions: r.values[0] })),
      sources: rows(a[3]).map(r => ({ name: r.key, sessions: r.values[0] })),
      pages: rows(a[4]).map(r => ({ path: r.key, views: r.values[0] })),
      devices: rows(b[0]).map(r => ({ name: r.key, users: r.values[0] })),
      cities: rows(b[1]).map(r => ({ name: r.key, users: r.values[0] })),
      events: Object.fromEntries(rows(b[2]).map(r => [r.key, r.values[0]])),
      platforms: rows(b[3]).map(r => ({ name: r.key, users: r.values[0], sessions: r.values[1] })),
    })
  } catch (e) {
    if (e instanceof Response) return e
    console.error('ga-report', e)
    return json({ error: 'ga_failed', message: e instanceof Error ? e.message : String(e) }, 502)
  }
})
