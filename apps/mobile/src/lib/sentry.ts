import * as Sentry from '@sentry/react-native'
import type { ComponentType } from 'react'
import Constants from 'expo-constants'

/**
 * Crash and error reports (Sentry). On only when EXPO_PUBLIC_SENTRY_DSN is
 * set at build time (EAS environment variable, preview + production) and
 * never in development, so Metro sessions do not fill the project.
 *
 * Privacy: no personal data is sent (sendDefaultPii false, no screenshots,
 * no session replay). Only the user's id is attached once signed in, to
 * tell how many people a bug touches.
 */
const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN

export const sentryEnabled = !!dsn && !__DEV__

if (sentryEnabled) {
  Sentry.init({
    dsn,
    environment: process.env.EXPO_PUBLIC_SENTRY_ENV ?? 'production',
    release: `diatable@${Constants.expoConfig?.version ?? '0.0.0'}`,
    sendDefaultPii: false,
    attachScreenshot: false,
    // A sample of screen loads and network timings, enough to spot slow screens.
    tracesSampleRate: 0.1,
    // Supabase tokens can appear in URLs (auth callback): drop query strings.
    beforeBreadcrumb(breadcrumb) {
      const url = breadcrumb.data?.url
      if (typeof url === 'string') breadcrumb.data = { ...breadcrumb.data, url: url.split('?')[0].split('#')[0] }
      return breadcrumb
    },
  })
}

/** Ties reports to the signed-in user's id (or clears it on sign-out). */
export function setSentryUser(id: string | null) {
  if (!sentryEnabled) return
  Sentry.setUser(id ? { id } : null)
}

/** Wraps the root component: catches render errors and native crashes. */
export const wrapRoot = <P extends Record<string, unknown>>(component: ComponentType<P>) =>
  (sentryEnabled ? Sentry.wrap(component) : component)
