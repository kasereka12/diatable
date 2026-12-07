import type { DiaTableClient } from './client'

/**
 * Partner trust (migration 20261220): drivers and home cooks send their
 * identity documents, pay a deposit ("caution") on one of the admin's
 * accounts and accept the rules. The admin validates and applies
 * retentions. Same calls for the web and the app.
 */
export type PartnerRole = 'driver' | 'homecook'

export interface PartnerStatus {
  identity_status: 'missing' | 'pending' | 'approved' | 'rejected'
  deposit_required: number
  deposit_balance: number
  deposit_min: number
  deposit_pending: boolean
  terms_version: number
  terms_accepted: boolean
  /** The admin turned the checks on: not ready = no runs / table closed. */
  enforced: boolean
  ready: boolean
}

export interface IdentityDocuments {
  profile_id: string
  id_number: string | null
  front_path: string | null
  back_path: string | null
  selfie_path: string | null
  status: 'pending' | 'approved' | 'rejected'
  reject_reason: string | null
  submitted_at: string
}

export interface DepositAccount {
  id: string
  label: string
  holder: string
  number: string
  note: string | null
  is_active: boolean
  sort_order: number
}

export interface PartnerDeposit {
  id: string
  profile_id: string
  role: PartnerRole
  amount: number
  reference: string
  proof_path: string
  status: 'pending' | 'approved' | 'rejected'
  reject_reason: string | null
  created_at: string
}

export interface DepositMovement {
  id: string
  profile_id: string
  role: PartnerRole
  kind: 'deposit' | 'retention' | 'refund' | 'adjustment'
  amount: number
  reason: string | null
  reason_code: string | null
  created_at: string
}

export interface DepositRefund {
  id: string
  profile_id: string
  role: PartnerRole
  status: 'requested' | 'paid' | 'cancelled'
  amount: number | null
  created_at: string
}

/** Same private bucket as the driver file; one folder per user. */
export const TRUST_BUCKET = 'driver-documents'
export const trustPath = (userId: string, name: string) => `trust/${userId}/${name}_${Date.now()}.jpg`

type Untyped = {
  from: (t: string) => any // eslint-disable-line @typescript-eslint/no-explicit-any
  rpc: (fn: string, args?: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }>
}
const db = (client: DiaTableClient) => client as unknown as Untyped

/** Null when the migration is not applied yet (nothing to ask the partner then). */
export async function fetchPartnerStatus(client: DiaTableClient, role: PartnerRole, profileId?: string): Promise<PartnerStatus | null> {
  const { data, error } = await db(client).rpc('partner_status', { p_role: role, ...(profileId ? { p_profile: profileId } : {}) })
  if (error) {
    if (/partner_status|function|schema cache/i.test(error.message)) return null
    throw error
  }
  const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | undefined
  if (!row) return null
  return {
    identity_status: (row.identity_status as PartnerStatus['identity_status']) ?? 'missing',
    deposit_required: Number(row.deposit_required) || 0,
    deposit_balance: Number(row.deposit_balance) || 0,
    deposit_min: Number(row.deposit_min) || 0,
    deposit_pending: !!row.deposit_pending,
    terms_version: Number(row.terms_version) || 1,
    terms_accepted: !!row.terms_accepted,
    enforced: !!row.enforced,
    ready: !!row.ready,
  }
}

export async function fetchIdentity(client: DiaTableClient, profileId: string): Promise<IdentityDocuments | null> {
  const { data, error } = await db(client).from('identity_documents').select('*').eq('profile_id', profileId).maybeSingle()
  if (error) throw error
  return (data as IdentityDocuments | null) ?? null
}

export async function submitIdentity(client: DiaTableClient, input: { idNumber: string; front: string; back: string; selfie: string }): Promise<void> {
  const { error } = await db(client).rpc('submit_identity', {
    p_id_number: input.idNumber, p_front: input.front, p_back: input.back, p_selfie: input.selfie,
  })
  if (error) throw error
}

export async function fetchDepositAccounts(client: DiaTableClient): Promise<DepositAccount[]> {
  const { data, error } = await db(client).from('deposit_accounts').select('*').eq('is_active', true).order('sort_order').order('label')
  if (error) throw error
  return (data ?? []) as DepositAccount[]
}

export async function submitDeposit(
  client: DiaTableClient,
  input: { profileId: string; role: PartnerRole; amount: number; reference: string; proofPath: string; accountId?: string | null },
): Promise<void> {
  const { error } = await db(client).from('partner_deposits').insert({
    profile_id: input.profileId, role: input.role, amount: input.amount,
    reference: input.reference.trim(), proof_path: input.proofPath, account_id: input.accountId ?? null,
  })
  if (error) throw error
}

export async function fetchMyDeposits(client: DiaTableClient, profileId: string, role: PartnerRole): Promise<PartnerDeposit[]> {
  const { data, error } = await db(client).from('partner_deposits').select('*')
    .eq('profile_id', profileId).eq('role', role).order('created_at', { ascending: false }).limit(50)
  if (error) throw error
  return (data ?? []) as PartnerDeposit[]
}

export async function fetchDepositMovements(client: DiaTableClient, profileId: string, role: PartnerRole): Promise<DepositMovement[]> {
  const { data, error } = await db(client).from('deposit_movements').select('*')
    .eq('profile_id', profileId).eq('role', role).order('created_at', { ascending: false }).limit(100)
  if (error) throw error
  return (data ?? []) as DepositMovement[]
}

export async function acceptPartnerTerms(client: DiaTableClient, profileId: string, role: PartnerRole, version: number): Promise<void> {
  const { error } = await db(client).from('terms_acceptances').upsert(
    { profile_id: profileId, role, version },
    { onConflict: 'profile_id,role,version', ignoreDuplicates: true },
  )
  if (error) throw error
}

export async function fetchMyRefunds(client: DiaTableClient, profileId: string, role: PartnerRole): Promise<DepositRefund[]> {
  const { data, error } = await db(client).from('deposit_refunds').select('*')
    .eq('profile_id', profileId).eq('role', role).order('created_at', { ascending: false }).limit(10)
  if (error) throw error
  return (data ?? []) as DepositRefund[]
}

export async function requestDepositRefund(client: DiaTableClient, profileId: string, role: PartnerRole): Promise<void> {
  const { error } = await db(client).from('deposit_refunds').insert({ profile_id: profileId, role })
  if (error) throw error
}

/** What is still missing, in the checklist order. */
export function partnerTodo(s: PartnerStatus): ('identity' | 'deposit' | 'terms')[] {
  const todo: ('identity' | 'deposit' | 'terms')[] = []
  if (s.identity_status !== 'approved') todo.push('identity')
  if (s.deposit_balance < s.deposit_min) todo.push('deposit')
  if (!s.terms_accepted) todo.push('terms')
  return todo
}
