import { OrderStatus } from "@/types/enums"

// ─── Finite State Machine ─────────────────────────────────────────────────────
// Defines the ONLY valid transitions between order statuses.
// Both server (enforcement) and client (UI button visibility) consume this.
// Invalid transitions throw at the API layer before any DB write occurs.

export const ORDER_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  NEW:       ["ACCEPTED", "CANCELLED"],
  ACCEPTED:  ["PREPARING", "CANCELLED"],
  PREPARING: ["READY"],
  READY:     ["SERVED"],
  SERVED:    ["CLOSED"],
  CLOSED:    [],
  CANCELLED: [],
} as const

export const TERMINAL_STATES: readonly OrderStatus[] = ["CLOSED", "CANCELLED"]

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return (ORDER_TRANSITIONS[from] as readonly string[]).includes(to)
}

export function getAvailableTransitions(from: OrderStatus): readonly OrderStatus[] {
  return ORDER_TRANSITIONS[from]
}

export function isTerminal(status: OrderStatus): boolean {
  return TERMINAL_STATES.includes(status)
}

// ─── UI Metadata ─────────────────────────────────────────────────────────────

export const STATUS_LABELS: Record<OrderStatus, string> = {
  NEW:       "Новый",
  ACCEPTED:  "Принят",
  PREPARING: "Готовится",
  READY:     "Готов",
  SERVED:    "Подан",
  CLOSED:    "Закрыт",
  CANCELLED: "Отменён",
}

export const STATUS_COLORS: Record<OrderStatus, string> = {
  NEW:       "border-chart-2/40 bg-chart-2/10 text-foreground",
  ACCEPTED:  "border-border bg-muted text-foreground",
  PREPARING: "border-primary/40 bg-primary/10 text-foreground",
  READY:     "border-chart-3/40 bg-chart-3/10 text-foreground",
  SERVED:    "border-border bg-background text-muted-foreground",
  CLOSED:    "border-border bg-background text-muted-foreground",
  CANCELLED: "border-destructive/40 bg-destructive/10 text-destructive",
}

// Which statuses should show on the Kitchen Display System
export const KITCHEN_VISIBLE_STATUSES: readonly OrderStatus[] = [
  "NEW",
  "ACCEPTED",
  "PREPARING",
  "READY",
  "SERVED",
]

// Action labels for transition buttons
export const TRANSITION_ACTION_LABELS: Partial<Record<OrderStatus, string>> = {
  ACCEPTED:  "Принять",
  PREPARING: "На кухню",
  READY:     "Готово",
  SERVED:    "Подан",
  CLOSED:    "Закрыть",
  CANCELLED: "Отменить",
}
