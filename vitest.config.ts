import { defineConfig } from 'vitest/config'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: 'node',
    setupFiles: ['./__tests__/setup.ts'],
    env: {
      DATABASE_URL: 'file:./test.db'
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['server/routers/**/*.ts', 'lib/**/*.ts'],
      exclude: ['**/node_modules/**', '**/.next/**', '**/*.d.ts'],
      thresholds: {
        lines: 40,
        functions: 25,
        branches: 35,
        statements: 40
      }
    },
    include: ['__tests__/**/*.test.ts'],
    fileParallelism: false
  }
})
