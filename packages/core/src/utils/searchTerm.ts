/**
 * Pattern for an ilike search inside a PostgREST `or=(...)` filter.
 * The wildcards % and _ are removed, and so are the characters that build
 * that filter (comma, parentheses, quotes, backslash): typed in a search box,
 * they must not add conditions of their own. Returns null when nothing is left.
 */
export function ilikeTerm(search: string): string | null {
  const cleaned = search.replace(/[%_,()"'\\]/g, ' ').replace(/\s+/g, ' ').trim()
  return cleaned ? `%${cleaned}%` : null
}
