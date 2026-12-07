import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  fetchDepositAccounts,
  fetchDepositMovements,
  fetchIdentity,
  fetchMyDeposits,
  fetchMyRefunds,
  fetchPartnerStatus,
  queryKeys,
  type PartnerRole,
} from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { supabase } from '@/lib/supabase'

/** Checklist status (identity, deposit, rules). null data: migration not applied, nothing to ask. */
export function usePartnerStatus(role: PartnerRole, enabled = true) {
  const { session } = useSession()
  const uid = session?.user.id
  return useQuery({
    queryKey: queryKeys.partner(uid, role),
    queryFn: () => fetchPartnerStatus(supabase, role),
    enabled: !!uid && enabled,
    staleTime: 60_000,
  })
}

export function useIdentity() {
  const { session } = useSession()
  const uid = session?.user.id
  return useQuery({
    queryKey: queryKeys.partnerPart(uid, 'any', 'identity'),
    queryFn: () => fetchIdentity(supabase, uid as string),
    enabled: !!uid,
  })
}

export function useDepositAccounts() {
  return useQuery({ queryKey: queryKeys.depositAccounts(), queryFn: () => fetchDepositAccounts(supabase), staleTime: 10 * 60_000 })
}

/** Movements (the balance history), declared deposits and refund requests. */
export function useDepositHistory(role: PartnerRole) {
  const { session } = useSession()
  const uid = session?.user.id
  return useQuery({
    queryKey: queryKeys.partnerPart(uid, role, 'history'),
    queryFn: async () => {
      const [movements, deposits, refunds] = await Promise.all([
        fetchDepositMovements(supabase, uid as string, role),
        fetchMyDeposits(supabase, uid as string, role),
        fetchMyRefunds(supabase, uid as string, role),
      ])
      return { movements, deposits, refunds }
    },
    enabled: !!uid,
  })
}

/** Refreshes everything about the partner file (after a submit). */
export function useRefreshPartner() {
  const queryClient = useQueryClient()
  const { session } = useSession()
  return () => queryClient.invalidateQueries({ queryKey: ['partner', session?.user.id] })
}

/** The role passed in the route (?role=), driver by default. */
export function roleParam(value: string | string[] | undefined): PartnerRole {
  return (Array.isArray(value) ? value[0] : value) === 'homecook' ? 'homecook' : 'driver'
}
