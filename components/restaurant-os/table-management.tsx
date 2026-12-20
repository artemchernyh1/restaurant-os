"use client"

import { useMemo, useState } from "react"
import { CalendarClockIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon, Clock3Icon, MapIcon, PlusIcon, RefreshCwIcon, SearchIcon, SparklesIcon, UserRoundIcon, UsersIcon, UtensilsIcon, Loader2Icon } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"
import { trpc } from "@/lib/trpc/client"
import { OrderStatus } from "@/types/enums"

type Status = "Свободен" | "Занят" | "Забронирован" | "Уборка"

// Visual map layout mapping table numbers to UI coordinates
const TABLE_LAYOUT = [
  { number: 1, seats: 2, zone: "У окна", x: "6%", y: "12%", shape: "round" },
  { number: 2, seats: 4, zone: "Основной зал", x: "25%", y: "10%", shape: "square" },
  { number: 3, seats: 4, zone: "Основной зал", x: "48%", y: "10%", shape: "square" },
  { number: 4, seats: 6, zone: "Основной зал", x: "70%", y: "10%", shape: "wide" },
  { number: 5, seats: 2, zone: "У окна", x: "8%", y: "45%", shape: "round" },
  { number: 6, seats: 4, zone: "Основной зал", x: "29%", y: "42%", shape: "square" },
  { number: 7, seats: 4, zone: "Основной зал", x: "51%", y: "42%", shape: "square" },
  { number: 8, seats: 8, zone: "Банкетный зал", x: "72%", y: "42%", shape: "wide" },
  { number: 9, seats: 2, zone: "У окна", x: "7%", y: "74%", shape: "round" },
  { number: 10, seats: 2, zone: "Бар", x: "27%", y: "74%", shape: "round" },
  { number: 11, seats: 4, zone: "Бар", x: "48%", y: "73%", shape: "square" },
  { number: 12, seats: 6, zone: "Основной зал", x: "70%", y: "72%", shape: "wide" },
  { number: 14, seats: 4, zone: "Основной зал", x: "88%", y: "10%", shape: "square" },
  { number: 18, seats: 6, zone: "Основной зал", x: "88%", y: "42%", shape: "wide" },
  { number: 21, seats: 6, zone: "Основной зал", x: "88%", y: "72%", shape: "wide" },
]

// Mock reservations for demo purposes
const reservations = [
  { time: "19:45", guest: "Анна Петрова", party: 2, table: "Ожидает", status: "Прибыл" },
  { time: "20:00", guest: "Артём Волков", party: 4, table: "Стол 3", status: "Подтверждено" },
  { time: "20:15", guest: "Илья Мельников", party: 8, table: "Стол 8", status: "Подтверждено" },
  { time: "20:30", guest: "Елена Соколова", party: 4, table: "Стол 11", status: "Подтверждено" },
]

const statusStyle: Record<Status, string> = {
  "Свободен": "border-border bg-card hover:border-primary/60",
  "Занят": "border-primary/50 bg-primary/10",
  "Забронирован": "border-chart-1/50 bg-chart-1/10",
  "Уборка": "border-chart-2/50 bg-muted",
}

export function TableManagement() {
  const [selectedNum, setSelectedNum] = useState(2)
  const [zone, setZone] = useState("Все зоны")
  const [filter, setFilter] = useState("Все")
  const [query, setQuery] = useState("")

  const utils = trpc.useUtils()
  const { data: activeOrders, isLoading } = trpc.orders.list.useQuery(undefined, { refetchInterval: 15_000 })
  const { data: me } = trpc.kitchen.me.useQuery()

  // Merge map layout with live orders data
  const tables = useMemo(() => {
    return TABLE_LAYOUT.map(layout => {
      // Find if there's an active order for this table
      const order = activeOrders?.find(o => 
        o.table?.number === layout.number && 
        o.status !== OrderStatus.CLOSED && 
        o.status !== OrderStatus.CANCELLED
      )

      let status: Status = "Свободен"
      let waiter, since
      
      if (order) {
        status = "Занят"
        waiter = order.waiter?.name?.split(" ")[0]
        since = new Date(order.createdAt).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })
      } else if (reservations.some(r => r.table === `Стол ${layout.number}`)) {
        status = "Забронирован"
      }

      return {
        ...layout,
        status,
        waiter,
        since,
      }
    })
  }, [activeOrders])

  const selected = tables.find((table) => table.number === selectedNum) ?? tables[0]
  const visibleTables = useMemo(() => tables.filter((table) => (zone === "Все зоны" || table.zone === zone) && (filter === "Все" || table.status === filter)), [tables, filter, zone])
  
  const filteredReservations = reservations.filter((item) => item.guest.toLowerCase().includes(query.toLowerCase()))
  const occupiedCount = tables.filter((table) => table.status === "Занят").length
  const reservedCount = tables.filter((table) => table.status === "Забронирован").length
  const coversCount = tables.filter((table) => table.status === "Занят").reduce((sum, table) => sum + table.seats, 0)
  const totalSeats = tables.reduce((sum, table) => sum + table.seats, 0)

  if (isLoading) {
    return <div className="flex min-h-[60vh] items-center justify-center text-muted-foreground"><Loader2Icon className="size-8 animate-spin" /></div>
  }

  return <div className="flex flex-col gap-8">
    <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <p className="text-sm font-medium text-muted-foreground uppercase tracking-widest mb-1.5">Операции / Зал</p>
        <h1 className="text-balance text-3xl font-semibold tracking-tight md:text-4xl leading-tight">Управление столами</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{me?.restaurant?.name ?? "Ресторан"} · Данные обновляются в реальном времени</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => { utils.orders.invalidate(); toast.success("План зала обновлён") }}>
          <RefreshCwIcon data-icon="inline-start" />Обновить
        </Button>
        <Button size="sm" onClick={() => toast.success("Открыта форма бронирования")}>
          <PlusIcon data-icon="inline-start" />Новое бронирование
        </Button>
      </div>
    </div>

    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Metric icon={UsersIcon} label="Загрузка зала" value={`${Math.round((occupiedCount/tables.length)*100 || 0)}%`} note={`${occupiedCount} из ${tables.length} столов занято`} progress={(occupiedCount/tables.length)*100} />
      <Metric icon={UtensilsIcon} label="Гостей в зале" value={String(coversCount)} note={`${totalSeats - coversCount} мест доступно`} />
      <Metric icon={CalendarClockIcon} label="Бронирования" value={String(reservedCount)} note="Ожидают гостей" />
      <Metric icon={Clock3Icon} label="Среднее ожидание" value="8 мин" note="Цель — до 12 минут (демо)" />
    </div>

    <div className="grid min-h-0 gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="border-b px-5 py-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2"><MapIcon className="size-4" />План зала</CardTitle>
              <CardDescription>Нажмите на стол для управления</CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Select value={zone} onValueChange={(v) => setZone(v || "Все зоны")}>
                <SelectTrigger size="sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="Все зоны">Все зоны</SelectItem>
                    <SelectItem value="Основной зал">Основной зал</SelectItem>
                    <SelectItem value="У окна">У окна</SelectItem>
                    <SelectItem value="Банкетный зал">Банкетный зал</SelectItem>
                    <SelectItem value="Бар">Бар</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
              <Tabs value={filter} onValueChange={(v) => setFilter(v || "Все")}>
                <TabsList className="h-8">
                  <TabsTrigger value="Все">Все</TabsTrigger>
                  <TabsTrigger value="Свободен">Свободные</TabsTrigger>
                  <TabsTrigger value="Занят">Занятые</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-4 md:p-6">
          <div className="mb-4 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-muted-foreground">
            {(["Свободен", "Занят", "Забронирован", "Уборка"] as Status[]).map((status) => 
              <span key={status} className="flex items-center gap-1.5">
                <span className={cn("size-2 rounded-full border", statusStyle[status])} />{status}
              </span>
            )}
          </div>
          <div className="relative min-h-[510px] overflow-hidden rounded-lg border bg-muted/20 p-3">
            <div className="absolute left-3 right-3 top-1/3 border-t border-dashed"/>
            <div className="absolute bottom-1/3 left-3 right-3 border-t border-dashed"/>
            <div className="absolute bottom-3 right-3 top-3 w-14 rounded-md border bg-card/60">
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-90 whitespace-nowrap text-[10px] uppercase tracking-widest text-muted-foreground">Панорамные окна</span>
            </div>
            <div className="absolute bottom-3 left-3 top-3 w-12 rounded-md border bg-card/60">
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-90 whitespace-nowrap text-[10px] uppercase tracking-widest text-muted-foreground">Бар</span>
            </div>
            {visibleTables.map((table) => 
              <button 
                key={table.number} 
                onClick={() => setSelectedNum(table.number)} 
                style={{ left: table.x, top: table.y }} 
                className={cn(
                  "absolute flex h-24 w-24 flex-col items-center justify-center rounded-xl border text-center shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring md:h-25", 
                  table.shape === "round" && "rounded-full", 
                  table.shape === "wide" && "w-32", 
                  statusStyle[table.status], 
                  selectedNum === table.number && "ring-2 ring-primary ring-offset-2 ring-offset-background"
                )}
              >
                <span className="font-mono text-lg font-semibold">{table.number}</span>
                <span className="text-[10px] text-muted-foreground">{table.seats} места</span>
                {table.waiter && <span className="mt-1 max-w-[88%] truncate text-[10px] font-medium">{table.waiter}</span>}
              </button>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardDescription>Выбранный стол</CardDescription>
                <CardTitle className="mt-1 font-mono text-2xl">Стол {selected.number}</CardTitle>
              </div>
              <Badge variant={selected.status === "Занят" ? "default" : selected.status === "Свободен" ? "secondary" : "outline"}>{selected.status}</Badge>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-2">
              <Info label="Вместимость" value={`${selected.seats} гостя`} />
              <Info label="Зона" value={selected.zone} />
              <Info label="Официант" value={selected.waiter ?? "—"} />
              <Info label={selected.since ? "Время посадки" : "Следующее событие"} value={selected.since ?? "—"} />
            </div>
            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">Официант (назначить)</p>
              <Select defaultValue={selected.waiter ?? "Не назначен"}>
                <SelectTrigger className="w-full"><UserRoundIcon /><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {["Не назначен", "Майя", "Даниил", "София", "Алексей"].map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => toast.success(`Статус стола ${selected.number} изменён`)}><SparklesIcon data-icon="inline-start" />Статус</Button>
              <Button onClick={() => toast.success(`Открыт заказ стола ${selected.number}`)}><UtensilsIcon data-icon="inline-start" />Открыть заказ</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div><CardTitle>Лист ожидания</CardTitle><CardDescription>3 компании · 9 гостей</CardDescription></div>
              <Button variant="ghost" size="icon-sm"><ChevronRightIcon/><span className="sr-only">Открыть лист ожидания</span></Button>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {[["Семья Ивановых", "4 гостя", "12 мин"], ["Мария Громова", "2 гостя", "8 мин"], ["Олег Крылов", "3 гостя", "4 мин"]].map((item) => 
              <div key={item[0]} className="flex items-center gap-3">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">{item[0][0]}</div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{item[0]}</p>
                  <p className="text-xs text-muted-foreground">{item[1]}</p>
                </div>
                <span className="font-mono text-xs text-muted-foreground">{item[2]}</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>

    <Card className="gap-0 overflow-hidden py-0 shadow-none">
      <CardHeader className="border-b px-4 py-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><CardTitle>Ближайшие бронирования</CardTitle><CardDescription>Следующие 60 минут (Демо)</CardDescription></div>
          <div className="relative sm:w-64">
            <SearchIcon className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/>
            <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Найти гостя..." className="h-8 pl-8"/>
          </div>
        </div>
      </CardHeader>
      <CardContent className="divide-y px-0">
        {filteredReservations.map((item) => 
          <div key={item.guest} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <span className="w-12 font-mono text-sm font-semibold">{item.time}</span>
            <div className="min-w-36 flex-1">
              <p className="text-sm font-medium">{item.guest}</p>
              <p className="text-xs text-muted-foreground">{item.party} гостя</p>
            </div>
            <Badge variant="outline">{item.table}</Badge>
            <Badge variant={item.status === "Прибыл" ? "default" : "secondary"}>
              {item.status === "Прибыл" && <CheckIcon />}
              {item.status}
            </Badge>
            <div className="ml-auto flex gap-1">
              <Button variant="ghost" size="icon-sm"><ChevronLeftIcon/><span className="sr-only">Назад</span></Button>
              <Button variant="outline" size="sm" onClick={() => toast.success(`${item.guest}: стол назначен`)}>Назначить стол</Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  </div>
}

function Metric({ icon: Icon, label, value, note, progress }: { icon: typeof UsersIcon; label: string; value: string; note: string; progress?: number }) {
  return <Card className="gap-2 py-4 shadow-none">
    <CardHeader className="px-4">
      <CardDescription className="flex items-center gap-2"><Icon className="size-4" />{label}</CardDescription>
      <CardTitle className="font-mono text-2xl">{value}</CardTitle>
    </CardHeader>
    <CardContent className="flex flex-col gap-2 px-4 text-xs text-muted-foreground">
      {progress !== undefined && <Progress value={progress} className="h-1.5"/>}
      {note}
    </CardContent>
  </Card>
}

function Info({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0 rounded-md border bg-muted/30 p-2.5">
    <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
    <p className="mt-1 truncate text-xs font-medium">{value}</p>
  </div>
}
