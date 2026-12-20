"use client"

import { useEffect, useRef, useState, useCallback } from "react"
import type { KitchenEvent, KitchenEventType } from "@/lib/kitchen-events"

export type SSEStatus = "connecting" | "connected" | "disconnected" | "error"

interface UseKitchenSSEOptions {
  onEvent?:   (event: KitchenEvent) => void
  onConnect?: () => void
  onError?:   () => void
  enabled?:   boolean
}

// ─── SSE Hook ─────────────────────────────────────────────────────────────────
// Manages the EventSource lifecycle: connect, reconnect on error,
// cleanup on unmount. Returns connection status + latest events.

export function useKitchenSSE(options: UseKitchenSSEOptions = {}) {
  const { onEvent, onConnect, onError, enabled = true } = options
  const [status, setStatus]     = useState<SSEStatus>("connecting")
  const [events, setEvents]     = useState<KitchenEvent[]>([])
  const esRef                   = useRef<EventSource | null>(null)
  const reconnectTimer          = useRef<any>(null)

  const connect = useCallback(() => {
    if (!enabled || typeof window === "undefined") return

    esRef.current?.close()
    const es = new EventSource("/api/sse/kitchen")
    esRef.current = es

    es.addEventListener("open", () => {
      setStatus("connected")
      onConnect?.()
    })

    // Handle each event type
    const eventTypes: KitchenEventType[] = [
      "ORDER_CREATED",
      "ORDER_UPDATED",
      "ORDER_CANCELLED",
      "LOW_STOCK",
      "PING",
    ]

    for (const type of eventTypes) {
      es.addEventListener(type, (e: MessageEvent) => {
        try {
          const data: KitchenEvent = JSON.parse(e.data)
          if (type !== "PING") {
            setEvents((prev) => [data, ...prev].slice(0, 100)) // keep last 100 events
          }
          onEvent?.(data)
        } catch {
          console.error("Failed to parse SSE event:", e.data)
        }
      })
    }

    es.onerror = () => {
      setStatus("disconnected")
      onError?.()
      es.close()
      // Exponential backoff: reconnect after 3s
      reconnectTimer.current = setTimeout(connect, 3_000)
    }
  }, [enabled, onConnect, onError, onEvent])

  useEffect(() => {
    connect()
    return () => {
      esRef.current?.close()
      clearTimeout(reconnectTimer.current)
    }
  }, [connect])

  const clearEvents = useCallback(() => setEvents([]), [])

  return { status, events, clearEvents }
}

// ─── Typed event filter helpers ───────────────────────────────────────────────

export function filterOrderEvents(events: KitchenEvent[]) {
  return events.filter(
    (e): e is KitchenEvent & { orderId: string } =>
      (e.type === "ORDER_CREATED" ||
       e.type === "ORDER_UPDATED" ||
       e.type === "ORDER_CANCELLED") &&
      !!e.orderId
  )
}

export function filterStockAlerts(events: KitchenEvent[]) {
  return events.filter(
    (e): e is KitchenEvent & { ingredientId: string } =>
      e.type === "LOW_STOCK" && !!e.ingredientId
  )
}
