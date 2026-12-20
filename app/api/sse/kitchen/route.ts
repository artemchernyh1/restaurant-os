import { auth }               from "@/lib/auth"
import { kitchenEmitter, type KitchenEvent } from "@/lib/kitchen-events"
import { can }                from "@/lib/permissions"

// ─── Server-Sent Events: Kitchen Stream ───────────────────────────────────────
// Each connected KDS client gets a long-lived HTTP response.
// Events are pushed from the kitchenEmitter (shared singleton).
//
// Protocol:
//   event: ORDER_CREATED | ORDER_UPDATED | ORDER_CANCELLED | LOW_STOCK | PING
//   data:  JSON-encoded KitchenEvent
//   id:    timestamp (for Last-Event-ID reconnect)
//   retry: 3000ms (client reconnect delay)

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(req: Request) {
  const session = await auth()

  // Auth check: only kitchen-eligible roles may subscribe
  if (!can(session?.user?.role, "kitchen:view")) {
    return new Response("Forbidden — kitchen:view permission required", { status: 403 })
  }

  let closed = false

  const stream = new ReadableStream({
    start(controller) {
      const encode = (event: KitchenEvent): string => {
        const id = Date.now()
        return [
          `event: ${event.type}`,
          `data: ${JSON.stringify(event)}`,
          `id: ${id}`,
          `retry: 3000`,
          ``,  // blank line terminates the event
          ``,
        ].join("\n")
      }

      // Initial PING to confirm connection
      controller.enqueue(
        new TextEncoder().encode(
          encode({ type: "PING", timestamp: new Date().toISOString() })
        )
      )

      // Forward all future kitchen events to this client
      const handler = (event: KitchenEvent) => {
        if (closed) return
        try {
          controller.enqueue(new TextEncoder().encode(encode(event)))
        } catch {
          // Client disconnected — clean up
          kitchenEmitter.off("event", handler)
        }
      }

      kitchenEmitter.on("event", handler)

      // Keep-alive ping every 25 seconds (prevents proxy timeouts)
      const keepAlive = setInterval(() => {
        if (closed) {
          clearInterval(keepAlive)
          return
        }
        try {
          controller.enqueue(
            new TextEncoder().encode(
              encode({ type: "PING", timestamp: new Date().toISOString() })
            )
          )
        } catch {
          clearInterval(keepAlive)
        }
      }, 25_000)

      // Cleanup on client disconnect
      req.signal.addEventListener("abort", () => {
        closed = true
        clearInterval(keepAlive)
        kitchenEmitter.off("event", handler)
        try { controller.close() } catch { /* already closed */ }
      })
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type":      "text/event-stream",
      "Cache-Control":     "no-cache, no-transform",
      "X-Accel-Buffering": "no",      // disable Nginx buffering
      Connection:          "keep-alive",
    },
  })
}
