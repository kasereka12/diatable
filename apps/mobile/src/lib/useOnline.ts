import { useSyncExternalStore } from 'react'
import { onlineManager } from '@tanstack/react-query'

/** Network state as React Query sees it (NetInfo-backed, see queryClient.ts). */
export function useOnline(): boolean {
  return useSyncExternalStore(
    callback => onlineManager.subscribe(callback),
    () => onlineManager.isOnline(),
  )
}
