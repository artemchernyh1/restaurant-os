import { initTRPC, TRPCError } from "@trpc/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { can, type Permission } from "@/lib/permissions"
import { UserRole } from "@/types/enums"
import superjson from "superjson"

// ─── Context ──────────────────────────────────────────────────────────────────

export const createTRPCContext = async () => {
  const session = await auth()
  return { session, db }
}

type TRPCContext = Awaited<ReturnType<typeof createTRPCContext>>

// ─── tRPC Instance ────────────────────────────────────────────────────────────

const t = initTRPC.context<TRPCContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        // Expose Zod validation errors in a structured way
        zodError:
          error.cause instanceof Error && "flatten" in error.cause
            ? (error.cause as { flatten: () => unknown }).flatten()
            : null,
      },
    }
  },
})

// ─── Middleware ───────────────────────────────────────────────────────────────

const enforceAuthenticated = t.middleware(({ ctx, next }) => {
  if (!ctx.session?.user?.id) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Not authenticated" })
  }
  return next({
    ctx: {
      ...ctx,
      // Narrowed type: session is guaranteed non-null in protected procedures
      session: ctx.session,
    },
  })
})

const enforceRestaurant = t.middleware(({ ctx, next }) => {
  if (!ctx.session?.user?.restaurantId) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "User is not associated with a restaurant",
    })
  }
  return next({ ctx })
})

// ─── Procedure Builders ───────────────────────────────────────────────────────

export const router = t.router
export const createCallerFactory = t.createCallerFactory
export const publicProcedure = t.procedure

// Requires authentication only
export const protectedProcedure = t.procedure
  .use(enforceAuthenticated)

// Requires authentication + restaurant membership
export const tenantProcedure = t.procedure
  .use(enforceAuthenticated)
  .use(enforceRestaurant)

// Requires authentication + restaurant + specific permission
// Factory: roleProcedure("orders:write").mutation(...)
export const roleProcedure = (permission: Permission) =>
  tenantProcedure.use(({ ctx, next }) => {
    const role = ctx.session!.user.role as UserRole
    if (!can(role, permission)) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: `Permission denied: ${permission} requires one of [${
          // Show which roles are allowed in dev for easier debugging
          process.env.NODE_ENV === "development" ? "see permissions.ts" : "required role"
        }]`,
      })
    }
    return next({ ctx })
  })
