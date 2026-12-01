/** Morocco's country calling code. The app is Morocco-only for now. */
export const MA_PREFIX = '+212'

/**
 * Normalises a Moroccan mobile number to E.164 (+2126XXXXXXXX / +2127XXXXXXXX).
 * Accepts the usual ways people type it: "06 12 34 56 78", "612345678",
 * "+212 6 12 34 56 78", "00212612345678", with spaces, dots or dashes.
 * Returns null when it is not a Moroccan mobile (SMS needs 06 / 07).
 */
export function toMoroccanE164(input: string): string | null {
  let digits = input.replace(/[^\d+]/g, '')
  if (digits.startsWith('+212')) digits = digits.slice(4)
  else if (digits.startsWith('00212')) digits = digits.slice(5)
  else if (digits.startsWith('212') && digits.length === 12) digits = digits.slice(3)
  digits = digits.replace(/\+/g, '')
  if (digits.length === 10 && digits.startsWith('0')) digits = digits.slice(1)
  return /^[67]\d{8}$/.test(digits) ? `${MA_PREFIX}${digits}` : null
}

/** How to show an account: its email, else its phone (Supabase stores it without "+"). */
export function accountContact(user: { email?: string | null; phone?: string | null } | null | undefined): string | null {
  if (!user) return null
  if (user.email) return user.email
  if (user.phone) return formatMoroccanPhone(user.phone.startsWith('+') ? user.phone : `+${user.phone}`)
  return null
}

/** "+212612345678" → "+212 6 12 34 56 78" (for display). */
export function formatMoroccanPhone(e164: string): string {
  const national = e164.replace(/^\+212/, '')
  const m = national.match(/^(\d)(\d{2})(\d{2})(\d{2})(\d{2})$/)
  return m ? `${MA_PREFIX} ${m.slice(1).join(' ')}` : e164
}
