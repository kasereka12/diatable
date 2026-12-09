const ALLOWED_ORIGINS = [
  'https://diatable.com',
  'https://www.diatable.com',
  'https://diatable.vercel.app',
  'http://localhost:5173',
]

const forbidden = () =>
  new Response(JSON.stringify({ error: 'Forbidden' }), {
    status: 403,
    headers: { 'Content-Type': 'application/json' },
  })

/**
 * CSRF guard for Edge Functions.
 *
 * Browsers (the website): the Origin header must be in the allowlist.
 * Native apps (the mobile app): they send no Origin header at all. Such a
 * request is accepted only if it carries `X-Requested-With: XMLHttpRequest`
 * (set by @diatable/core's createEdgeClient). This keeps CSRF protection:
 * a browser always sends Origin on cross-origin fetch and form POSTs, and a
 * cross-site form cannot set that header (nor a JSON Content-Type, checked
 * below), so a forged browser request still fails the allowlist.
 *
 * For POST requests the Content-Type must be application/json.
 *
 * Throws a 403 Response (not an Error) so callers can re-throw it directly:
 *   try { validateOrigin(req) } catch (e) { if (e instanceof Response) return e; throw e }
 */
export function validateOrigin(req: Request): void {
  const origin = req.headers.get('origin')

  if (origin === null) {
    if (req.headers.get('x-requested-with') !== 'XMLHttpRequest') throw forbidden()
  } else if (!ALLOWED_ORIGINS.includes(origin)) {
    throw forbidden()
  }

  if (req.method === 'POST') {
    const contentType = req.headers.get('content-type') ?? ''
    if (!contentType.includes('application/json')) throw forbidden()
  }
}
