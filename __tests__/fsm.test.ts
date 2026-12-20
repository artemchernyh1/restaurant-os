import { describe, it, expect } from 'vitest'
import { createTestCaller } from './utils/trpc-caller'
import { setupRestaurantWithOrder } from './utils/db-utils'
import { UserRole, OrderStatus } from '@/types/enums'
import { TRPCError } from '@trpc/server'
import { db } from '@/lib/db'

describe('Order FSM Verification', () => {
  it('allows valid transitions (NEW -> ACCEPTED -> PREPARING -> READY -> SERVED -> CLOSED)', async () => {
    const { restaurant, order } = await setupRestaurantWithOrder(OrderStatus.NEW)
    const user = await db.user.create({ data: { id: `manager-${Math.random()}`, name: 'Manager', role: 'MANAGER', restaurantId: restaurant.id } })
    const caller = createTestCaller(UserRole.MANAGER, user.id, restaurant.id)

    // NEW -> ACCEPTED
    let updated = await caller.orders.transition({ orderId: order.id, to: OrderStatus.ACCEPTED })
    expect(updated.status).toBe(OrderStatus.ACCEPTED)

    // ACCEPTED -> PREPARING
    updated = await caller.orders.transition({ orderId: order.id, to: OrderStatus.PREPARING })
    expect(updated.status).toBe(OrderStatus.PREPARING)

    // PREPARING -> READY
    updated = await caller.orders.transition({ orderId: order.id, to: OrderStatus.READY })
    expect(updated.status).toBe(OrderStatus.READY)

    // READY -> SERVED
    updated = await caller.orders.transition({ orderId: order.id, to: OrderStatus.SERVED })
    expect(updated.status).toBe(OrderStatus.SERVED)

    // SERVED -> CLOSED
    updated = await caller.orders.transition({ orderId: order.id, to: OrderStatus.CLOSED })
    expect(updated.status).toBe(OrderStatus.CLOSED)
  })

  it('rejects invalid transition: NEW -> CLOSED', async () => {
    const { restaurant, order } = await setupRestaurantWithOrder(OrderStatus.NEW)
    const user = await db.user.create({ data: { id: `manager-${Math.random()}`, name: 'Manager', role: 'MANAGER', restaurantId: restaurant.id } })
    const caller = createTestCaller(UserRole.MANAGER, user.id, restaurant.id)

    await expect(
      caller.orders.transition({ orderId: order.id, to: OrderStatus.CLOSED })
    ).rejects.toThrowError(/Invalid order transition/)

    // Verify DB was not changed
    const dbOrder = await db.order.findUnique({ where: { id: order.id } })
    expect(dbOrder?.status).toBe(OrderStatus.NEW)
  })

  it('rejects invalid transition: NEW -> READY', async () => {
    const { restaurant, order } = await setupRestaurantWithOrder(OrderStatus.NEW)
    const user = await db.user.create({ data: { id: `manager-${Math.random()}`, name: 'Manager', role: 'MANAGER', restaurantId: restaurant.id } })
    const caller = createTestCaller(UserRole.MANAGER, user.id, restaurant.id)

    await expect(
      caller.orders.transition({ orderId: order.id, to: OrderStatus.READY })
    ).rejects.toThrowError(/Invalid order transition/)
  })

  it('rejects invalid transition: CLOSED -> PREPARING', async () => {
    const { restaurant, order } = await setupRestaurantWithOrder(OrderStatus.CLOSED)
    const user = await db.user.create({ data: { id: `manager-${Math.random()}`, name: 'Manager', role: 'MANAGER', restaurantId: restaurant.id } })
    const caller = createTestCaller(UserRole.MANAGER, user.id, restaurant.id)

    await expect(
      caller.orders.transition({ orderId: order.id, to: OrderStatus.PREPARING })
    ).rejects.toThrowError(/Invalid order transition/)
  })
})
