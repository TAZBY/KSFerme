// Matrice des rôles KSavicoGest — miroir côté interface des règles RLS
// définies dans supabase/migrations/003_roles_matrix.sql.
// La base de données reste l'autorité finale : cette couche sert à
// masquer les menus et boutons qu'un rôle n'a pas le droit d'utiliser.

export type Role = 'owner' | 'farm_manager' | 'agent' | 'accountant' | 'viewer'

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Propriétaire',
  farm_manager: 'Responsable',
  agent: 'Agent',
  accountant: 'Comptable',
  viewer: 'Lecteur',
}

// Domaines fonctionnels
type Area =
  | 'farms' // fiche exploitation
  | 'structure' // bâtiments, cycles, référentiel aliments
  | 'operations' // saisies terrain (agent)
  | 'partners' // fournisseurs, clients (comptable)
  | 'finance' // ventes, trésorerie, investissements
  | 'users' // utilisateurs & rôles

export const MODULE_AREA: Record<string, Area> = {
  farms: 'farms',
  buildings: 'structure',
  cycles: 'structure',
  feed_types: 'structure',
  daily_records: 'operations',
  feed_movements: 'operations',
  health_events: 'operations',
  egg_records: 'operations',
  suppliers: 'partners',
  customers: 'partners',
  sales: 'finance',
  cash_accounts: 'finance',
  cash_transactions: 'finance',
  assets: 'finance',
  farm_memberships: 'users',
}

const ALL: Role[] = ['owner', 'farm_manager', 'agent', 'accountant', 'viewer']

const READ: Record<Area, Role[]> = {
  farms: ALL,
  structure: ALL,
  operations: ALL,
  partners: ALL,
  finance: ['owner', 'farm_manager', 'accountant', 'viewer'], // Agent : non
  users: ['owner'],
}

// Ajout + modification (Agent* et Comptable* limités à leur domaine)
const WRITE: Record<Area, Role[]> = {
  farms: ['owner', 'farm_manager'],
  structure: ['owner', 'farm_manager'],
  operations: ['owner', 'farm_manager', 'agent'],
  partners: ['owner', 'farm_manager', 'accountant'],
  finance: ['owner', 'accountant'], // Responsable : lecture seule
  users: ['owner'],
}

function area(moduleKey: string): Area | undefined {
  return MODULE_AREA[moduleKey]
}

export function canView(role: Role | null, moduleKey: string): boolean {
  if (moduleKey === 'farms') return true // nécessaire pour créer sa première ferme
  const a = area(moduleKey)
  return !!role && !!a && READ[a].includes(role)
}

export function canWrite(role: Role | null, moduleKey: string): boolean {
  const a = area(moduleKey)
  return !!role && !!a && WRITE[a].includes(role)
}

// Suppression : propriétaire uniquement
export function canDelete(role: Role | null): boolean {
  return role === 'owner'
}

// Exports : tous les rôles, l'agent est limité aux modules qu'il consulte
// (pas de finance, pas de rapport de rentabilité).
export function canExport(role: Role | null, moduleKey: string): boolean {
  return canView(role, moduleKey)
}

export function canSeeFinance(role: Role | null): boolean {
  return !!role && READ.finance.includes(role)
}

export function canSeeReports(role: Role | null): boolean {
  return canSeeFinance(role)
}

export function isReadOnly(role: Role | null): boolean {
  return role === 'viewer'
}
