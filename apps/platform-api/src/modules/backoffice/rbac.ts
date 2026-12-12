/** Back-office roles. Every action is checked here and written to the audit log. */
export type Role = 'admin' | 'finance' | 'payments' | 'risk' | 'compliance' | 'support' | 'marketing' | 'affiliate_manager' | 'viewer';

export type Permission =
  | 'players.read' | 'players.write' | 'players.pii'
  | 'payments.read' | 'withdrawals.approve'
  | 'bonuses.manage' | 'games.manage'
  | 'risk.read' | 'risk.manage'
  | 'kyc.review' | 'reports.read' | 'reports.regulator'
  | 'affiliates.manage' | 'staff.manage' | 'config.jurisdictions';

const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  admin: ['players.read', 'players.write', 'players.pii', 'payments.read', 'withdrawals.approve', 'bonuses.manage', 'games.manage', 'risk.read', 'risk.manage', 'kyc.review', 'reports.read', 'reports.regulator', 'affiliates.manage', 'staff.manage', 'config.jurisdictions'],
  finance: ['payments.read', 'withdrawals.approve', 'reports.read'],
  payments: ['players.read', 'payments.read', 'withdrawals.approve'],
  risk: ['players.read', 'players.pii', 'payments.read', 'risk.read', 'risk.manage'],
  compliance: ['players.read', 'players.pii', 'kyc.review', 'risk.read', 'reports.regulator', 'config.jurisdictions'],
  support: ['players.read', 'payments.read'],
  marketing: ['bonuses.manage', 'reports.read'],
  affiliate_manager: ['affiliates.manage', 'reports.read'],
  viewer: ['reports.read'],
};

export function can(roles: Role[], p: Permission): boolean {
  return roles.some((r) => ROLE_PERMISSIONS[r].includes(p));
}

export interface AuditRecord {
  at: string;
  staffId: string;
  action: string;
  target: string;
  before?: unknown;
  after?: unknown;
  ip?: string;
}
