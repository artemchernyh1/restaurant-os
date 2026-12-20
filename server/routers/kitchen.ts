import { z } from "zod"
import { router, roleProcedure, protectedProcedure } from "@/lib/trpc/server"
import { db } from "@/lib/db"
import { KITCHEN_VISIBLE_STATUSES } from "@/lib/order-machine"

export const kitchenRouter = router({
  // Active kitchen tickets — orders that need kitchen attention
  activeTickets: roleProcedure("kitchen:view").query(async ({ ctx }) => {
    const restaurantId = ctx.session!.user.restaurantId!

    return db.order.findMany({
      where: {
        restaurantId,
        status: { in: KITCHEN_VISIBLE_STATUSES.map((s) => s as string) },
      },
      include: {
        items: { include: { menuItem: { include: { category: true } } } },
        table: true,
        waiter: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "asc" }, // oldest first in kitchen queue
    })
  }),

  // Menu items for the POS terminal
  menu: roleProcedure("menu:read")
    .input(z.object({ categoryId: z.string().optional() }).optional())
    .query(async ({ ctx, input }) => {
      const restaurantId = ctx.session!.user.restaurantId!

      return db.menuItem.findMany({
        where: {
          restaurantId,
          available: true,
          ...(input?.categoryId ? { categoryId: input.categoryId } : {}),
        },
        include: { category: true },
        orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
      })
    }),

  // Menu categories
  categories: roleProcedure("menu:read").query(async ({ ctx }) => {
    const restaurantId = ctx.session!.user.restaurantId!

    // Get categories that have at least one available item for this restaurant
    return db.menuCategory.findMany({
      where: {
        items: {
          some: { restaurantId, available: true },
        },
      },
      orderBy: { sortOrder: "asc" },
    })
  }),

  // Tables for the floor plan / POS
  tables: roleProcedure("tables:read").query(async ({ ctx }) => {
    const restaurantId = ctx.session!.user.restaurantId!

    return db.table.findMany({
      where: { restaurantId },
      include: {
        orders: {
          where: { status: { notIn: ["CLOSED", "CANCELLED"] } },
          select: { id: true, number: true, status: true, createdAt: true },
          take: 1,
        },
      },
      orderBy: { number: "asc" },
    })
  }),

  // Update table status (for host operations)
  updateTableStatus: roleProcedure("tables:write")
    .input(
      z.object({
        tableId: z.string(),
        status:  z.enum(["AVAILABLE", "OCCUPIED", "RESERVED", "CLEANING"]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const table = await db.table.findUniqueOrThrow({
        where: { id: input.tableId },
        select: { restaurantId: true },
      })
      if (table.restaurantId !== ctx.session!.user.restaurantId) {
        throw new Error("FORBIDDEN")
      }
      return db.table.update({
        where: { id: input.tableId },
        data:  { status: input.status },
      })
    }),

  // Current session info (for UI header)
  me: protectedProcedure.query(async ({ ctx }) => {
    const user = ctx.session!.user
    const restaurant = user.restaurantId
      ? await db.restaurant.findUnique({
          where: { id: user.restaurantId },
          select: { id: true, name: true, address: true },
        })
      : null

    return { user, restaurant }
  }),
})
