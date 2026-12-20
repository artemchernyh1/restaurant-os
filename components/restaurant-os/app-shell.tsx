"use client"

import { useState } from "react"
import { useSession, signOut } from "next-auth/react"
import {
  BellIcon, BookOpenIcon, BoxesIcon, Building2Icon, ChevronDownIcon,
  CircleDollarSignIcon, ClipboardListIcon, CreditCardIcon, LayoutDashboardIcon,
  LogOutIcon, MapIcon, MenuIcon, MoonIcon, PackageSearchIcon, SearchIcon, SettingsIcon,
  ShoppingCartIcon, SunIcon, TruckIcon, UserRoundIcon, UsersIcon, UtensilsIcon,
  ChefHatIcon,
} from "lucide-react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import { OperationsDashboard } from "./operations-dashboard"
import { trpc } from "@/lib/trpc/client"
import { usePermissions } from "@/hooks/use-permissions"
import { ROLE_LABELS, ROLE_BADGE_STYLES } from "@/lib/permissions"
import { UserRole } from "@/types/enums"
import { useKitchenSSE, filterStockAlerts } from "@/hooks/use-sse"

const navigation = [
  { label: "Рабочее пространство", items: [
    { label: "Обзор",       icon: LayoutDashboardIcon },
    { label: "Заказы",      icon: ShoppingCartIcon, count: "" },
    { label: "Зал и столы", icon: MapIcon },
    { label: "Бронирования",icon: BookOpenIcon },
    { label: "Кухня",       icon: ChefHatIcon },
  ]},
  { label: "Операции", items: [
    { label: "Склад",          icon: BoxesIcon, count: "" },
    { label: "Закупки",        icon: TruckIcon },
    { label: "Меню и рецепты", icon: UtensilsIcon },
    { label: "Команда и смены",icon: UsersIcon },
  ]},
  { label: "Финансы", items: [
    { label: "Аналитика", icon: CircleDollarSignIcon },
    { label: "Расходы",   icon: CreditCardIcon },
    { label: "Отчёты",    icon: ClipboardListIcon },
  ]},
]

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <UtensilsIcon className="size-4" />
      </div>
      <div className="leading-tight">
        <p className="text-base font-semibold tracking-tight">RestaurantOS</p>
        <p className="text-xs text-muted-foreground">Управление рестораном</p>
      </div>
    </div>
  )
}

function Navigation({ active, onSelect, activeOrderCount, lowStockCount }: {
  active: string
  onSelect: (value: string) => void
  activeOrderCount: number
  lowStockCount: number
}) {
  const counts: Record<string, string> = {
    "Заказы": activeOrderCount > 0 ? String(activeOrderCount) : "",
    "Склад":  lowStockCount   > 0 ? String(lowStockCount)   : "",
  }

  return (
    <nav aria-label="Main navigation" className="flex flex-1 flex-col gap-6 overflow-y-auto px-4 py-6">
      {navigation.map((group) => (
        <div key={group.label} className="flex flex-col gap-1">
          <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground/80">
            {group.label}
          </p>
          {group.items.map((item) => (
            <button
              key={item.label}
              onClick={() => onSelect(item.label)}
              className={cn(
                "group flex h-9 w-full items-center gap-2.5 rounded-[var(--radius-button)] px-2.5 text-sm transition-all duration-200 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                active === item.label && "bg-sidebar-accent font-medium text-sidebar-accent-foreground dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] shadow-sm"
              )}
            >
              <item.icon className="size-4 text-muted-foreground" />
              <span className="flex-1 text-left">{item.label}</span>
              {counts[item.label] && (
                <Badge variant="secondary" className="h-5 min-w-5 px-1.5 text-[10px]">
                  {counts[item.label]}
                </Badge>
              )}
            </button>
          ))}
        </div>
      ))}
    </nav>
  )
}

export function RestaurantAppShell() {
  const [active, setActive] = useState("Аналитика")
  const [theme, setTheme]   = useState<"light" | "dark">("dark")
  const [mobileOpen, setMobileOpen] = useState(false)
  const [stockAlerts, setStockAlerts] = useState<string[]>([])

  const { data: session } = useSession()
  const permissions       = usePermissions()

  // Live counts for nav badges
  const { data: meData }     = trpc.kitchen.me.useQuery()
  const { data: activeOrders } = trpc.orders.list.useQuery(undefined, { refetchInterval: 15_000 })
  const { data: lowStock }     = trpc.inventory.lowStockAlerts.useQuery(undefined, {
    enabled: permissions.canSeeInventory,
    refetchInterval: 60_000,
  })

  // SSE for low-stock toasts in nav
  useKitchenSSE({
    enabled: permissions.canSeeKitchen,
    onEvent: (event) => {
      if (event.type === "LOW_STOCK" && event.ingredientName) {
        setStockAlerts((prev) => [event.ingredientName!, ...prev].slice(0, 5))
      }
    },
  })

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark"
    setTheme(next)
    document.documentElement.classList.toggle("dark",  next === "dark")
    document.documentElement.classList.toggle("light", next === "light")
  }

  function selectNav(value: string) {
    setActive(value)
    setMobileOpen(false)
  }

  const userInitials = session?.user?.name
    ? session.user.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : "??"

  const restaurantName    = meData?.restaurant?.name    ?? "Загрузка..."
  const restaurantAddress = meData?.restaurant?.address ?? ""
  const userRole          = session?.user?.role as UserRole | undefined
  const roleLabel         = userRole ? ROLE_LABELS[userRole] : ""

  const allNotifications = [
    ...stockAlerts.map((name) => `Мало на складе: ${name}`),
    activeOrders && activeOrders.length > 0
      ? `${activeOrders.length} активных заказов`
      : null,
  ].filter(Boolean) as string[]

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* ─── Sidebar ─── */}
      <aside className="hidden w-56 shrink-0 flex-col border-r bg-sidebar text-sidebar-foreground md:flex">
        <div className="flex h-16 items-center border-b px-4"><Brand /></div>

        {/* Restaurant selector */}
        <div className="px-3 pt-3">
          <button className="flex h-10 w-full items-center gap-2 rounded-lg border bg-background px-2.5 text-left shadow-xs">
            <div className="flex size-6 items-center justify-center rounded-md bg-primary/10 text-primary">
              <Building2Icon className="size-3.5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium">{restaurantName}</p>
              <p className="truncate text-[10px] text-muted-foreground">{restaurantAddress}</p>
            </div>
            <ChevronDownIcon className="size-3.5 text-muted-foreground" />
          </button>
        </div>

        <Navigation
          active={active}
          onSelect={selectNav}
          activeOrderCount={activeOrders?.length ?? 0}
          lowStockCount={lowStock?.length ?? 0}
        />

        <div className="border-t p-3">
          <button
            onClick={() => setActive("Настройки")}
            className="flex h-8 w-full items-center gap-2 rounded-md px-2 text-sm hover:bg-sidebar-accent"
          >
            <SettingsIcon className="size-4 text-muted-foreground" />
            Настройки
          </button>
        </div>
      </aside>

      {/* ─── Main Area ─── */}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur md:px-6">
          {/* Mobile nav */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger render={<Button variant="outline" size="icon-sm" className="md:hidden" />}>
              <MenuIcon /><span className="sr-only">Открыть навигацию</span>
            </SheetTrigger>
            <SheetContent side="left" className="flex w-72 flex-col p-0">
              <SheetHeader className="flex h-16 justify-center border-b px-4">
                <SheetTitle className="sr-only">Главная навигация</SheetTitle>
                <Brand />
              </SheetHeader>
              <Navigation
                active={active}
                onSelect={selectNav}
                activeOrderCount={activeOrders?.length ?? 0}
                lowStockCount={lowStock?.length ?? 0}
              />
            </SheetContent>
          </Sheet>

          {/* Search */}
          <div className="relative hidden max-w-md flex-1 md:block">
            <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Поиск в RestaurantOS" placeholder="Заказы, продукты, поставщики..." className="h-8 pl-8 pr-14" />
            <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border bg-muted px-1.5 font-mono text-[10px] text-muted-foreground">⌘ K</kbd>
          </div>

          <div className="ml-auto flex items-center gap-1.5">
            <Button variant="ghost" size="icon-sm" className="md:hidden">
              <SearchIcon /><span className="sr-only">Поиск</span>
            </Button>

            <Button variant="ghost" size="icon-sm" onClick={toggleTheme}>
              {theme === "dark" ? <SunIcon /> : <MoonIcon />}
              <span className="sr-only">Сменить тему</span>
            </Button>

            {/* Notifications */}
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className="relative" />}>
                <BellIcon />
                {allNotifications.length > 0 && (
                  <span className="absolute right-1 top-1 size-1.5 rounded-full bg-primary" />
                )}
                <span className="sr-only">Уведомления</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-80">
                <DropdownMenuLabel>Уведомления</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  {allNotifications.length === 0 ? (
                    <DropdownMenuItem className="text-muted-foreground">
                      Нет новых уведомлений
                    </DropdownMenuItem>
                  ) : (
                    allNotifications.map((note) => (
                      <DropdownMenuItem key={note} className="items-start py-2">
                        <div className="mt-1 size-1.5 shrink-0 rounded-full bg-primary" />
                        <span className="text-xs leading-relaxed">{note}</span>
                      </DropdownMenuItem>
                    ))
                  )}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>

            <Separator orientation="vertical" className="mx-1 h-6" />

            {/* User menu */}
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="ghost" className="h-9 gap-2 px-1.5" />}>
                <Avatar className="size-7">
                  <AvatarFallback>{userInitials}</AvatarFallback>
                </Avatar>
                <span className="hidden text-sm font-medium sm:inline">
                  {session?.user?.name ?? "Загрузка..."}
                </span>
                <ChevronDownIcon className="hidden size-3.5 text-muted-foreground sm:block" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <div className="flex flex-col gap-0.5">
                    <span>{session?.user?.name}</span>
                    {userRole && (
                      <Badge
                        variant="outline"
                        className={cn("w-fit text-[10px]", ROLE_BADGE_STYLES[userRole])}
                      >
                        {roleLabel}
                      </Badge>
                    )}
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem><UserRoundIcon />Профиль</DropdownMenuItem>
                  <DropdownMenuItem><SettingsIcon />Параметры</DropdownMenuItem>
                  <DropdownMenuItem><PackageSearchIcon />Журнал аудита</DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem onClick={() => signOut({ callbackUrl: "/login" })}>
                    <LogOutIcon />Выйти
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1600px] p-4 md:p-6 lg:p-8">
          <OperationsDashboard activeView={active} />
        </main>
      </div>
    </div>
  )
}
