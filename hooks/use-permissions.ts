"use client"

import { useSession } from "next-auth/react"
import { can, type Permission } from "@/lib/permissions"
import { UserRole } from "@/types/enums"
import { useMemo } from "react"

// ─── Client-side RBAC Hook ────────────────────────────────────────────────────
// Uses the same permission matrix as the server.
// Drives UI visibility: show/hide buttons, nav items, page sections.
// NOTE: this is for UX only — server always re-enforces via tRPC.

export function usePermissions() {
  const { data: session } = useSession()
  const role = session?.user?.role as UserRole | undefined

  return useMemo(() => ({
    role,
    can: (permission: Permission) => can(role, permission),
    isOwner:     role === UserRole.OWNER,
    isManager:   role === UserRole.MANAGER || role === UserRole.OWNER,
    isKitchen:   role === UserRole.KITCHEN,
    isCashier:   role === UserRole.CASHIER,
    canSeeAnalytics: can(role, "analytics:read"),
    canSeeInventory: can(role, "inventory:read"),
    canManageOrders: can(role, "orders:write"),
    canCloseOrders:  can(role, "orders:close"),
    canSeeKitchen:   can(role, "kitchen:view"),
  }), [role])
}

// Convenience: check a single permission imperatively
export function useCanDo(permission: Permission): boolean {
  const { data: session } = useSession()
  const role = session?.user?.role as UserRole | undefined
  return useMemo(() => can(role, permission), [role, permission])
}
