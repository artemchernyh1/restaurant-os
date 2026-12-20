import { z } from "zod"
import { TRPCError } from "@trpc/server"
import { router, roleProcedure, protectedProcedure } from "@/lib/trpc/server"
import { db } from "@/lib/db"
import type { Prisma } from "@prisma/client"
import { OrderStatus } from "@/types/enums"
import { canTransition } from "@/lib/order-machine"
import { emitKitchenEvent } from "@/lib/kitchen-events"
import { can } from "@/lib/permissions"

// ─── Types ────────────────────────────────────────────────────────────────────

type OrderWithFull = Prisma.OrderGetPayload<{
  include: {
    items: {
      include: {
        menuItem: {
          include: { ingredients: { include: { ingredient: true } } }
        }
      }
    }
    table: true
    waiter: { select: { id: true; name: true } }
    history: { include: { actor: { select: { id: true; name: true } } }; orderBy: { timestamp: "desc" } }
  }
}>

// ─── Inventory Deduction (side effect of FSM transition) ──────────────────────
// Called inside a $transaction when order moves to PREPARING.
// Uses Prisma transaction client to guarantee atomicity.

async function deductInventoryForOrder(
  tx: Prisma.TransactionClient,
  order: Prisma.OrderGetPayload<{
    include: {
      items: {
        include: {
          menuItem: { include: { ingredients: { include: { ingredient: true } } } }
        }
      }
    }
  }>,
  actorId: string
) {
  // Aggregate deductions across all items (combine same ingredient from multiple dishes)
  const deductionMap = new Map<string, { delta: number; ingredientName: string }>()

  for (const item of order.items) {
    for (const recipe of item.menuItem.ingredients) {
      const delta = -(recipe.quantity * item.quantity)
      const existing = deductionMap.get(recipe.ingredientId)
      deductionMap.set(recipe.ingredientId, {
        delta: (existing?.delta ?? 0) + delta,
        ingredientName: recipe.ingredient.name,
      })
    }
  }

  if (deductionMap.size === 0) return

  // Atomic batch insert of all inventory transactions
  await tx.inventoryTransaction.createMany({
    data: Array.from(deductionMap.entries()).map(([ingredientId, { delta }]) => ({
      ingredientId,
      type: "SALE" as const,
      delta,
      note: `Order #${order.number}`,
      orderId: order.id,
      userId: actorId,
    })),
  })

  // Post-deduction: check par levels and emit alerts for low-stock items
  for (const [ingredientId, { ingredientName }] of deductionMap) {
    const agg = await tx.inventoryTransaction.aggregate({
      where: { ingredientId },
      _sum: { delta: true },
    })
    const currentStock = agg._sum.delta ?? 0
    const ingredient = await tx.ingredient.findUnique({
      where: { id: ingredientId },
      select: { parLevel: true },
    })

    if (ingredient && currentStock < ingredient.parLevel) {
      emitKitchenEvent({
        type: "LOW_STOCK",
        timestamp: new Date().toISOString(),
        ingredientId,
        ingredientName,
        currentStock,
        parLevel: ingredient.parLevel,
      })
    }
  }
}

// ─── Router ───────────────────────────────────────────────────────────────────

export const ordersRouter = router({
  // List active orders for the current restaurant
  list: roleProcedure("orders:read")
    .input(
      z.object({
        statuses: z.array(z.nativeEnum(OrderStatus)).optional(),
        waiterId: z.string().optional(),
        limit: z.number().min(1).max(100).default(50),
      }).optional()
    )
    .query(async ({ ctx, input }) => {
      const restaurantId = ctx.session!.user.restaurantId!
      return db.order.findMany({
        where: {
          restaurantId,
          ...(input?.statuses ? { status: { in: input.statuses } } : { status: { notIn: ["CLOSED", "CANCELLED"] } }),
          ...(input?.waiterId ? { waiterId: input.waiterId } : {}),
        },
        include: {
          items: { include: { menuItem: true } },
          table: true,
          waiter: { select: { id: true, name: true } },
          history: {
            orderBy: { timestamp: "desc" },
            take: 1,
            include: { actor: { select: { id: true, name: true } } },
          },
        },
        orderBy: { createdAt: "desc" },
        take: input?.limit ?? 50,
      })
    }),

  // Single order with full history
  get: roleProcedure("orders:read")
    .input(z.object({ orderId: z.string() }))
    .query(async ({ ctx, input }) => {
      const order = await db.order.findUnique({
        where: { id: input.orderId },
        include: {
          items: { include: { menuItem: true } },
          table: true,
          waiter: { select: { id: true, name: true } },
          history: {
            orderBy: { timestamp: "asc" },
            include: { actor: { select: { id: true, name: true } } },
          },
        },
      })
      if (!order || order.restaurantId !== ctx.session!.user.restaurantId) {
        throw new TRPCError({ code: "NOT_FOUND" })
      }
      return order
    }),

  // Create a new order
  create: roleProcedure("orders:write")
    .input(
      z.object({
        tableId:  z.string().optional(),
        channel:  z.enum(["DINE_IN", "BAR", "TAKEOUT"]).default("DINE_IN"),
        note:     z.string().max(500).optional(),
        discount: z.number().min(0).max(100).default(0),
        items: z.array(
          z.object({
            menuItemId: z.string(),
            quantity:   z.number().int().min(1).max(99),
            note:       z.string().max(200).optional(),
          })
        ).min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const restaurantId = ctx.session!.user.restaurantId!
      const actorId = ctx.session!.user.id

      // Derive sequential order number per restaurant
      const lastOrder = await db.order.findFirst({
        where: { restaurantId },
        orderBy: { number: "desc" },
        select: { number: true },
      })
      const number = (lastOrder?.number ?? 1000) + 1

      // Snapshot current prices so historical orders are accurate
      const menuItems = await db.menuItem.findMany({
        where: {
          id: { in: input.items.map((i) => i.menuItemId) },
          restaurantId,
          available: true,
        },
        select: { id: true, price: true, name: true },
      })
      const priceMap = new Map(menuItems.map((m) => [m.id, m.price]))

      if (menuItems.length !== input.items.length) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "One or more menu items are unavailable or do not belong to this restaurant",
        })
      }

      const order = await db.$transaction(async (tx) => {
        // Pessimistic check for table availability
        if (input.tableId) {
          const table = await tx.table.findUnique({ where: { id: input.tableId } })
          if (!table || table.restaurantId !== restaurantId) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid table" })
          }
          if (table.status !== "AVAILABLE") {
            throw new TRPCError({ code: "CONFLICT", message: `Table ${table.number} is already occupied or reserved.` })
          }
          
          await tx.table.update({
            where: { id: input.tableId },
            data: { status: "OCCUPIED" },
          })
        }

        return tx.order.create({
          data: {
            number,
            restaurantId,
            tableId:  input.tableId,
            channel:  input.channel,
            waiterId: actorId,
            note:     input.note,
            discount: input.discount,
            status:   "NEW",
            items: {
              create: input.items.map((item) => ({
                menuItemId: item.menuItemId,
                quantity:   item.quantity,
                price:      priceMap.get(item.menuItemId) ?? 0,
                note:       item.note,
              })),
            },
            history: {
              create: { from: "NEW", to: "NEW", actorId, note: "Order created" },
            },
          },
          include: {
            items: { include: { menuItem: true } },
            table: true,
          },
        })
      })

      emitKitchenEvent({
        type:        "ORDER_CREATED",
        timestamp:   new Date().toISOString(),
        orderId:     order.id,
        orderNumber: order.number,
        status:      "NEW",
        tableNumber: order.table?.number,
        channel:     order.channel,
        items:       order.items.map((i) => ({
          name:     i.menuItem.name,
          quantity: i.quantity,
          note:     i.note ?? undefined,
        })),
      })

      return order
    }),

  // ─── Core FSM Transition ──────────────────────────────────────────────────
  // This is the central method. All status changes go through here.
  // Invalid transitions are rejected before any DB write.
  // Inventory deduction, audit log, and SSE event all happen in one $transaction.

  transition: roleProcedure("orders:write")
    .input(
      z.object({
        orderId: z.string(),
        to:      z.nativeEnum(OrderStatus),
        note:    z.string().max(300).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const actorId = ctx.session!.user.id

      const result = await db.$transaction(async (tx) => {
        // Fetch full order with recipe data (needed for inventory deduction)
        const order = await tx.order.findUniqueOrThrow({
          where: { id: input.orderId },
          include: {
            items: {
              include: {
                menuItem: {
                  include: {
                    ingredients: { include: { ingredient: true } },
                  },
                },
              },
            },
            table: true,
          },
        })

        // Verify restaurant ownership
        if (order.restaurantId !== ctx.session!.user.restaurantId) {
          throw new TRPCError({ code: "FORBIDDEN" })
        }

        // FSM guard — reject invalid transitions before touching DB
        if (!canTransition(order.status as OrderStatus, input.to)) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `Invalid order transition: ${order.status} → ${input.to}`,
          })
        }

        // RBAC guard for cancellations
        if (input.to === "CANCELLED" && !can(ctx.session!.user.role, "orders:cancel")) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "You do not have permission to cancel orders.",
          })
        }

        // Side effect: auto-deduct inventory when order enters kitchen
        if (input.to === "PREPARING") {
          await deductInventoryForOrder(tx, order, actorId)
        }

        // Side effect: free table when order is closed or cancelled
        if ((input.to === "CLOSED" || input.to === "CANCELLED") && order.tableId) {
          await tx.table.update({
            where: { id: order.tableId },
            data:  { status: "AVAILABLE" },
          })
        }

        // Atomic: update status + append audit history
        return tx.order.update({
          where: { id: input.orderId },
          data: {
            status:   input.to,
            closedAt: input.to === "CLOSED" ? new Date() : undefined,
            history: {
              create: {
                from:    order.status,
                to:      input.to,
                actorId,
                note:    input.note,
              },
            },
          },
          include: {
            items:  { include: { menuItem: true } },
            table:  true,
            waiter: { select: { id: true, name: true } },
          },
        })
      })

      // Emit SSE event after transaction commits
      emitKitchenEvent({
        type:        input.to === "CANCELLED" ? "ORDER_CANCELLED" : "ORDER_UPDATED",
        timestamp:   new Date().toISOString(),
        orderId:     result.id,
        orderNumber: result.number,
        status:      input.to,
        tableNumber: result.table?.number,
        channel:     result.channel,
      })

      return result
    }),

  // Compute totals for an order (subtotal, tax, discount, total)
  totals: roleProcedure("orders:read")
    .input(z.object({ orderId: z.string() }))
    .query(async ({ ctx, input }) => {
      const order = await db.order.findUniqueOrThrow({
        where: { id: input.orderId },
        include: { items: true },
      })
      if (order.restaurantId !== ctx.session!.user.restaurantId) {
        throw new TRPCError({ code: "FORBIDDEN" })
      }

      const subtotal = order.items.reduce((s, i) => s + i.price * i.quantity, 0)
      const discountAmount = subtotal * (order.discount / 100)
      const taxable = subtotal - discountAmount
      const tax = taxable * 0.08875 // NYC tax rate (configurable in production)
      const total = taxable + tax

      return { subtotal, discountAmount, tax, total, discount: order.discount }
    }),
})
