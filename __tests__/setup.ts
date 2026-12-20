import { beforeAll, afterAll, afterEach, vi } from 'vitest'
import { execSync } from 'child_process'
import { db } from '@/lib/db'

// Push the schema to the test database
beforeAll(() => {
  // Using db push to ensure schema is exactly matched without migration history issues
  execSync('npx prisma db push --accept-data-loss', { 
    stdio: 'ignore',
    env: { ...process.env, DATABASE_URL: 'file:./test.db' }
  })
})

// Clean up DB between tests
afterEach(async () => {
  const tables = await db.$queryRaw<Array<{ name: string }>>`SELECT name FROM sqlite_master WHERE type='table' AND name NOT IN ('sqlite_sequence', '_prisma_migrations')`
  
  await db.$executeRawUnsafe('PRAGMA foreign_keys = OFF;')
  for (const { name } of tables) {
    await db.$executeRawUnsafe(`DELETE FROM "${name}";`)
  }
  await db.$executeRawUnsafe('PRAGMA foreign_keys = ON;')
})

afterAll(async () => {
  await db.$disconnect()
})

// Mock SSE emission to avoid side effects during testing
vi.mock('@/lib/kitchen-events', () => ({
  emitKitchenEvent: vi.fn(),
}))

// Mock next-auth to avoid 'next/server' import error in Vitest
vi.mock('next-auth', () => ({
  default: vi.fn(() => ({ auth: vi.fn(), handlers: {}, signIn: vi.fn(), signOut: vi.fn() })),
}))
