/**
 * Readable reason from anything thrown: an Error, a Supabase/PostgREST error
 * object ({ message, code, details, hint }) or a string. Empty when unknown.
 * Shown in parentheses under a user message to diagnose server refusals.
 */
export function errorText(e: unknown): string {
  if (!e) return ''
  if (typeof e === 'string') return e
  if (typeof e === 'object') {
    const o = e as { message?: unknown; code?: unknown; details?: unknown; hint?: unknown }
    const parts = [o.message, o.details, o.hint].filter(x => typeof x === 'string' && x.trim()) as string[]
    const code = typeof o.code === 'string' && o.code ? `[${o.code}] ` : ''
    if (parts.length) return code + parts.join(' — ')
  }
  return String(e)
}

/** "message\n\n(reason)" or just the message when there is no reason. */
export function withReason(message: string, e: unknown): string {
  const reason = errorText(e)
  if (__DEV__ || reason) console.warn('[error]', message, e)
  return reason ? `${message}\n\n(${reason})` : message
}
