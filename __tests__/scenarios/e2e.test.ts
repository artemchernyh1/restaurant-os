import { describe, it, expect } from 'vitest'
import { createTestCaller } from '../utils/trpc-caller'
import { db } from '@/lib/db'
import { UserRole, OrderStatus } from '@/types/enums'

describe('End-to-End Business Scenario', () => {
  it('processes a complete order lifecycle', async () => {
    // 1. Restaurant Setup
    const ownerCaller = createTestCaller(UserRole.OWNER, 'owner-id', 'test-restaurant')
    
    const restaurant = await db.restaurant.create({
      data: { id: 'test-restaurant', name: 'E2E Restaurant', slug: 'e2e-restaurant' }
    })

    const category = await db.menuCategory.create({
      data: { name: 'Mains', sortOrder: 0 }
    })

    const ingredient = await db.ingredient.create({
      data: { restaurantId: restaurant.id, name: 'Beef', sku: 'BEEF-1', category: 'Meat', unit: 'kg', cost: 15, parLevel: 5 }
    })

    const user = await db.user.create({
      data: { id: 'owner-id', name: 'Owner', role: UserRole.OWNER, restaurantId: restaurant.id }
    })

    await db.inventoryTransaction.create({
      data: { ingredientId: ingredient.id, type: 'DELIVERY', delta: 20, note: 'Initial setup', userId: user.id }
    })

    const menuItem = await db.menuItem.create({
      data: { 
        restaurantId: restaurant.id, 
        categoryId: category.id, 
        name: 'Steak', 
        code: 'E2E-STEAK',
        price: 50,
        ingredients: {
          create: [{ ingredientId: ingredient.id, quantity: 0.5, unit: 'kg' }]
        }
      }
    })

    // 2. Table Creation
    const table = await db.table.create({
      data: { restaurantId: restaurant.id, number: 1, seats: 4, status: 'AVAILABLE' }
    })

    // 3. Waiter creates order
    const waiterUser = await db.user.create({ data: { id: 'waiter-id', name: 'Waiter', role: UserRole.WAITER, restaurantId: restaurant.id } })
    const waiterCaller = createTestCaller(UserRole.WAITER, waiterUser.id, restaurant.id)
    const order = await waiterCaller.orders.create({ 
      tableId: table.id, 
      note: 'Medium rare', 
      items: [{ menuItemId: menuItem.id, quantity: 1 }] 
    })
    expect(order.status).toBe(OrderStatus.NEW)

    // Table is now OCCUPIED
    let dbTable = await db.table.findUnique({ where: { id: table.id } })
    expect(dbTable?.status).toBe('OCCUPIED')

    // 4. Kitchen processes order
    // Waiter sends to kitchen
    await waiterCaller.orders.transition({ orderId: order.id, to: OrderStatus.ACCEPTED })
    
    // 5. Inventory deduction happens when moving to PREPARING
    const kitchenUser = await db.user.create({ data: { id: 'kitchen-id', name: 'Kitchen', role: UserRole.MANAGER, restaurantId: restaurant.id } })
    const kitchenCaller = createTestCaller(UserRole.MANAGER, kitchenUser.id, restaurant.id) // manager or kitchen role
    await kitchenCaller.orders.transition({ orderId: order.id, to: OrderStatus.PREPARING })

    // Verify inventory deduction (20 - 0.5 = 19.5)
    const agg = await db.inventoryTransaction.aggregate({
      where: { ingredientId: ingredient.id },
      _sum: { delta: true },
    })
    expect(agg._sum.delta).toBe(19.5)

    // Kitchen finishes
    await kitchenCaller.orders.transition({ orderId: order.id, to: OrderStatus.READY })

    // Waiter serves
    await waiterCaller.orders.transition({ orderId: order.id, to: OrderStatus.SERVED })

    // 6. Payment completion (waiter closes)
    await waiterCaller.orders.transition({ orderId: order.id, to: OrderStatus.CLOSED })

    // Table is freed
    dbTable = await db.table.findUnique({ where: { id: table.id } })
    expect(dbTable?.status).toBe('AVAILABLE')

    // 7. Analytics update
    const stats = await ownerCaller.analytics.revenueByDay({ days: 1 })
    expect(stats.length).toBeGreaterThan(0)
    expect(stats[0].revenue).toBe(50) // The order had 1 item of 50
    expect(stats[0].orders).toBe(1)
  })
})
