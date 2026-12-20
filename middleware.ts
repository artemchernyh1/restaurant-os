import { auth } from "@/lib/auth"
import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { can } from "@/lib/permissions"
import { UserRole } from "@/types/enums"

// Route permission requirements
const ROUTE_PERMISSIONS: Array<{ pattern: RegExp; permission: Parameters<typeof can>[1] }> = [
  { pattern: /^\/kitchen/,   permission: "kitchen:view"   },
  { pattern: /^\/inventory/, permission: "inventory:read" },
  { pattern: /^\/analytics/, permission: "analytics:read" },
]

// Routes that any authenticated user can access regardless of role
const GENERAL_AUTH_ROUTES = [
  /^\/$/, // Dashboard home
]

export default auth((req) => {
  const { nextUrl } = req
  const session = (req as NextRequest & { auth: typeof req.auth }).auth

  const isLoggedIn    = !!session?.user
  const isAuthRoute   = nextUrl.pathname.startsWith("/login")
  const isApiRoute    = nextUrl.pathname.startsWith("/api")
  const isPublicAsset = nextUrl.pathname.startsWith("/_next")

  // Never intercept API or static asset routes
  if (isApiRoute || isPublicAsset) return NextResponse.next()

  // Redirect authenticated users away from login page
  if (isAuthRoute && isLoggedIn) {
    return NextResponse.redirect(new URL("/", req.url))
  }

  // Redirect unauthenticated users to login
  if (!isAuthRoute && !isLoggedIn) {
    const loginUrl = new URL("/login", req.url)
    loginUrl.searchParams.set("callbackUrl", nextUrl.pathname)
    return NextResponse.redirect(loginUrl)
  }

  // Default-Deny Role-based route protection
  if (isLoggedIn && session?.user?.role) {
    const role = session.user.role as UserRole
    
    // Check if it's a general route
    let isAllowed = GENERAL_AUTH_ROUTES.some(p => p.test(nextUrl.pathname))

    // Check if it matches a specific protected route and user has permission
    if (!isAllowed) {
      for (const { pattern, permission } of ROUTE_PERMISSIONS) {
        if (pattern.test(nextUrl.pathname)) {
          if (can(role, permission)) {
            isAllowed = true
          }
          break
        }
      }
    }

    if (!isAllowed) {
      // Forbidden — redirect to dashboard with error param
      const url = new URL("/", req.url)
      url.searchParams.set("error", "forbidden")
      return NextResponse.redirect(url)
    }
  }

  return NextResponse.next()
})

export const config = {
  matcher: [
    // Match all routes except static files and Next.js internals
    "/((?!_next/static|_next/image|favicon.ico|.*\\.png$|.*\\.svg$).*)",
  ],
}
