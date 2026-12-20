import { Analytics } from "@vercel/analytics/next"
import type { Metadata, Viewport } from "next"
import { Inter, Roboto_Mono } from "next/font/google"
import { Toaster } from "@/components/ui/sonner"
import { TRPCProvider } from "@/app/providers"
import { SessionProvider } from "next-auth/react"
import { auth } from "@/lib/auth"
import "./globals.css"

const inter = Inter({ subsets: ["latin", "cyrillic"], variable: "--font-inter" })
const robotoMono = Roboto_Mono({ subsets: ["latin", "cyrillic"], variable: "--font-roboto-mono" })

export const metadata: Metadata = {
  title: "RestaurantOS — Управление рестораном",
  description: "Операции, склад, персонал, финансы и обслуживание ресторана в единой системе.",
}

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f7f5" },
    { media: "(prefers-color-scheme: dark)",  color: "#111210" },
  ],
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Fetch session server-side — passed to SessionProvider to avoid waterfall
  const session = await auth()

  return (
    <html lang="ru" className="bg-background" suppressHydrationWarning>
      <body className={`${inter.variable} ${robotoMono.variable} font-sans antialiased`}>
        <SessionProvider session={session}>
          <TRPCProvider>
            {children}
            <Toaster position="bottom-right" />
            {process.env.NODE_ENV === "production" && <Analytics />}
          </TRPCProvider>
        </SessionProvider>
      </body>
    </html>
  )
}
