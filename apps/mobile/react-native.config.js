// React Native Firebase (Analytics) is wired for Android only for now: its
// config plugin needs a GoogleService-Info.plist on iOS, and iOS builds also
// need "useFrameworks": "dynamic". Until both are set up, iOS does not link
// it (the JS wrapper, src/lib/analytics.ts, then does nothing).
module.exports = {
  dependencies: {
    '@react-native-firebase/app': { platforms: { ios: null } },
    '@react-native-firebase/analytics': { platforms: { ios: null } },
  },
}
