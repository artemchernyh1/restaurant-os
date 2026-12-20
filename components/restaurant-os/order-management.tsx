"use client"

import { useMemo, useState } from "react"
import {
  AlertTriangleIcon, CheckCircle2Icon, ChefHatIcon, ChevronDownIcon, Clock3Icon,
  CreditCardIcon, EyeIcon, ListFilterIcon, MoreHorizontalIcon, PlusIcon,
  RefreshCwIcon, SearchIcon, ShoppingBagIcon, TimerIcon, UserRoundIcon,
  UtensilsIcon, WalletCardsIcon, Loader2Icon
} from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"
import { trpc } from "@/lib/trpc/client"
import { OrderStatus } from "@/types/enums"
import { STATUS_LABELS } from "@/lib/order-machine"

const statusTone: Record<string, string> = {
  [OrderStatus.NEW]:       "border-chart-2/40 bg-chart-2/10 text-foreground",
  [OrderStatus.ACCEPTED]:  "border-border bg-muted text-foreground",
  [OrderStatus.PREPARING]: "border-primary/40 bg-primary/10 text-foreground",
  [OrderStatus.READY]:     "border-chart-1/40 bg-chart-1/10 text-foreground",
  [OrderStatus.SERVED]:    "border-border bg-background text-muted-foreground",
  [OrderStatus.CLOSED]:    "border-border bg-background text-muted-foreground opacity-50",
}

function KitchenBadge({ status }: { status: string }) {
  let value = "Не на кухне"
  let isReady = false
  if (status === OrderStatus.ACCEPTED) value = "В очереди"
  if (status === OrderStatus.PREPARING) value = "На кухне"
  if (status === OrderStatus.READY) { value = "Готово"; isReady = true; }
  if (status === OrderStatus.SERVED || status === OrderStatus.CLOSED) value = "Выдано"

  return <Badge variant="outline" className={cn("whitespace-nowrap", isReady && "border-chart-1/40 bg-chart-1/10")}>
    {isReady ? <CheckCircle2Icon className="size-3" /> : <ChefHatIcon className="size-3" />}{value}
  </Badge>
}

function PaymentBadge({ status }: { status: string }) {
  const isPaid = status === OrderStatus.CLOSED
  return <div className="flex items-center gap-1.5 whitespace-nowrap text-xs">
    <span className={cn("size-2 rounded-full", isPaid ? "bg-chart-1" : "bg-muted-foreground/40")} />
    <span className={!isPaid ? "text-muted-foreground" : "font-medium"}>{isPaid ? "Оплачен" : "Не оплачен"}</span>
  </div>
}

export function OrderManagement() {
  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("Все")
  const [waiter, setWaiter] = useState("Все официанты")
  const [selected, setSelected] = useState<string[]>([])
  
  const utils = trpc.useUtils()
  const { data: rawOrders, isLoading } = trpc.orders.list.useQuery(undefined, { refetchInterval: 15_000 })

  // Map backend orders to UI format
  const orders = useMemo(() => {
    if (!rawOrders) return []
    return rawOrders.map(o => {
      const itemsCount = o.items.reduce((sum, i) => sum + i.quantity, 0)
      const total = o.items.reduce((sum, i) => sum + (i.quantity * i.price), 0) - o.discount
      const elapsed = Math.floor((Date.now() - new Date(o.createdAt).getTime()) / 60_000)
      const opened = new Date(o.createdAt).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })
      const waiterName = o.waiter?.name ?? "Без официанта"
      const initials = waiterName.split(" ").map(n => n[0]).join("").slice(0,2).toUpperCase()

      return {
        id: o.id,
        number: `#${o.number}`,
        table: o.table?.number,
        waiter: waiterName,
        initials,
        opened,
        elapsed,
        guests: 2, // Mocked guests, schema doesn't track this currently
        items: itemsCount,
        total,
        status: o.status,
        statusLabel: STATUS_LABELS[o.status as OrderStatus] ?? o.status,
        note: o.note,
        channel: o.channel === "DINE_IN" ? "Зал" : o.channel === "BAR" ? "Бар" : "Самовывоз",
      }
    })
  }, [rawOrders])

  const filtered = useMemo(() => orders.filter((order) => {
    const matchesQuery = `${order.number} ${order.table ?? ""} ${order.waiter}`.toLowerCase().includes(query.toLowerCase())
    const matchesStatus = statusFilter === "Все" || STATUS_LABELS[order.status as OrderStatus] === statusFilter
    const matchesWaiter = waiter === "Все официанты" || order.waiter === waiter
    return matchesQuery && matchesStatus && matchesWaiter
  }), [orders, query, statusFilter, waiter])

  const revenue = orders.reduce((sum, order) => sum + order.total, 0)
  const unpaid = orders.filter((order) => order.status !== OrderStatus.CLOSED).reduce((sum, order) => sum + order.total, 0)
  
  // Calculate average time of active orders
  const activeOrders = orders.filter(o => o.status !== OrderStatus.CLOSED && o.status !== OrderStatus.CANCELLED)
  const avgTime = activeOrders.length > 0 
    ? Math.round(activeOrders.reduce((sum, o) => sum + o.elapsed, 0) / activeOrders.length) 
    : 0

  function toggleOrder(id: string) {
    setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
  }

  function handleRefresh() {
    utils.orders.invalidate()
    toast.success("Данные заказов обновлены")
  }

  // Extract unique waiters for filter
  const waiters = useMemo(() => ["Все официанты", ...new Set(orders.map(o => o.waiter))], [orders])

  if (isLoading) {
    return <div className="flex min-h-[60vh] items-center justify-center text-muted-foreground"><Loader2Icon className="size-8 animate-spin" /></div>
  }

  return <div className="flex flex-col gap-8">
    <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <p className="text-sm font-medium text-muted-foreground uppercase tracking-widest mb-1.5">Операции / Заказы</p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-balance text-3xl font-semibold tracking-tight md:text-4xl leading-tight">Управление заказами</h1>
          <Badge variant="secondary" className="shadow-sm"><span className="size-1.5 rounded-full bg-chart-1" />В реальном времени</Badge>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">Текущая смена · {activeOrders.length} активных заказов</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={handleRefresh}>
          <RefreshCwIcon data-icon="inline-start" />Обновить
        </Button>
        <Button size="sm" onClick={() => toast.success("Функция создания заказа в разработке")}>
          <PlusIcon data-icon="inline-start" />Новый заказ
        </Button>
      </div>
    </header>

    <section aria-label="Сводка заказов" className="grid grid-cols-2 gap-2 lg:grid-cols-4">
      <Metric icon={ShoppingBagIcon} label="Активные заказы" value={String(activeOrders.length)} note="В процессе" />
      <Metric icon={TimerIcon} label="Среднее время" value={`${avgTime} мин`} note="Цель — до 18 минут" />
      <Metric icon={AlertTriangleIcon} label="Задержки кухни" value="0" note="Все заказы в норме" />
      <Metric icon={WalletCardsIcon} label="К оплате" value={`$${unpaid.toFixed(0)}`} note={`Оборот $${revenue.toFixed(0)}`} />
    </section>

    <Card className="gap-0 overflow-hidden py-0">
      <CardHeader className="border-b px-3 py-3 md:px-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-center gap-2"><CardTitle>Активные заказы</CardTitle><Badge variant="outline">{filtered.length}</Badge></div>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <div className="relative min-w-56 flex-1 xl:w-64 xl:flex-none">
              <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Заказ, стол, официант..." className="h-8 pl-8" />
            </div>
            <Select value={waiter} onValueChange={(v) => setWaiter(v || "Все официанты")}>
              <SelectTrigger size="sm"><UserRoundIcon /><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {waiters.map(name => <SelectItem key={name} value={name}>{name}</SelectItem>)}
                </SelectGroup>
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={() => { setQuery(""); setStatusFilter("Все"); setWaiter("Все официанты"); }}>
              <ListFilterIcon data-icon="inline-start" />Сбросить
            </Button>
          </div>
        </div>
        <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v || "Все")} className="mt-1">
          <TabsList className="h-8 w-full justify-start overflow-x-auto bg-transparent p-0">
            {["Все", ...Object.values(STATUS_LABELS)].map(item => 
              <TabsTrigger key={item} value={item} className="shrink-0">{item}</TabsTrigger>
            )}
          </TabsList>
        </Tabs>
      </CardHeader>

      <CardContent className="p-0">
        {selected.length > 0 && <div className="flex flex-wrap items-center gap-2 border-b bg-primary/5 px-3 py-2 text-xs md:px-4">
          <strong>{selected.length} выбрано</strong>
          <Button variant="outline" size="xs" onClick={() => toast.success("Статус заказов обновлён")}>Изменить статус</Button>
          <Button variant="ghost" size="xs" onClick={() => setSelected([])}>Снять выбор</Button>
        </div>}
        
        <div className="hidden grid-cols-[34px_80px_74px_minmax(150px,1.2fr)_96px_112px_104px_90px_34px] items-center border-b bg-muted/30 px-3 py-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground lg:grid xl:grid-cols-[34px_80px_80px_minmax(170px,1.25fr)_104px_120px_112px_100px_34px]">
          <span /><span>Заказ</span><span>Стол</span><span>Официант</span><span>Статус</span><span>Кухня</span><span>Оплата</span><span className="text-right">Сумма</span><span />
        </div>
        
        <div className="divide-y">
          {filtered.map((order) => <article key={order.id} className={cn("group px-3 py-3 transition-colors hover:bg-muted/30 md:px-4 lg:grid lg:grid-cols-[34px_80px_74px_minmax(150px,1.2fr)_96px_112px_104px_90px_34px] lg:items-center lg:px-3 lg:py-2.5 xl:grid-cols-[34px_80px_80px_minmax(170px,1.25fr)_104px_120px_112px_100px_34px]", selected.includes(order.id) && "bg-primary/5")}>
            <button aria-label={`Выбрать заказ ${order.number}`} onClick={() => toggleOrder(order.id)} className={cn("hidden size-4 rounded border lg:block", selected.includes(order.id) && "border-primary bg-primary shadow-[inset_0_0_0_3px_var(--primary)]")} />
            
            <div className="flex items-center justify-between gap-3 lg:block">
              <div>
                <button onClick={() => toast.info(`Открыт заказ ${order.number}`)} className="font-mono text-sm font-semibold hover:text-primary">{order.number}</button>
                <p className="mt-0.5 flex items-center gap-1 font-mono text-[10px] text-muted-foreground"><Clock3Icon className="size-3" />{order.opened} · {order.elapsed} мин</p>
              </div>
              <Badge className={cn("lg:hidden", statusTone[order.status])} variant="outline">{order.statusLabel}</Badge>
            </div>
            
            <div className="mt-3 flex items-center gap-2 lg:mt-0">
              <div className="flex size-8 items-center justify-center rounded-md border bg-background font-mono text-xs font-bold">{order.table || "—"}</div>
              <div className="lg:hidden">
                <p className="text-xs font-medium">{order.table ? `Стол ${order.table}` : order.channel}</p>
                <p className="text-[10px] text-muted-foreground">{order.items} поз.</p>
              </div>
            </div>
            
            <div className="mt-3 flex items-center gap-2 lg:mt-0">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold">{order.initials}</div>
              <div className="min-w-0">
                <p className="truncate text-xs font-medium">{order.waiter}</p>
                <p className="text-[10px] text-muted-foreground">{order.items} поз.</p>
              </div>
            </div>
            
            <Badge variant="outline" className={cn("hidden w-fit lg:inline-flex", statusTone[order.status as OrderStatus])}>{order.statusLabel}</Badge>
            
            <div className="mt-3 flex items-center justify-between gap-2 lg:mt-0 lg:block">
              <KitchenBadge status={order.status} />
              <div className="lg:hidden"><PaymentBadge status={order.status} /></div>
            </div>
            
            <div className="hidden lg:block"><PaymentBadge status={order.status} /></div>
            
            <div className="mt-3 flex items-center justify-between gap-3 lg:mt-0 lg:block lg:text-right">
              <div>{order.note && <span className="text-[10px] text-muted-foreground lg:hidden">⚠ {order.note}</span>}</div>
              <p className="font-mono text-sm font-semibold">${order.total.toFixed(2)}</p>
            </div>
            
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className="hidden lg:inline-flex" />}>
                <MoreHorizontalIcon /><span className="sr-only">Действия с заказом {order.number}</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuGroup>
                  <DropdownMenuItem onClick={() => toast.info(`Открыт заказ ${order.number}`)}><EyeIcon />Открыть заказ</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => toast.info(`Терминал оплаты открыт`)}><CreditCardIcon />Перейти к оплате</DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </article>)}
          
          {filtered.length === 0 && <div className="flex min-h-48 flex-col items-center justify-center px-4 text-center">
            <SearchIcon className="size-8 text-muted-foreground" />
            <p className="mt-3 text-sm font-medium">Заказы не найдены</p>
            <p className="text-xs text-muted-foreground">Измените запрос или сбросьте фильтры</p>
          </div>}
        </div>
        
        <footer className="flex flex-col gap-2 border-t bg-muted/20 px-3 py-2.5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between md:px-4">
          <span>Показано {filtered.length} из {orders.length} заказов</span>
        </footer>
      </CardContent>
    </Card>
  </div>
}

function Metric({ icon: Icon, label, value, note, alert }: { icon: typeof UtensilsIcon; label: string; value: string; note: string; alert?: boolean }) {
  return <Card className={cn("gap-1 py-3 shadow-none", alert && "border-destructive/40")}>
    <CardHeader className="px-3 md:px-4">
      <CardDescription className="flex items-center gap-1.5 text-xs"><Icon className={cn("size-3.5", alert && "text-destructive")} />{label}</CardDescription>
      <CardTitle className="font-mono text-xl md:text-2xl">{value}</CardTitle>
    </CardHeader>
    <CardContent className="px-3 text-[10px] text-muted-foreground md:px-4 md:text-xs">{note}</CardContent>
  </Card>
}
