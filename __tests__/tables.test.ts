import { describe, it, expect } from 'vitest'
import { createTestCaller } from './utils/trpc-caller'
import { db } from '@/lib/db'
import { UserRole } from '@/types/enums'
import { TRPCError } from '@trpc/server'

describe('Table Consistency Verification', () => {
  it('creates order successfully for AVAILABLE table', async () => {
    const restaurant = await db.restaurant.create({ data: { name: 'Test', slug: 'test-1' } })
    const user = await db.user.create({ data: { id: 'waiter-1', name: 'W1', role: 'WAITER', restaurantId: restaurant.id } })
    const table = await db.table.create({ data: { restaurantId: restaurant.id, number: 10, status: 'AVAILABLE', seats: 2 } })
    const category = await db.menuCategory.create({ data: { name: 'Mains', sortOrder: 0 } })
    const menuItem = await db.menuItem.create({ data: { restaurantId: restaurant.id, categoryId: category.id, name: 'Burger', code: 'BRG', price: 10 } })

    const caller = createTestCaller(UserRole.WAITER, user.id, restaurant.id)

    const order = await caller.orders.create({ 
      tableId: table.id, 
      note: 'Test order', 
      items: [{ menuItemId: menuItem.id, quantity: 1 }] 
    })
    expect(order.id).toBeDefined()
    expect(order.status).toBe('NEW')

    const dbTable = await db.table.findUnique({ where: { id: table.id } })
    expect(dbTable?.status).toBe('OCCUPIED')
  })

  it('rejects order creation if table is already OCCUPIED', async () => {
    const restaurant = await db.restaurant.create({ data: { name: 'Test', slug: 'test-2' } })
    const user = await db.user.create({ data: { id: 'waiter-2', name: 'W2', role: 'WAITER', restaurantId: restaurant.id } })
    const table = await db.table.create({ data: { restaurantId: restaurant.id, number: 10, status: 'OCCUPIED', seats: 2 } })
    const category = await db.menuCategory.create({ data: { name: 'Mains', sortOrder: 0 } })
    const menuItem = await db.menuItem.create({ data: { restaurantId: restaurant.id, categoryId: category.id, name: 'Burger', code: 'BRG2', price: 10 } })

    const caller = createTestCaller(UserRole.WAITER, user.id, restaurant.id)

    await expect(
      caller.orders.create({ tableId: table.id, items: [{ menuItemId: menuItem.id, quantity: 1 }] })
    ).rejects.toThrowError(/occupied or reserved/)
  })
})
