import { queryClient } from './queryClient'

/**
 * Last data a page loaded, kept in memory for the browser tab (React Query
 * cache under ['snapshot', …]; never saved in the browser: private data).
 * Pages that load into local state read it to show their last screen at
 * once when the user comes back, then refresh silently.
 */
export function peekSnapshot<T>(name: string, userId: string | null | undefined): T | undefined {
  if (!userId) return undefined
  return queryClient.getQueryData<T>(['snapshot', name, userId])
}

export function keepSnapshot<T>(name: string, userId: string | null | undefined, data: T): void {
  if (!userId) return
  queryClient.setQueryData(['snapshot', name, userId], data)
}
