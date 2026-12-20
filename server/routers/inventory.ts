import { z } from "zod"
import { TRPCError } from "@trpc/server"
import { router, roleProcedure } from "@/lib/trpc/server"
import { db } from "@/lib/db"
import { InventoryTxType } from "@/types/enums"
import { emitKitchenEvent } from "@/lib/kitchen-events"

export const inventoryRouter = router({
  // List ingredients with computed stock levels (SUM of transactions)
  // Stock is never stored as a field — always derived from the append-only log
  ingredients: roleProcedure("inventory:read")
    .input(
      z.object({
        query:      z.string().optional(),
        belowPar:   z.boolean().optional(),
        category:   z.string().optional(),
      }).optional()
    )
    .query(async ({ ctx, input }) => {
      const restaurantId = ctx.session!.user.restaurantId!

      const ingredients = await db.ingredient.findMany({
        where: {
          restaurantId,
          ...(input?.category ? { category: input.category } : {}),
          ...(input?.query
            ? {
                OR: [
                  { name: { contains: input.query } },
                  { sku: { contains: input.query } },
                ],
              }
            : {}),
        },
        include: {
          // Aggregate stock level from transaction log
          transactions: {
            select: { delta: true },
          },
        },
        orderBy: { name: "asc" },
      })

      const enriched = ingredients.map((ing) => {
        const stock = ing.transactions.reduce((sum, tx) => sum + tx.delta, 0)
        const level = ing.parLevel > 0 ? Math.max(0, Math.min(100, (stock / ing.parLevel) * 100)) : 100
        const stockStatus =
          stock <= 0          ? "OUT"      :
          stock < ing.parLevel * 0.25 ? "CRITICAL" :
          stock < ing.parLevel        ? "LOW"      :
                                        "OK"

        return {
          ...ing,
          transactions: undefined, // strip raw transactions from response
          currentStock: Math.max(0, stock),
          stockLevel:   level,
          stockStatus,
        }
      })

      if (input?.belowPar) {
        return enriched.filter((i) => i.currentStock < i.parLevel)
      }

      return enriched
    }),

  // Manual stock adjustment (waste, delivery, count correction)
  adjust: roleProcedure("inventory:write")
    .input(
      z.object({
        ingredientId: z.string(),
        type:         z.nativeEnum(InventoryTxType),
        delta:        z.number().refine((v) => v !== 0, "Delta cannot be zero"),
        note:         z.string().max(300).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const actorId = ctx.session!.user.id

      // Verify ingredient belongs to this restaurant
      const ingredient = await db.ingredient.findUnique({
        where: { id: input.ingredientId },
        select: { restaurantId: true, name: true, parLevel: true },
      })

      if (!ingredient || ingredient.restaurantId !== ctx.session!.user.restaurantId) {
        throw new TRPCError({ code: "NOT_FOUND" })
      }

      // Create immutable transaction record
      const tx = await db.inventoryTransaction.create({
        data: {
          ingredientId: input.ingredientId,
          type:         input.type,
          delta:        input.delta,
          note:         input.note,
          userId:       actorId,
        },
      })

      // Recompute stock after adjustment and alert if below par
      const agg = await db.inventoryTransaction.aggregate({
        where: { ingredientId: input.ingredientId },
        _sum: { delta: true },
      })
      const newStock = agg._sum.delta ?? 0

      if (newStock < ingredient.parLevel) {
        emitKitchenEvent({
          type:            "LOW_STOCK",
          timestamp:       new Date().toISOString(),
          ingredientId:    input.ingredientId,
          ingredientName:  ingredient.name,
          currentStock:    newStock,
          parLevel:        ingredient.parLevel,
        })
      }

      return tx
    }),

  // Transaction history for an ingredient (full audit trail)
  history: roleProcedure("inventory:read")
    .input(
      z.object({
        ingredientId: z.string(),
        limit:        z.number().min(1).max(200).default(50),
      })
    )
    .query(async ({ ctx, input }) => {
      const ingredient = await db.ingredient.findUnique({
        where: { id: input.ingredientId },
        select: { restaurantId: true },
      })
      if (!ingredient || ingredient.restaurantId !== ctx.session!.user.restaurantId) {
        throw new TRPCError({ code: "NOT_FOUND" })
      }

      return db.inventoryTransaction.findMany({
        where: { ingredientId: input.ingredientId },
        include: { user: { select: { id: true, name: true } } },
        orderBy: { createdAt: "desc" },
        take: input.limit,
      })
    }),

  // Low stock summary for the dashboard alert panel
  lowStockAlerts: roleProcedure("inventory:read").query(async ({ ctx }) => {
    const restaurantId = ctx.session!.user.restaurantId!

    const ingredients = await db.ingredient.findMany({
      where: { restaurantId },
      include: { transactions: { select: { delta: true } } },
    })

    return ingredients
      .map((ing) => ({
        id:           ing.id,
        sku:          ing.sku,
        name:         ing.name,
        category:     ing.category,
        unit:         ing.unit,
        parLevel:     ing.parLevel,
        currentStock: Math.max(0, ing.transactions.reduce((s, t) => s + t.delta, 0)),
      }))
      .filter((i) => i.currentStock < i.parLevel)
      .sort((a, b) => (a.currentStock / a.parLevel) - (b.currentStock / b.parLevel))
  }),

  // COGS summary: total inventory cost consumed by orders
  cogsSummary: roleProcedure("analytics:read").query(async ({ ctx }) => {
    const restaurantId = ctx.session!.user.restaurantId!

    const ingredients = await db.ingredient.findMany({
      where: { restaurantId },
      include: {
        transactions: {
          where: { type: "SALE" },
          select: { delta: true },
        },
      },
    })

    return ingredients.map((ing) => ({
      id:       ing.id,
      name:     ing.name,
      category: ing.category,
      unit:     ing.unit,
      cost:     ing.cost,
      consumed: Math.abs(ing.transactions.reduce((s, t) => s + t.delta, 0)),
      totalCost: Math.abs(ing.transactions.reduce((s, t) => s + t.delta, 0)) * ing.cost,
    }))
  }),
})
