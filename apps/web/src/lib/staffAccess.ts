// Which admin sections each staff team can open. Mirrors has_area() in
// migration 20261224_staff_teams.sql: the database is what actually enforces
// it, this only decides what the dashboard shows.

export type StaffTeam = 'marketing' | 'quality' | 'finance' | 'sales'
export const STAFF_TEAMS: StaffTeam[] = ['marketing', 'quality', 'finance', 'sales']

const ALL: StaffTeam[] = ['marketing', 'quality', 'finance', 'sales']

/** null = super admin only. */
const SECTION_TEAMS: Record<string, StaffTeam[] | null> = {
  overview:      ALL,
  users:         null,
  restaurants:   ['quality', 'sales'],
  vitrine:       ['marketing', 'sales'],
  orders:        ['quality', 'finance'],
  reviews:       ['marketing', 'quality'],
  messages:      ['marketing', 'quality', 'sales'],
  subscriptions: ['finance', 'sales'],
  wallets:       ['finance'],
  team:          null,
  drivers:       ['quality'],
  trust:         ['quality', 'finance'],
  delivery:      null,
  promos:        ['marketing'],
  incidents:     ['quality'],
  timing:        ['quality'],
  finance:       ['finance'],
  pipeline:      ['sales'],
  growth:        ['marketing'],
  audit:         null,
  audience:      ['marketing'],
}

export interface AdminAccess { isSuperAdmin: boolean; team: StaffTeam | null }

export function canOpenSection(section: string, a: AdminAccess): boolean {
  if (a.isSuperAdmin) return true
  const teams = SECTION_TEAMS[section]
  return !!a.team && !!teams && teams.includes(a.team)
}

/** Order status changes: super admin only (quality and finance read orders). */
export const canEditOrders = (a: AdminAccess) => a.isSuperAdmin
/** Adding drivers and changing their availability: super admin only. */
export const canManageDriverFleet = (a: AdminAccess) => a.isSuperAdmin
/** The team that gives one of the two restaurant approvals, if any. */
export const restaurantReviewTeam = (a: AdminAccess): 'quality' | 'sales' | null =>
  !a.isSuperAdmin && (a.team === 'quality' || a.team === 'sales') ? a.team : null
/** Deposits: quality handles identity and deductions, finance payments, refunds and accounts. */
export const canTrustIdentity = (a: AdminAccess) => a.isSuperAdmin || a.team === 'quality'
export const canTrustMoney = (a: AdminAccess) => a.isSuperAdmin || a.team === 'finance'
