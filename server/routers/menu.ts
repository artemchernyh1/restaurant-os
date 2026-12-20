import { z } from "zod"
import { TRPCError } from "@trpc/server"
import { router, roleProcedure, protectedProcedure } from "@/lib/trpc/server"
import { db } from "@/lib/db"

export const menuRouter = router({
  // 1. Management: List menu items with their recipes and computed costs
  adminList: roleProcedure("menu:read").query(async ({ ctx }) => {
    const restaurantId = ctx.session!.user.restaurantId!

    const items = await db.menuItem.findMany({
      where: { restaurantId },
      include: {
        category: true,
        ingredients: {
          include: {
            ingredient: true,
          },
        },
      },
      orderBy: { name: "asc" },
    })

    // Compute cost and margin
    return items.map((item) => {
      const cost = item.ingredients.reduce(
        (sum, req) => sum + req.quantity * req.ingredient.cost,
        0
      )
      const margin = item.price > 0 ? ((item.price - cost) / item.price) * 100 : 0
      return {
        ...item,
        cost,
        margin: Math.max(0, margin),
      }
    })
  }),

  // 2. POS: List items with Auto-86 availability check
  posItems: protectedProcedure.query(async ({ ctx }) => {
    const restaurantId = ctx.session!.user.restaurantId!

    // Fetch active items
    const items = await db.menuItem.findMany({
      where: { restaurantId, available: true },
      include: {
        category: true,
        ingredients: {
          select: { ingredientId: true, quantity: true },
        },
      },
    })

    // Aggregate inventory stock directly from transactions
    const inventoryStock = await db.inventoryTransaction.groupBy({
      by: ["ingredientId"],
      where: { ingredient: { restaurantId } },
      _sum: { delta: true },
    })

    const stockMap = new Map(
      inventoryStock.map((s) => [s.ingredientId, s._sum.delta ?? 0])
    )

    // Evaluate Auto-86 logic
    return items.map((item) => {
      let isAvailable = true
      let limitingFactor = null

      for (const req of item.ingredients) {
        const currentStock = stockMap.get(req.ingredientId) ?? 0
        if (currentStock < req.quantity) {
          isAvailable = false
          break
        }
      }

      return {
        id: item.id,
        name: item.name,
        code: item.code,
        price: item.price,
        tag: item.tag,
        category: item.category.name,
        categoryId: item.categoryId,
        auto86: !isAvailable, // true if insufficient ingredients
      }
    })
  }),

  // 3. Management: Save Recipe (Create/Update MenuItem and its ingredients)
  saveRecipe: roleProcedure("menu:write")
    .input(
      z.object({
        id: z.string().optional(),
        name: z.string().min(1),
        code: z.string().min(1),
        price: z.number().min(0),
        categoryId: z.string(),
        tag: z.string().optional(),
        available: z.boolean().default(true),
        ingredients: z.array(
          z.object({
            ingredientId: z.string(),
            quantity: z.number().positive(),
            unit: z.string(),
          })
        ),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const restaurantId = ctx.session!.user.restaurantId!

      return db.$transaction(async (tx) => {
        let menuItemId = input.id

        if (menuItemId) {
          // Update existing
          const existing = await tx.menuItem.findUnique({ where: { id: menuItemId } })
          if (!existing || existing.restaurantId !== restaurantId) {
            throw new TRPCError({ code: "NOT_FOUND" })
          }

          await tx.menuItem.update({
            where: { id: menuItemId },
            data: {
              name: input.name,
              code: input.code,
              price: input.price,
              categoryId: input.categoryId,
              tag: input.tag || null,
              available: input.available,
            },
          })

          // Replace ingredients
          await tx.menuItemIngredient.deleteMany({
            where: { menuItemId },
          })
        } else {
          // Create new
          const created = await tx.menuItem.create({
            data: {
              restaurantId,
              name: input.name,
              code: input.code,
              price: input.price,
              categoryId: input.categoryId,
              tag: input.tag || null,
              available: input.available,
            },
          })
          menuItemId = created.id
        }

        if (input.ingredients.length > 0) {
          await tx.menuItemIngredient.createMany({
            data: input.ingredients.map((ing) => ({
              menuItemId: menuItemId!,
              ingredientId: ing.ingredientId,
              quantity: ing.quantity,
              unit: ing.unit,
            })),
          })
        }

        return { id: menuItemId }
      })
    }),

  // Categories
  categories: protectedProcedure.query(async () => {
    return db.menuCategory.findMany({
      orderBy: { sortOrder: "asc" },
    })
  }),
})
