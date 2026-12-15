// Extends app.json with values that must not be committed.
//
// Maps: iOS uses Apple Maps (no key). Android uses Google Maps and needs an
// API key restricted to this app (package com.diatable.app + signing
// certificate), with "Maps SDK for Android" enabled. Set it as
// GOOGLE_MAPS_ANDROID_API_KEY in apps/mobile/.env for local builds and as an
// EAS environment variable for store builds. Without it Google Maps
// crashes the app when a map opens, so extra.androidMapsKey tells the app
// to show no map on Android (src/features/orders/TrackingMap.tsx).
//
// Push (Android): Firebase's google-services.json links the app to the
// Firebase project used by FCM. Not committed: on EAS it is a "file"
// environment variable GOOGLE_SERVICES_JSON (its value is the path of the
// uploaded file); locally, put the file at apps/mobile/google-services.json.
// Without it the build works and Android simply gets no push.
const fs = require('fs')
const path = require('path')

module.exports = ({ config }) => {
  const androidKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY
  const localServices = path.join(__dirname, 'google-services.json')
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON
    ?? (fs.existsSync(localServices) ? './google-services.json' : undefined)
  return {
    ...config,
    extra: { ...config.extra, androidMapsKey: !!androidKey },
    android: {
      ...config.android,
      ...(googleServicesFile ? { googleServicesFile } : {}),
    },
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
