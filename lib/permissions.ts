import { UserRole } from "@/types/enums"

// ─── Permission Matrix ────────────────────────────────────────────────────────
// Single source of truth for RBAC. Enforced at:
//   1. middleware.ts  — route-level guard
//   2. tRPC context   — procedure-level guard (roleProcedure factory)
//   3. client-side    — UI visibility via usePermissions()

export const PERMISSIONS = {
  "orders:read":      [UserRole.OWNER, UserRole.MANAGER, UserRole.HEAD_WAITER, UserRole.WAITER, UserRole.CASHIER, UserRole.KITCHEN, UserRole.ANALYST],
  "orders:write":     [UserRole.OWNER, UserRole.MANAGER, UserRole.HEAD_WAITER, UserRole.WAITER, UserRole.CASHIER, UserRole.BARTENDER],
  "orders:close":     [UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER],
  "orders:cancel":    [UserRole.OWNER, UserRole.MANAGER],
  "kitchen:view":     [UserRole.OWNER, UserRole.MANAGER, UserRole.KITCHEN, UserRole.HEAD_WAITER],
  "kitchen:update":   [UserRole.OWNER, UserRole.MANAGER, UserRole.KITCHEN, UserRole.HEAD_WAITER],
  "inventory:read":   [UserRole.OWNER, UserRole.MANAGER, UserRole.ANALYST],
  "inventory:write":  [UserRole.OWNER, UserRole.MANAGER],
  "analytics:read":   [UserRole.OWNER, UserRole.MANAGER, UserRole.ANALYST],
  "staff:manage":     [UserRole.OWNER, UserRole.MANAGER],
  "tables:read":      [UserRole.OWNER, UserRole.MANAGER, UserRole.HEAD_WAITER, UserRole.WAITER, UserRole.CASHIER],
  "tables:write":     [UserRole.OWNER, UserRole.MANAGER, UserRole.HEAD_WAITER, UserRole.WAITER],
  "menu:read":        [UserRole.OWNER, UserRole.MANAGER, UserRole.HEAD_WAITER, UserRole.WAITER, UserRole.CASHIER, UserRole.BARTENDER, UserRole.KITCHEN],
  "menu:write":       [UserRole.OWNER, UserRole.MANAGER],
  "billing:manage":   [UserRole.OWNER],
} as const satisfies Record<string, readonly UserRole[]>

export type Permission = keyof typeof PERMISSIONS

export function can(role: UserRole | string | undefined | null, permission: Permission): boolean {
  if (!role) return false
  return (PERMISSIONS[permission] as readonly string[]).includes(role)
}

// Role hierarchy labels for UI
export const ROLE_LABELS: Record<UserRole, string> = {
  OWNER:       "Владелец",
  MANAGER:     "Управляющий",
  HEAD_WAITER: "Старший официант",
  WAITER:      "Официант",
  BARTENDER:   "Бармен",
  KITCHEN:     "Кухня",
  CASHIER:     "Кассир",
  ANALYST:     "Аналитик",
}

export const ROLE_BADGE_STYLES: Record<UserRole, string> = {
  OWNER:       "bg-primary/10 text-primary border-primary/20",
  MANAGER:     "bg-chart-1/10 text-chart-1 border-chart-1/20",
  HEAD_WAITER: "bg-chart-3/10 text-chart-3 border-chart-3/20",
  WAITER:      "bg-secondary text-secondary-foreground border-border",
  BARTENDER:   "bg-chart-4/10 text-chart-4 border-chart-4/20",
  KITCHEN:     "bg-chart-5/10 text-chart-5 border-chart-5/20",
  CASHIER:     "bg-muted text-muted-foreground border-border",
  ANALYST:     "bg-chart-2/10 text-chart-2 border-chart-2/20",
}
