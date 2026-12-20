/**
 * Rule for a new password (sign-up, reset, change), same on the site and in
 * the app: at least 8 characters, with at least one letter and one digit.
 * Supabase Auth applies the same rule (Authentication > Providers > Email);
 * existing shorter passwords still sign in.
 */
export const PASSWORD_MIN_LENGTH = 8

export function isStrongPassword(password: string): boolean {
  return password.length >= PASSWORD_MIN_LENGTH && /\p{L}/u.test(password) && /\d/.test(password)
}
