"use client"

import { useMemo, useState } from "react"
import { AlertTriangleIcon, ArrowDownIcon, ArrowUpIcon, ChevronDownIcon, ClipboardListIcon, DownloadIcon, HistoryIcon, PackageCheckIcon, PackageIcon, PlusIcon, SearchIcon, TruckIcon, Loader2Icon } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { trpc } from "@/lib/trpc/client"

// Mock data for demo tabs (Suppliers, Orders, History)
const suppliers = [
  ["Pierless Fish Corp.", "Морепродукты", "Вт–сб · 08:00", "$2,840.50", "98%"],
  ["Baldor Specialty Foods", "Овощи и молочные продукты", "Ежедневно · 06:30", "$4,216.80", "96%"],
  ["Pat LaFrieda Meat", "Мясо", "Пн, ср, пт", "$6,102.25", "99%"],
  ["Southern Glazer's", "Вино и крепкий алкоголь", "Четверг · 11:00", "$3,748.00", "94%"],
]
const orders = [
  ["PO-2418", "Baldor Specialty Foods", "14 июля", "$1,284.60", "Ожидает поставки"],
  ["PO-2417", "Pierless Fish Corp.", "14 июля", "$842.00", "Подтверждён"],
  ["PO-2416", "Pat LaFrieda Meat", "15 июля", "$2,418.75", "Черновик"],
  ["PO-2412", "Southern Glazer's", "11 июля", "$3,106.20", "Получен"],
]
const history = [
  ["20:42", "Атлантический лосось", "Списание по продаже", "−1 порц.", "POS · Заказ №1048"],
  ["19:55", "Буррата", "Зафиксированы потери", "−2 шт.", "Майя Родригес"],
  ["16:20", "Рис карнароли", "Корректировка остатка", "+1,5 фунт.", "Джордан Ли"],
  ["10:15", "Пино Нуар Belle Glos", "Перемещение", "−6 бут.", "На точку в Манхэттене"],
]

export function InventoryInterface() {
  const [query, setQuery] = useState("")
  const [tab, setTab] = useState("ingredients")

  const utils = trpc.useUtils()
  const { data: rawStock, isLoading } = trpc.inventory.ingredients.useQuery(undefined, { refetchInterval: 15_000 })
  const { data: alerts } = trpc.inventory.lowStockAlerts.useQuery(undefined, { refetchInterval: 15_000 })

  const ingredients = useMemo(() => {
    if (!rawStock) return []
    return rawStock.map(item => {
      const stock = item.currentStock
      const par = item.parLevel
      const isCritical = stock <= par * 0.25
      const isLow = stock < par
      return {
        ...item,
        status: isCritical ? "Критично" : isLow ? "Мало" : "В норме"
      }
    })
  }, [rawStock])

  const filtered = useMemo(() => ingredients.filter((item) => 
    `${item.name} ${item.sku} ${item.supplierId ?? ""}`.toLowerCase().includes(query.toLowerCase())
  ), [query, ingredients])

  const totalValue = ingredients.reduce((sum, item) => sum + (item.currentStock * item.cost), 0)

  if (isLoading) {
    return <div className="flex min-h-[60vh] items-center justify-center text-muted-foreground"><Loader2Icon className="size-8 animate-spin" /></div>
  }

  return <div className="flex flex-col gap-8">
    <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <p className="text-sm font-medium text-muted-foreground uppercase tracking-widest mb-1.5">Операции / Склад</p>
        <h1 className="text-balance text-3xl font-semibold tracking-tight md:text-4xl leading-tight">Управление складом</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">Остатки, закупки и поставщики в реальном времени</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => toast.success("Отчёт по складу экспортирован")}>
          <DownloadIcon data-icon="inline-start" />Экспорт
        </Button>
        <Button size="sm" onClick={() => toast.success("Заказ поставщику PO-2419 создан как черновик")}>
          <PlusIcon data-icon="inline-start" />Новый заказ
        </Button>
      </div>
    </div>

    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Metric icon={PackageIcon} label="Стоимость запасов" value={`$${totalValue.toLocaleString("en-US", { maximumFractionDigits: 0 })}`} note={`${ingredients.length} ингредиентов на учёте`} />
      <Metric icon={AlertTriangleIcon} label="Ниже нормы" value={`${alerts?.length ?? 0} позиций`} note="Срочно к закупке" alert={(alerts?.length ?? 0) > 0} />
      <Metric icon={TruckIcon} label="Открытые заказы" value="3 заказа" note="$4,545.35 к оплате" />
      <Metric icon={PackageCheckIcon} label="Точность учёта" value="97,8%" note="+1,2% к прошлому месяцу (Демо)" />
    </div>

    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
      <Card className="gap-0 p-0 overflow-hidden">
        <Tabs value={tab} onValueChange={setTab}>
          <CardHeader className="border-b px-4 py-3">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <TabsList className="h-auto max-w-full justify-start overflow-x-auto">
                <TabsTrigger value="ingredients" className="shrink-0">Ингредиенты</TabsTrigger>
                <TabsTrigger value="suppliers" className="shrink-0">Поставщики</TabsTrigger>
                <TabsTrigger value="orders" className="shrink-0">Заказы поставщикам</TabsTrigger>
                <TabsTrigger value="history" className="shrink-0">История транзакций</TabsTrigger>
              </TabsList>
              <div className="relative w-full lg:w-64">
                <SearchIcon className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/>
                <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Поиск по складу..." className="h-8 pl-8"/>
              </div>
            </div>
          </CardHeader>
          <TabsContent value="ingredients" className="mt-0"><IngredientTable items={filtered} /></TabsContent>
          <TabsContent value="suppliers" className="mt-0"><SupplierTable /></TabsContent>
          <TabsContent value="orders" className="mt-0"><PurchaseOrderTable /></TabsContent>
          <TabsContent value="history" className="mt-0"><HistoryTable /></TabsContent>
        </Tabs>
      </Card>
      <LowStockPanel alerts={alerts ?? []} />
    </div>
  </div>
}

function Metric({ icon: Icon, label, value, note, alert }: { icon: typeof PackageIcon; label: string; value: string; note: string; alert?: boolean }) {
  return <Card className="gap-2 py-4 shadow-none">
    <CardHeader className="px-4">
      <CardDescription className="flex items-center gap-2"><Icon className="size-4" />{label}</CardDescription>
      <CardTitle className={alert ? "font-mono text-2xl text-destructive" : "font-mono text-2xl"}>{value}</CardTitle>
    </CardHeader>
    <CardContent className="px-4 text-xs text-muted-foreground">{note}</CardContent>
  </Card>
}

function IngredientTable({ items }: { items: any[] }) {
  return <div className="overflow-x-auto"><Table>
    <TableHeader>
      <TableRow>
        <TableHead className="pl-4">Ингредиент</TableHead>
        <TableHead>Остаток</TableHead>
        <TableHead>Норма</TableHead>
        <TableHead>Цена за ед.</TableHead>
        <TableHead>Поставщик</TableHead>
        <TableHead>Статус</TableHead>
        <TableHead className="pr-4 text-right">Действия</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {items.map((item) => { 
        const level = Math.min(100, (item.currentStock / item.parLevel) * 100)
        return <TableRow key={item.sku}>
          <TableCell className="pl-4">
            <p className="font-medium">{item.name}</p>
            <p className="font-mono text-[10px] text-muted-foreground">{item.sku} · {item.category}</p>
          </TableCell>
          <TableCell className="min-w-36">
            <div className="flex items-center gap-2">
              <Progress value={level} className="h-1.5"/>
              <span className="shrink-0 font-mono text-xs">{item.currentStock.toFixed(1)} {item.unit}</span>
            </div>
          </TableCell>
          <TableCell className="font-mono text-xs">{item.parLevel} {item.unit}</TableCell>
          <TableCell className="font-mono text-xs">${item.cost.toFixed(2)}</TableCell>
          <TableCell className="text-xs text-muted-foreground">{item.supplierId ?? "Основной поставщик"}</TableCell>
          <TableCell>
            <Badge variant={item.status === "Критично" ? "destructive" : item.status === "Мало" ? "outline" : "secondary"}>
              {item.status}
            </Badge>
          </TableCell>
          <TableCell className="pr-4 text-right">
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="ghost" size="sm" />}>
                Управление<ChevronDownIcon/>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuGroup>
                  <DropdownMenuItem onClick={() => toast.success(`Остаток «${item.name}» обновлён`)}>Изменить остаток</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => toast.success(`«${item.name}» добавлен в заказ`)}>Добавить в заказ</DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </TableCell>
        </TableRow> 
      })}
    </TableBody>
  </Table></div>
}

function SupplierTable() {
  return <div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead className="pl-4">Поставщик</TableHead><TableHead>Категория</TableHead><TableHead>Следующая поставка</TableHead><TableHead>Расходы за 30 дней</TableHead><TableHead>Исполнение</TableHead><TableHead className="pr-4">Статус</TableHead></TableRow></TableHeader><TableBody>{suppliers.map((row) => <TableRow key={row[0]}><TableCell className="pl-4 font-medium">{row[0]}</TableCell><TableCell className="text-muted-foreground">{row[1]}</TableCell><TableCell>{row[2]}</TableCell><TableCell className="font-mono">{row[3]}</TableCell><TableCell className="font-mono">{row[4]}</TableCell><TableCell className="pr-4"><Badge variant="secondary">Активен</Badge></TableCell></TableRow>)}</TableBody></Table></div>
}

function PurchaseOrderTable() {
  return <div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead className="pl-4">Заказ</TableHead><TableHead>Поставщик</TableHead><TableHead>Поставка</TableHead><TableHead>Сумма</TableHead><TableHead className="pr-4">Статус</TableHead></TableRow></TableHeader><TableBody>{orders.map((row) => <TableRow key={row[0]}><TableCell className="pl-4 font-mono font-medium">{row[0]}</TableCell><TableCell>{row[1]}</TableCell><TableCell>{row[2]}</TableCell><TableCell className="font-mono">{row[3]}</TableCell><TableCell className="pr-4"><Badge variant={row[4] === "Получен" ? "secondary" : "outline"}>{row[4]}</Badge></TableCell></TableRow>)}</TableBody></Table></div>
}

function HistoryTable() {
  return <div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead className="pl-4">Время</TableHead><TableHead>Ингредиент</TableHead><TableHead>Событие</TableHead><TableHead>Изменение</TableHead><TableHead className="pr-4">Источник</TableHead></TableRow></TableHeader><TableBody>{history.map((row) => <TableRow key={row[0] + row[1]}><TableCell className="pl-4 font-mono text-xs">{row[0]}</TableCell><TableCell className="font-medium">{row[1]}</TableCell><TableCell className="text-muted-foreground">{row[2]}</TableCell><TableCell><span className="flex items-center gap-1 font-mono text-xs">{row[3].startsWith("+") ? <ArrowUpIcon className="size-3"/> : <ArrowDownIcon className="size-3"/>}{row[3]}</span></TableCell><TableCell className="pr-4 text-muted-foreground">{row[4]}</TableCell></TableRow>)}</TableBody></Table></div>
}

function LowStockPanel({ alerts }: { alerts: any[] }) {
  return <div className="flex flex-col gap-4">
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Низкие остатки</CardTitle>
            <CardDescription>Требуется оформить закупку</CardDescription>
          </div>
          <Badge variant="destructive">Срочно: {alerts.length}</Badge>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {alerts.length === 0 && <p className="text-sm text-muted-foreground py-4 text-center">Все запасы в норме</p>}
        {alerts.map((item) => 
          <div key={item.sku} className="flex items-start gap-3">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted">
              <AlertTriangleIcon className="size-4 text-destructive"/>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex justify-between gap-2">
                <p className="truncate text-sm font-medium">{item.name}</p>
                <span className="font-mono text-xs">{Math.round((item.currentStock / item.parLevel) * 100)}%</span>
              </div>
              <p className="text-xs text-muted-foreground">В наличии: {item.currentStock.toFixed(1)} {item.unit} · Норма: {item.parLevel}</p>
              <Button variant="link" size="sm" className="h-auto px-0 text-xs" onClick={() => toast.success(`«${item.name}» добавлен в черновик заказа`)}>
                Добавить в заказ
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle>Активность сегодня</CardTitle>
        <CardDescription>Движения по складу (демо)</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-xs">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2"><HistoryIcon className="size-4 text-muted-foreground"/>Списания по продажам</span>
          <span className="font-mono">38</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2"><ClipboardListIcon className="size-4 text-muted-foreground"/>Ручные пересчёты</span>
          <span className="font-mono">9</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2"><TruckIcon className="size-4 text-muted-foreground"/>Приёмки товара</span>
          <span className="font-mono">5</span>
        </div>
      </CardContent>
    </Card>
  </div>
}
