/** Reads the PKCE code (query) or implicit-flow tokens (hash) from an auth deep link. */
export function parseAuthCallback(url: string): { code?: string; accessToken?: string; refreshToken?: string; type?: string; error?: string } {
  const [beforeHash, hash = ''] = url.split('#')
  const query = beforeHash.includes('?') ? beforeHash.slice(beforeHash.indexOf('?') + 1) : ''
  const q = new URLSearchParams(query)
  const h = new URLSearchParams(hash)
  return {
    code: q.get('code') ?? undefined,
    accessToken: h.get('access_token') ?? undefined,
    refreshToken: h.get('refresh_token') ?? undefined,
    // 'recovery' for a password reset link (hash in the implicit flow, query otherwise).
    type: h.get('type') ?? q.get('type') ?? undefined,
    // Provider refusal (e.g. the user denied access), readable message first.
    error: h.get('error_description') ?? q.get('error_description') ?? h.get('error') ?? q.get('error') ?? undefined,
  }
}

