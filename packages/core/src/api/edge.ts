export interface EdgeClientConfig {
  url: string
  anonKey: string
  /** Underlying fetch implementation. Defaults to the global fetch (resolved at call time). */
  fetch?: typeof fetch
}

export interface EdgeClient {
  /**
   * Call a Supabase Edge Function with the required CSRF-safe headers.
   * POST with a JSON body when `body` is given, GET otherwise.
   *
   * @example
   * const res = await edge.call('my-function', { data: 1 })
   */
  call(functionName: string, body?: unknown, options?: RequestInit): Promise<Response>
}

export function createEdgeClient(config: EdgeClientConfig): EdgeClient {
  const { url, anonKey, fetch: baseFetch } = config
  return {
    call(functionName: string, body?: unknown, options: RequestInit = {}): Promise<Response> {
      const endpoint = `${url}/functions/v1/${functionName}`
      const headers = new Headers(options.headers)
      headers.set('Content-Type', 'application/json')
      headers.set('X-Requested-With', 'XMLHttpRequest')
      headers.set('apikey', anonKey)
      // Default to anon key; authenticated callers override with their user JWT
      if (!headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${anonKey}`)
      }

      return (baseFetch ?? fetch)(endpoint, {
        method: body !== undefined ? 'POST' : 'GET',
        ...options,
        headers,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      })
    },
  }
}
