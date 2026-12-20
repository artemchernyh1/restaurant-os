import { describe, it, expect } from 'vitest'
import { createTestCaller, createUnauthenticatedCaller } from './utils/trpc-caller'
import { setupRestaurantWithOrder } from './utils/db-utils'
import { db } from '@/lib/db'
import { UserRole, OrderStatus } from '@/types/enums'
import { TRPCError } from '@trpc/server'

describe('RBAC Verification', () => {
  it('prevents unauthenticated access', async () => {
    const caller = createUnauthenticatedCaller()
    
    await expect(caller.kitchen.activeTickets()).rejects.toThrowError(
      new TRPCError({ code: "UNAUTHORIZED", message: "Not authenticated" })
    )
  })

  it('prevents WAITER from cancelling an order', async () => {
    const { restaurant, order } = await setupRestaurantWithOrder()
    const waiterCaller = createTestCaller(UserRole.WAITER, 'waiter-id', restaurant.id)
    
    await expect(
      waiterCaller.orders.transition({ orderId: order.id, to: OrderStatus.CANCELLED })
    ).rejects.toThrowError(/permission to cancel orders/)
  })

  it('allows MANAGER to cancel an order', async () => {
    const { restaurant, order } = await setupRestaurantWithOrder()
    const user = await db.user.create({ data: { id: `manager-${Math.random()}`, name: 'Manager', role: 'MANAGER', restaurantId: restaurant.id } })
    const managerCaller = createTestCaller(UserRole.MANAGER, user.id, restaurant.id)
    
    // RBAC passes, and order cancels
    const updated = await managerCaller.orders.transition({ orderId: order.id, to: OrderStatus.CANCELLED })
    expect(updated.status).toBe(OrderStatus.CANCELLED)
  })

  it('allows OWNER to access analytics', async () => {
    const ownerCaller = createTestCaller(UserRole.OWNER)
    
    // Analytics query should run (returns empty array because DB is empty, but no FORBIDDEN)
    const result = await ownerCaller.analytics.revenueByDay({ days: 30 })
    expect(result).toEqual([])
  })

  it('prevents WAITER from accessing analytics', async () => {
    const waiterCaller = createTestCaller(UserRole.WAITER)
    
    await expect(waiterCaller.analytics.revenueByDay({ days: 30 })).rejects.toThrowError(/Permission denied: analytics:read/)
  })
})
