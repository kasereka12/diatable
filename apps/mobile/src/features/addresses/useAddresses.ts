import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { deleteAddress, fetchAddresses, saveAddress, updateAddressPoint, type AddressInput, type CustomerAddress } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { supabase } from '@/lib/supabase'

const key = (userId: string | undefined) => ['addresses', userId] as const

/** Key + fetcher, shared with the tab prefetch (client layout). */
export const addressesQuery = (userId: string | undefined) => ({ queryKey: key(userId), queryFn: () => fetchAddresses(supabase) })

/** The signed-in customer's saved delivery addresses (Maison, Bureau…). */
export function useAddresses() {
  const { session } = useSession()
  const userId = session?.user.id
  const queryClient = useQueryClient()

  const addresses = useQuery({
    ...addressesQuery(userId),
    enabled: !!userId,
  })

  const save = useMutation({
    mutationFn: (input: AddressInput) => saveAddress(supabase, input),
    onSuccess: saved => queryClient.setQueryData<CustomerAddress[]>(key(userId), old => [saved, ...(old ?? [])]),
  })

  const remove = useMutation({
    mutationFn: (id: string) => deleteAddress(supabase, id),
    onSuccess: (_, id) => queryClient.setQueryData<CustomerAddress[]>(key(userId), old => (old ?? []).filter(a => a.id !== id)),
  })

  /** Places a saved address exactly (map). */
  const movePoint = useMutation({
    mutationFn: ({ id, point }: { id: string; point: Parameters<typeof updateAddressPoint>[2] }) => updateAddressPoint(supabase, id, point),
    onSuccess: saved => queryClient.setQueryData<CustomerAddress[]>(key(userId), old => (old ?? []).map(a => (a.id === saved.id ? saved : a))),
  })

  return { addresses, save, remove, movePoint }
}
