"use client"

import { useEffect, useCallback } from "react"
import { trpc } from "@/lib/trpc/client"
import { useKitchenSSE } from "@/hooks/use-sse"
import { STATUS_LABELS } from "@/lib/order-machine"
import { OrderStatus } from "@/types/enums"
import {
  CheckCircle2Icon, ChefHatIcon, ClockIcon, TimerIcon,
  Wifi, WifiOff, AlertTriangleIcon, UtensilsCrossedIcon, FlameIcon
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

// ─── Priority & Time ─────────────────────────────────────────────────────────

function ElapsedTime({ createdAt, status }: { createdAt: Date, status: OrderStatus }) {
  const seconds = Math.floor((Date.now() - new Date(createdAt).getTime()) / 1000)
  const minutes = Math.floor(seconds / 60)
  
  // Stop updating urgency if served
  const isDone = status === "SERVED" || status === "CLOSED" || status === "CANCELLED"
  const isCritical = !isDone && minutes >= 18
  const isHigh = !isDone && minutes >= 10 && !isCritical

  return (
    <span
      className={cn(
        "flex items-center gap-1 font-mono text-xs rounded px-1.5 py-0.5 border transition-colors",
        isCritical ? "border-destructive/40 bg-destructive/10 text-destructive font-bold" :
        isHigh ? "border-orange-500/40 bg-orange-500/10 text-orange-600 font-bold" :
        "border-transparent text-muted-foreground"
      )}
    >
      {isCritical ? <FlameIcon className="size-3" /> : isHigh ? <AlertTriangleIcon className="size-3" /> : <ClockIcon className="size-3" />}
      {minutes}м {seconds % 60}с
    </span>
  )
}

// ─── Columns Config ──────────────────────────────────────────────────────────

type ColumnConfig = {
  id: string
  title: string
  statuses: OrderStatus[]
  icon: any
  colorClass: string
}

const KITCHEN_COLUMNS: ColumnConfig[] = [
  { id: "new", title: "Новые", statuses: ["NEW", "ACCEPTED"], icon: UtensilsCrossedIcon, colorClass: "border-chart-2/40 bg-chart-2/10 text-foreground" },
  { id: "prep", title: "Готовятся", statuses: ["PREPARING"], icon: ChefHatIcon, colorClass: "border-primary/40 bg-primary/10 text-foreground" },
  { id: "ready", title: "Готово", statuses: ["READY"], icon: CheckCircle2Icon, colorClass: "border-chart-3/40 bg-chart-3/10 text-foreground" },
  { id: "served", title: "Выдано", statuses: ["SERVED"], icon: CheckCircle2Icon, colorClass: "border-border bg-background text-muted-foreground" },
]

function getNextStatus(status: OrderStatus): OrderStatus | null {
  if (status === "NEW") return "ACCEPTED"
  if (status === "ACCEPTED") return "PREPARING"
  if (status === "PREPARING") return "READY"
  if (status === "READY") return "SERVED"
  return null
}

function getActionLabel(status: OrderStatus): string | null {
  if (status === "NEW") return "Принять"
  if (status === "ACCEPTED") return "Начать готовить"
  if (status === "PREPARING") return "Отметить готовым"
  if (status === "READY") return "Выдать"
  return null
}

// ─── Column Component ────────────────────────────────────────────────────────

function KitchenColumn({
  config,
  orders,
  onTransition,
  isTransitioning,
}: {
  config: ColumnConfig
  orders: any[] | undefined | null
  onTransition: (orderId: string, to: OrderStatus) => void
  isTransitioning: boolean
}) {
  const filtered = orders?.filter((o: any) => config.statuses.includes(o.status)) ?? []

  // If this is the "Выдано" column, we only show the last 15 to prevent infinite scrolling
  const displayOrders = config.id === "served" ? filtered.slice(-15) : filtered

  const ColumnIcon = config.icon

  return (
    <div className="flex flex-col gap-3">
      {/* Column Header */}
      <div className={cn("flex items-center gap-2 rounded-lg border px-4 py-2.5", config.colorClass)}>
        <ColumnIcon className="size-4" />
        <span className="font-semibold">{config.title}</span>
        <Badge variant="outline" className="ml-auto bg-background/50">
          {filtered.length}
        </Badge>
      </div>

      {/* Tickets */}
      <div className="flex flex-col gap-2">
        {displayOrders.length === 0 ? (
          <div className="flex min-h-32 flex-col items-center justify-center rounded-lg border border-dashed text-center text-muted-foreground bg-muted/10">
            <ColumnIcon className="size-6 opacity-40" />
            <p className="mt-2 text-xs">Нет заказов</p>
          </div>
        ) : (
          displayOrders.map((order: any) => {
            const nextStatus = getNextStatus(order.status)
            const actionLabel = getActionLabel(order.status)
            const isServed = order.status === "SERVED"

            return (
              <Card key={order.id} className={cn("gap-0 py-0 shadow-sm transition-all", isServed && "opacity-60 grayscale-[0.5]")}>
                {/* Ticket Header */}
                <CardHeader className="border-b px-4 py-3 bg-muted/5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CardTitle className="font-mono text-xl font-bold">#{order.number}</CardTitle>
                      {order.table && (
                        <Badge variant="outline" className="text-xs bg-background">
                          Стол {order.table.number}
                        </Badge>
                      )}
                      {order.channel !== "DINE_IN" && (
                        <Badge variant="secondary" className="text-xs">{order.channel}</Badge>
                      )}
                    </div>
                    <ElapsedTime createdAt={order.createdAt} status={order.status} />
                  </div>
                  {order.waiter && (
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                      Официант: <span className="font-medium text-foreground">{order.waiter.name}</span>
                    </p>
                  )}
                  {order.note && (
                    <p className="rounded bg-primary/10 px-2 py-1 text-xs font-medium text-primary mt-2">
                      ⚠ {order.note}
                    </p>
                  )}
                </CardHeader>

                {/* Items */}
                <CardContent className="flex flex-col gap-1.5 p-3">
                  {order.items?.map((item: any) => (
                    <div key={item.id} className="flex items-start justify-between gap-2 border-b border-border/50 last:border-0 pb-1.5 last:pb-0">
                      <div className="flex items-baseline gap-2">
                        <span className="w-5 font-mono text-sm font-bold text-primary">
                          ×{item.quantity}
                        </span>
                        <div>
                          <p className={cn("text-sm font-medium leading-tight", isServed && "line-through text-muted-foreground")}>{item.menuItem.name}</p>
                          {item.note && (
                            <p className="text-[10px] text-destructive font-medium mt-0.5">Внимание: {item.note}</p>
                          )}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                        {item.menuItem.category.name}
                      </span>
                    </div>
                  ))}
                </CardContent>

                {/* Action Button */}
                {nextStatus && actionLabel && (
                  <div className="border-t p-3 bg-muted/5">
                    <Button
                      className="w-full font-medium"
                      size="sm"
                      variant={order.status === "NEW" ? "outline" : "default"}
                      disabled={isTransitioning}
                      onClick={() => onTransition(order.id, nextStatus)}
                    >
                      {actionLabel}
                    </Button>
                  </div>
                )}
              </Card>
            )
          })
        )}
      </div>
    </div>
  )
}

// ─── KDS Main Page ────────────────────────────────────────────────────────────

export default function KitchenPage() {
  const utils = trpc.useUtils()

  // Fetch active tickets from DB (initial state)
  const { data: tickets, isLoading } = trpc.kitchen.activeTickets.useQuery(undefined, {
    refetchInterval: 30_000, // fallback polling every 30s
  })

  // Transition mutation — enforces FSM server-side
  const transition = trpc.orders.transition.useMutation({
    onSuccess: (updated) => {
      toast.success(`Заказ #${updated.number} → ${STATUS_LABELS[updated.status as OrderStatus]}`)
      // Optimistically invalidate kitchen tickets
      utils.kitchen.activeTickets.invalidate()
    },
    onError: (err) => {
      toast.error(err.message)
    },
  })

  const handleTransition = useCallback((orderId: string, to: OrderStatus) => {
    transition.mutate({ orderId, to })
  }, [transition])

  // SSE: invalidate query when kitchen events arrive
  const { status: sseStatus } = useKitchenSSE({
    onEvent: (event) => {
      if (
        event.type === "ORDER_CREATED" ||
        event.type === "ORDER_UPDATED" ||
        event.type === "ORDER_CANCELLED"
      ) {
        utils.kitchen.activeTickets.invalidate()
      }
      if (event.type === "LOW_STOCK") {
        toast.warning(`Мало на складе: ${event.ingredientName}`, {
          description: `Остаток: ${event.currentStock?.toFixed(1)} | Норма: ${event.parLevel}`,
          duration: 8_000,
        })
      }
    },
  })

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <ChefHatIcon className="size-10 animate-pulse" />
          <p>Загрузка кухонного экрана...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">Кухонный экран</h1>
            <Badge variant="secondary">
              <TimerIcon className="size-3" />
              KDS
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {tickets?.length ?? 0} активных заказов · Обновляется в реальном времени
          </p>
        </div>

        {/* SSE connection status */}
        <div
          className={cn(
            "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium",
            sseStatus === "connected"
              ? "border-chart-3/40 bg-chart-3/10 text-chart-3"
              : sseStatus === "connecting"
              ? "border-border bg-muted text-muted-foreground"
              : "border-destructive/40 bg-destructive/10 text-destructive"
          )}
        >
          {sseStatus === "connected" ? (
            <><Wifi className="size-3" /> Подключено</>
          ) : sseStatus === "connecting" ? (
            <><Wifi className="size-3 animate-pulse" /> Подключение...</>
          ) : (
            <><WifiOff className="size-3" /> Отключено</>
          )}
        </div>
      </div>

      {/* Kanban columns */}
      <div className="grid gap-4 md:grid-cols-4 items-start">
        {KITCHEN_COLUMNS.map((config) => (
          <KitchenColumn
            key={config.id}
            config={config}
            orders={tickets}
            onTransition={handleTransition}
            isTransitioning={transition.isPending}
          />
        ))}
      </div>
    </div>
  )
}
