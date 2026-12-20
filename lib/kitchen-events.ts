import { EventEmitter } from "events"

// ─── Kitchen Event Types ──────────────────────────────────────────────────────

export type KitchenEventType =
  | "ORDER_CREATED"
  | "ORDER_UPDATED"
  | "ORDER_CANCELLED"
  | "LOW_STOCK"
  | "PING"

export interface KitchenEvent {
  type: KitchenEventType
  timestamp: string
  orderId?: string
  orderNumber?: number
  status?: string
  tableNumber?: number
  channel?: string
  items?: { name: string; quantity: number; note?: string }[]
  ingredientId?: string
  ingredientName?: string
  currentStock?: number
  parLevel?: number
}

// ─── Singleton EventEmitter ───────────────────────────────────────────────────
// Shared between:
//   - /api/sse/kitchen (subscribes → streams to clients)
//   - orders router (emits on state transitions)
//   - inventory router (emits on low-stock alerts)
//
// Global singleton prevents recreation on Next.js hot reload in dev.

const globalForEmitter = globalThis as unknown as {
  kitchenEmitter: EventEmitter | undefined
}

export const kitchenEmitter: EventEmitter =
  globalForEmitter.kitchenEmitter ?? new EventEmitter()

kitchenEmitter.setMaxListeners(200) // support many concurrent KDS clients

if (process.env.NODE_ENV !== "production") {
  globalForEmitter.kitchenEmitter = kitchenEmitter
}

// Helper: emit a typed kitchen event
export function emitKitchenEvent(event: KitchenEvent): void {
  kitchenEmitter.emit("event", event)
}
