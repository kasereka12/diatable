import * as Sentry from '@sentry/react'

/**
 * Error monitoring with Sentry. Without VITE_SENTRY_DSN nothing is sent.
 * No cookies, no session replay, no personal data (sendDefaultPii off, user
 * reduced to its id): it only tells us that a page crashed, where and why.
 * Being needed to keep the service working, it does not depend on consent.
 */
const DSN = import.meta.env.VITE_SENTRY_DSN as string | undefined

export function initMonitoring() {
  if (!DSN) return
  Sentry.init({
    dsn: DSN,
    environment: import.meta.env.MODE,
    sendDefaultPii: false,
    // A few performance samples; errors are always sent.
    tracesSampleRate: 0.05,
    integrations: [Sentry.browserTracingIntegration()],
    beforeSend(event) {
      // Never keep emails, phones or IPs even if a message contains them.
      if (event.user) event.user = { id: event.user.id }
      return event
    },
  })
}

export function setMonitoringUser(id: string | null) {
  if (!DSN) return
  Sentry.setUser(id ? { id } : null)
}

export function reportError(error: unknown, context?: Record<string, unknown>) {
  if (!DSN) return
  Sentry.captureException(error, context ? { extra: context } : undefined)
}
