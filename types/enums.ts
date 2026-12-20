// ─── Application-level enums ───────────────────────────────────────────────────
// These mirror Prisma schema String fields with documented valid values.
// Enforced by Zod schemas at API boundaries; stored as plain strings in SQLite.
// When migrating to PostgreSQL: replace String fields with native Prisma enums.

export const OrderStatus = {
  NEW:       "NEW",
  ACCEPTED:  "ACCEPTED",
  PREPARING: "PREPARING",
  READY:     "READY",
  SERVED:    "SERVED",
  CLOSED:    "CLOSED",
  CANCELLED: "CANCELLED",
} as const

export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus]

export const UserRole = {
  OWNER:       "OWNER",
  MANAGER:     "MANAGER",
  HEAD_WAITER: "HEAD_WAITER",
  WAITER:      "WAITER",
  BARTENDER:   "BARTENDER",
  KITCHEN:     "KITCHEN",
  CASHIER:     "CASHIER",
  ANALYST:     "ANALYST",
} as const

export type UserRole = (typeof UserRole)[keyof typeof UserRole]

export const InventoryTxType = {
  SALE:       "SALE",
  WASTE:      "WASTE",
  ADJUSTMENT: "ADJUSTMENT",
  DELIVERY:   "DELIVERY",
  TRANSFER:   "TRANSFER",
} as const

export type InventoryTxType = (typeof InventoryTxType)[keyof typeof InventoryTxType]

export const TableStatus = {
  AVAILABLE: "AVAILABLE",
  OCCUPIED:  "OCCUPIED",
  RESERVED:  "RESERVED",
  CLEANING:  "CLEANING",
} as const

export type TableStatus = (typeof TableStatus)[keyof typeof TableStatus]

// Zod schemas for runtime validation at API boundaries
export const orderStatusSchema    = () => import("zod").then(z => z.z.enum(Object.values(OrderStatus) as [string, ...string[]]))
export const userRoleSchema       = () => import("zod").then(z => z.z.enum(Object.values(UserRole)    as [string, ...string[]]))
export const inventoryTxTypeSchema = () => import("zod").then(z => z.z.enum(Object.values(InventoryTxType) as [string, ...string[]]))
