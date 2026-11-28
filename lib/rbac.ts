export const ROLES = {
  ADMIN: "ADM",
  OPERATOR: "OPT",
  STAFF: "STAFF",
} as const;

export function hasRole(role: unknown, allowed: string[]): boolean {
  return typeof role === "string" && allowed.includes(role);
}

export function canAccessDashboard(role: unknown): boolean {
  return hasRole(role, [ROLES.ADMIN, ROLES.OPERATOR]);
}

export function isAdmin(role: unknown): boolean {
  return role === ROLES.ADMIN;
}

export function canManageMaster(role: unknown): boolean {
  return hasRole(role, [ROLES.ADMIN, ROLES.OPERATOR]);
}
