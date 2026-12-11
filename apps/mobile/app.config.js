// Extends app.json with values that must not be committed.
//
// Maps: iOS uses Apple Maps (no key). Android uses Google Maps and needs an
// API key restricted to this app (package com.diatable.app + signing
// certificate), with "Maps SDK for Android" enabled. Set it as
// GOOGLE_MAPS_ANDROID_API_KEY in apps/mobile/.env for local builds and as an
// EAS environment variable for store builds. Without it the Android map
// stays grey; the rest of the app works.
module.exports = ({ config }) => {
  const androidKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY
  return {
    ...config,
    plugins: [
      ...(config.plugins ?? []),
      ['react-native-maps', androidKey ? { androidGoogleMapsApiKey: androidKey } : {}],
      // Crash reports (src/lib/sentry.ts). Source map upload is off
      // (SENTRY_DISABLE_AUTO_UPLOAD in eas.json) until a Sentry auth token
      // is set as an EAS secret.
      '@sentry/react-native',
    ],
  }
}
