import NextAuth from "next-auth"
import Credentials from "next-auth/providers/credentials"
import { PrismaAdapter } from "@auth/prisma-adapter"
import { db } from "@/lib/db"
import bcrypt from "bcryptjs"
import { z } from "zod"
import { UserRole } from "@/types/enums"

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
})

const rateLimitMap = new Map<string, { count: number; lastAttempt: number }>()

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db),
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },

  callbacks: {
    // Inject role + restaurantId into the JWT on sign-in
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.role = (user as { role: UserRole }).role
        token.restaurantId = (user as { restaurantId: string | null }).restaurantId
      }
      return token
    },

    // Expose JWT claims on the session object (available in server components)
    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id as string
        session.user.role = token.role as UserRole
        session.user.restaurantId = token.restaurantId as string | null
      }
      return session
    },
  },

  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email:    { label: "Email",    type: "email"    },
        password: { label: "Password", type: "password" },
      },

      async authorize(credentials, req) {
        // Basic in-memory rate limiting for brute-force protection
        const ip = req?.headers?.get("x-forwarded-for") ?? "unknown_ip"
        const now = Date.now()
        const userAttempts = rateLimitMap.get(ip) ?? { count: 0, lastAttempt: now }
        
        if (now - userAttempts.lastAttempt > 60_000) {
          userAttempts.count = 1
        } else {
          userAttempts.count += 1
        }
        userAttempts.lastAttempt = now
        rateLimitMap.set(ip, userAttempts)

        if (userAttempts.count > 5) {
          throw new Error("Too many login attempts. Please try again later.")
        }

        const parsed = credentialsSchema.safeParse(credentials)
        if (!parsed.success) return null

        const user = await db.user.findUnique({
          where: { email: parsed.data.email },
          select: {
            id: true, name: true, email: true, image: true,
            password: true, role: true, restaurantId: true,
          },
        })

        if (!user?.password) {
          // Prevent timing attacks by hashing a dummy password
          await bcrypt.compare(parsed.data.password, "$2a$12$dummyhashdummyhashdummyhashdummyhashdummyhash")
          return null
        }

        const valid = await bcrypt.compare(parsed.data.password, user.password)
        if (!valid) return null

        // Strip password before returning — never serialized into token
        const { password: _, role, ...safeUser } = user
        return { ...safeUser, role: role as UserRole }
      },
    }),
  ],
})
