import { createCallerFactory } from '@/lib/trpc/server'
import { appRouter } from '@/server/routers/_app'
import { db } from '@/lib/db'
import { UserRole } from '@/types/enums'

const createCaller = createCallerFactory(appRouter)

export function createTestCaller(role: UserRole, userId = 'test-user-id', restaurantId = 'test-restaurant-id') {
  return createCaller({
    session: {
      user: {
        id: userId,
        role: role,
        restaurantId: restaurantId,
      },
      expires: new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(),
    },
    db,
  })
}

export function createUnauthenticatedCaller() {
  return createCaller({
    session: null,
    db,
  })
}
