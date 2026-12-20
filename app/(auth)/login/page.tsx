"use client"

import { useState } from "react"
import { signIn }   from "next-auth/react"
import { useRouter, useSearchParams } from "next/navigation"
import { useForm }  from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { UtensilsIcon, AlertCircleIcon, Loader2Icon, KeyRoundIcon } from "lucide-react"
import { Button }   from "@/components/ui/button"
import { Input }    from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"

const schema = z.object({
  email:    z.string().email("Неверный формат email"),
  password: z.string().min(6, "Пароль должен содержать минимум 6 символов"),
})

type FormValues = z.infer<typeof schema>

// Demo account credentials for portfolio reviewers
const DEMO_ACCOUNTS = [
  { label: "Владелец",   email: "owner@sonderhouse.com",   role: "Полный доступ" },
  { label: "Менеджер", email: "manager@sonderhouse.com", role: "Управление" },
  { label: "Повар", email: "kitchen@sonderhouse.com", role: "Только кухня" },
  { label: "Официант", email: "cashier@sonderhouse.com", role: "Только заказы" },
]

export default function LoginPage() {
  const router       = useRouter()
  const searchParams = useSearchParams()
  const callbackUrl  = searchParams.get("callbackUrl") ?? "/"
  const [error, setError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  async function onSubmit(values: FormValues) {
    setError(null)
    const result = await signIn("credentials", {
      email:    values.email,
      password: values.password,
      redirect: false,
    })

    if (result?.error) {
      setError("Неверный email или пароль")
      return
    }

    router.push(callbackUrl)
    router.refresh()
  }

  function fillDemo(email: string) {
    setValue("email", email)
    setValue("password", "demo1234")
  }

  return (
    <div className="flex flex-col gap-6 px-4">
      {/* Brand */}
      <div className="flex flex-col items-center gap-2 text-center">
        <div className="flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
          <UtensilsIcon className="size-6" />
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">RestaurantOS</h1>
        <p className="text-sm text-muted-foreground mt-1">Войдите в свой аккаунт</p>
      </div>

      {/* Login Card */}
      <Card className="premium-shadow">
        <CardHeader className="pb-4">
          <CardTitle className="text-2xl font-semibold tracking-tight text-center">Вход</CardTitle>
          <CardDescription className="text-center">Используйте email и пароль вашей учётной записи</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@restaurant.com"
                  autoComplete="email"
                  {...register("email")}
                />
                {errors.email && (
                  <p className="text-xs text-destructive">{errors.email.message}</p>
                )}
              </Field>

              <Field>
                <FieldLabel htmlFor="password">Пароль</FieldLabel>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  {...register("password")}
                />
                {errors.password && (
                  <p className="text-xs text-destructive">{errors.password.message}</p>
                )}
              </Field>
            </FieldGroup>

            {error && (
              <div className="flex items-center gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                <AlertCircleIcon className="size-4 shrink-0" />
                <p>{error}</p>
              </div>
            )}

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2Icon className="mr-2 size-4 animate-spin" />
                  Вход...
                </>
              ) : (
                "Войти"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Demo helper */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <div className="h-px flex-1 bg-border" />
          <span className="flex items-center gap-1.5 uppercase text-xs font-medium">
            <KeyRoundIcon className="size-3" />
            Демонстрационный доступ
          </span>
          <div className="h-px flex-1 bg-border" />
        </div>
        
        <div className="grid grid-cols-2 gap-2">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              onClick={() => fillDemo(acc.email)}
              className="flex flex-col items-start gap-1 rounded-[var(--radius-card)] border bg-card/50 p-3 text-left text-sm transition-all duration-300 hover:border-primary/50 hover:shadow-md hover:-translate-y-0.5"
            >
              <span className="font-medium text-foreground">{acc.label}</span>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">{acc.role}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
