import { router } from "@/lib/trpc/server"
import { ordersRouter }    from "./orders"
import { inventoryRouter } from "./inventory"
import { analyticsRouter } from "./analytics"
import { kitchenRouter }   from "./kitchen"
import { menuRouter }      from "./menu"

// Root router — compose all sub-routers
export const appRouter = router({
  orders:    ordersRouter,
  inventory: inventoryRouter,
  analytics: analyticsRouter,
  kitchen:   kitchenRouter,
  menu:      menuRouter,
})

// Export type for client-side inference
export type AppRouter = typeof appRouter
