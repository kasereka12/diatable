import { Platform } from 'react-native'
import Constants from 'expo-constants'

/**
 * Android needs a Google Maps key at build time (app.config.js); without one
 * MapView crashes the app, so screens show a fallback or hide the map.
 * iOS uses Apple Maps (no key).
 */
export const mapsAvailable = Platform.OS !== 'android' || Constants.expoConfig?.extra?.androidMapsKey === true
