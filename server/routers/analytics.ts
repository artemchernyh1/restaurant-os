import { z } from "zod"
import { router, roleProcedure } from "@/lib/trpc/server"
import { db } from "@/lib/db"

// ─── Analytics Router ─────────────────────────────────────────────────────────
// All aggregations run in the database via Prisma.
// SQLite uses strftime() for time bucketing (swappable to date_trunc in PG).

export const analyticsRouter = router({
  // Revenue over time — grouped by day
  // Returns: period, orderCount, revenue (net of discounts)
  revenueByDay: roleProcedure("analytics:read")
    .input(
      z.object({
        days: z.number().min(1).max(365).default(30),
      })
    )
    .query(async ({ ctx }) => {
      const restaurantId = ctx.session!.user.restaurantId!

      // Fetch closed orders with their items
      const orders = await db.order.findMany({
        where: {
          restaurantId,
          status: "CLOSED",
          closedAt: {
            gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          },
        },
        include: { items: { select: { price: true, quantity: true } } },
        orderBy: { closedAt: "asc" },
      })

      // Group by day in application (SQLite raw queries with strftime can be inconsistent)
      const grouped = new Map<string, { orders: number; revenue: number }>()

      for (const order of orders) {
        const day = order.closedAt!.toISOString().split("T")[0]
        const subtotal = order.items.reduce((s, i) => s + i.price * i.quantity, 0)
        const net = subtotal * (1 - order.discount / 100)
        const existing = grouped.get(day) ?? { orders: 0, revenue: 0 }
        grouped.set(day, { orders: existing.orders + 1, revenue: existing.revenue + net })
      }

      return Array.from(grouped.entries())
        .map(([period, data]) => ({ period, ...data }))
        .sort((a, b) => a.period.localeCompare(b.period))
    }),

  // Revenue grouped by hour of day (for peak hours chart)
  revenueByHour: roleProcedure("analytics:read")
    .input(z.object({ days: z.number().min(1).max(90).default(7) }))
    .query(async ({ ctx, input }) => {
      const restaurantId = ctx.session!.user.restaurantId!

      const orders = await db.order.findMany({
        where: {
          restaurantId,
          status: "CLOSED",
          closedAt: { gte: new Date(Date.now() - input.days * 24 * 60 * 60 * 1000) },
        },
        select: {
          closedAt: true,
          discount: true,
          items: { select: { price: true, quantity: true } },
        },
      })

      const hourMap = new Map<number, { orders: number; revenue: number; covers: number }>()
      for (let h = 0; h < 24; h++) hourMap.set(h, { orders: 0, revenue: 0, covers: 0 })

      for (const order of orders) {
        const hour = new Date(order.closedAt!).getHours()
        const subtotal = order.items.reduce((s, i) => s + i.price * i.quantity, 0)
        const net = subtotal * (1 - order.discount / 100)
        const existing = hourMap.get(hour)!
        hourMap.set(hour, {
          orders:  existing.orders + 1,
          revenue: existing.revenue + net,
          covers:  existing.covers, // would need guest count from order
        })
      }

      return Array.from(hourMap.entries()).map(([hour, data]) => ({ hour, ...data }))
    }),

  // Top-performing menu items by revenue and quantity sold
  topDishes: roleProcedure("analytics:read")
    .input(z.object({ limit: z.number().min(1).max(50).default(10) }))
    .query(async ({ ctx, input }) => {
      const restaurantId = ctx.session!.user.restaurantId!

      // Aggregate across all closed orders for this restaurant
      const result = await db.orderItem.groupBy({
        by: ["menuItemId"],
        where: {
          order: {
            restaurantId,
            status: "CLOSED",
          },
        },
        _sum: { quantity: true },
        _count: { id: true },
        orderBy: { _sum: { quantity: "desc" } },
        take: input.limit,
      })

      // Enrich with menu item details
      const menuItemIds = result.map((r) => r.menuItemId)
      const menuItems = await db.menuItem.findMany({
        where: { id: { in: menuItemIds } },
        include: { category: { select: { name: true } } },
      })
      const menuMap = new Map(menuItems.map((m) => [m.id, m]))

      return result.map((r) => {
        const item = menuMap.get(r.menuItemId)!
        return {
          menuItemId:   r.menuItemId,
          name:         item.name,
          category:     item.category.name,
          price:        item.price,
          sold:         r._sum.quantity ?? 0,
          orderCount:   r._count.id,
          revenue:      (r._sum.quantity ?? 0) * item.price,
        }
      })
    }),

  // Staff performance: revenue generated and orders served per waiter
  staffKpis: roleProcedure("analytics:read")
    .input(z.object({ days: z.number().min(1).max(365).default(30) }))
    .query(async ({ ctx, input }) => {
      const restaurantId = ctx.session!.user.restaurantId!

      const orders = await db.order.findMany({
        where: {
          restaurantId,
          status: "CLOSED",
          closedAt: { gte: new Date(Date.now() - input.days * 24 * 60 * 60 * 1000) },
          waiterId: { not: null },
        },
        include: {
          items: { select: { price: true, quantity: true } },
          waiter: { select: { id: true, name: true } },
        },
      })

      const staffMap = new Map<string, {
        id: string; name: string
        orders: number; revenue: number; avgCheck: number
      }>()

      for (const order of orders) {
        if (!order.waiter) continue
        const subtotal = order.items.reduce((s, i) => s + i.price * i.quantity, 0)
        const net = subtotal * (1 - order.discount / 100)
        const existing = staffMap.get(order.waiter.id)
        staffMap.set(order.waiter.id, {
          id:       order.waiter.id,
          name:     order.waiter.name ?? "Unknown",
          orders:   (existing?.orders ?? 0) + 1,
          revenue:  (existing?.revenue ?? 0) + net,
          avgCheck: 0, // computed below
        })
      }

      return Array.from(staffMap.values())
        .map((s) => ({ ...s, avgCheck: s.revenue / s.orders }))
        .sort((a, b) => b.revenue - a.revenue)
    }),

  // Dashboard KPIs: today's snapshot
  todayKpis: roleProcedure("analytics:read").query(async ({ ctx }) => {
    const restaurantId = ctx.session!.user.restaurantId!
    const todayStart = new Date()
    todayStart.setHours(0, 0, 0, 0)

    const [closedOrders, activeOrders, tables] = await Promise.all([
      db.order.findMany({
        where: { restaurantId, status: "CLOSED", closedAt: { gte: todayStart } },
        include: { items: { select: { price: true, quantity: true } } },
      }),
      db.order.count({
        where: { restaurantId, status: { notIn: ["CLOSED", "CANCELLED"] } },
      }),
      db.table.findMany({
        where: { restaurantId },
        select: { status: true },
      }),
    ])

    const revenue = closedOrders.reduce((sum, o) => {
      const subtotal = o.items.reduce((s, i) => s + i.price * i.quantity, 0)
      return sum + subtotal * (1 - o.discount / 100)
    }, 0)

    const avgCheck = closedOrders.length > 0 ? revenue / closedOrders.length : 0
    const occupiedTables = tables.filter((t) => t.status === "OCCUPIED").length
    const occupancyRate = tables.length > 0 ? (occupiedTables / tables.length) * 100 : 0

    return {
      revenue,
      closedOrderCount: closedOrders.length,
      activeOrderCount: activeOrders,
      avgCheck,
      occupiedTables,
      totalTables: tables.length,
      occupancyRate,
    }
  }),
})
