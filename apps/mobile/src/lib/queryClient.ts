import { useEffect } from 'react'
import { AppState, Platform } from 'react-native'
import NetInfo from '@react-native-community/netinfo'
import { QueryClient, focusManager, onlineManager } from '@tanstack/react-query'

// Same defaults as the web (apps/web/src/lib/queryClient.ts).
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,   // 5 minutes
      gcTime:    10 * 60 * 1000,  // 10 minutes
      retry: 1,
    },
  },
})

// Online state from the device's network status. NetInfo reports
// isInternetReachable = null while it is still checking: only treat the
// device as offline once it is known to be.
onlineManager.setEventListener(setOnline =>
  NetInfo.addEventListener(state => {
    setOnline(state.isConnected !== false && state.isInternetReachable !== false)
  }),
)

/**
 * React Native has no window focus event: tell React Query the app is
 * "focused" when it comes back to the foreground, so stale queries refetch.
 * Mount once, in the root layout.
 */
export function useAppStateFocus(): void {
  useEffect(() => {
    if (Platform.OS === 'web') return
    const subscription = AppState.addEventListener('change', status => {
      focusManager.setFocused(status === 'active')
    })
    return () => subscription.remove()
  }, [])
}
