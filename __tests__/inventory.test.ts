import { describe, it, expect } from 'vitest'
import { createTestCaller } from './utils/trpc-caller'
import { setupRestaurantWithOrder } from './utils/db-utils'
import { UserRole, OrderStatus } from '@/types/enums'
import { db } from '@/lib/db'

describe('Inventory Logic Verification', () => {
  it('deducts inventory when order transitions to PREPARING', async () => {
    const { restaurant, order, menuItem } = await setupRestaurantWithOrder(OrderStatus.ACCEPTED)
    const user = await db.user.create({ data: { id: `manager-${Math.random()}`, name: 'Manager', role: 'MANAGER', restaurantId: restaurant.id } })
    const caller = createTestCaller(UserRole.MANAGER, user.id, restaurant.id)

    // Verify initial stock of 50
    const ingredient = await db.menuItemIngredient.findFirst({ where: { menuItemId: menuItem.id } })
    expect(ingredient).toBeDefined()
    
    let agg = await db.inventoryTransaction.aggregate({
      where: { ingredientId: ingredient!.ingredientId },
      _sum: { delta: true },
    })
    expect(agg._sum.delta).toBe(50) // 50 initial from setup

    // Transition to PREPARING
    await caller.orders.transition({ orderId: order.id, to: OrderStatus.PREPARING })

    // Dish requires 2 units. 1 Dish ordered. Expected delta = -2
    agg = await db.inventoryTransaction.aggregate({
      where: { ingredientId: ingredient!.ingredientId },
      _sum: { delta: true },
    })
    expect(agg._sum.delta).toBe(48) // 50 - 2

    // Check transaction log
    const tx = await db.inventoryTransaction.findFirst({
      where: { orderId: order.id },
    })
    expect(tx).toBeDefined()
    expect(tx?.type).toBe('SALE')
    expect(tx?.delta).toBe(-2)
  })

  it('maintains append-only ledger on manual adjustments', async () => {
    const { restaurant, menuItem } = await setupRestaurantWithOrder()
    const user = await db.user.create({ data: { id: `manager-${Math.random()}`, name: 'Manager', role: 'MANAGER', restaurantId: restaurant.id } })
    const caller = createTestCaller(UserRole.MANAGER, user.id, restaurant.id)

    const ingredient = await db.menuItemIngredient.findFirst({ where: { menuItemId: menuItem.id } })
    const ingredientId = ingredient!.ingredientId

    // Do manual adjustment
    await caller.inventory.adjust({
      ingredientId,
      type: 'WASTE',
      delta: -5,
      note: 'Spoiled'
    })

    const agg = await db.inventoryTransaction.aggregate({
      where: { ingredientId },
      _sum: { delta: true },
    })
    expect(agg._sum.delta).toBe(45) // 50 - 5
  })
})
