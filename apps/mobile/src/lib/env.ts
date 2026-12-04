// Public configuration, inlined by Expo at build time from apps/mobile/.env.
// Each variable must be read with its full literal name (process.env.EXPO_PUBLIC_X)
// for the inlining to work: no destructuring, no dynamic access.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY

const missing = [
  !supabaseUrl && 'EXPO_PUBLIC_SUPABASE_URL',
  !supabaseAnonKey && 'EXPO_PUBLIC_SUPABASE_ANON_KEY',
].filter(Boolean)

if (missing.length > 0) {
  throw new Error(
    `Missing environment variables: ${missing.join(', ')}.\n` +
    'Copy apps/mobile/.env.example to apps/mobile/.env, fill it in, then restart with `npx expo start --clear`.',
  )
}

export const supabaseConfig = {
  url: supabaseUrl as string,
  anonKey: supabaseAnonKey as string,
}

/**
 * Public web address of DiaTable (EXPO_PUBLIC_SITE_URL, no trailing slash),
 * for links to the web dashboard and shared restaurant links. Null when not
 * set: those links are then hidden.
 */
const siteUrl = process.env.EXPO_PUBLIC_SITE_URL
export const SITE_URL: string | null = siteUrl ? siteUrl.replace(/\/+$/, '') : null
