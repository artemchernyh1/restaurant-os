"use client"

import { useState } from "react"
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, XAxis, YAxis } from "recharts"
import {
  ArrowDownRightIcon, ArrowUpRightIcon, CalendarDaysIcon, Clock3Icon,
  DownloadIcon, PackageIcon, RefreshCwIcon, TrendingUpIcon, UsersIcon,
  UtensilsIcon, WalletCardsIcon, Loader2Icon
} from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { trpc } from "@/lib/trpc/client"
import { usePermissions } from "@/hooks/use-permissions"

const revenueConfig = { sales: { label: "Выручка", color: "var(--chart-1)" }, previous: { label: "Прошлый период", color: "var(--chart-2)" }, profit: { label: "Прибыль", color: "var(--chart-3)" } } satisfies ChartConfig
const hourConfig = { guests: { label: "Заказы", color: "var(--chart-1)" } } satisfies ChartConfig
const costConfig = { value: { label: "Затраты", color: "var(--chart-4)" } } satisfies ChartConfig

export function AnalyticsDashboard() {
  const [range, setRange] = useState("30")
  const [metric, setMetric] = useState("sales")
  const permissions = usePermissions()

  const utils = trpc.useUtils()
  const days = Number(range)

  // tRPC Queries
  const { data: todayKpis, isLoading: isLoadingKpis } = trpc.analytics.todayKpis.useQuery()
  const { data: revenueByDay } = trpc.analytics.revenueByDay.useQuery({ days })
  const { data: revenueByHour } = trpc.analytics.revenueByHour.useQuery({ days })
  const { data: topDishes } = trpc.analytics.topDishes.useQuery({ limit: 5 })
  const { data: staffKpis } = trpc.analytics.staffKpis.useQuery({ days })
  const { data: cogsSummary } = trpc.inventory.cogsSummary.useQuery(undefined, { enabled: permissions.canSeeInventory })
  const { data: me } = trpc.kitchen.me.useQuery()

  function handleRefresh() {
    utils.analytics.invalidate()
    utils.inventory.cogsSummary.invalidate()
    toast.success("Данные обновлены")
  }

  // Format Data
  const formatMoney = (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`

  const revenueChartData = revenueByDay?.map(r => ({
    day: new Date(r.period).toLocaleDateString("ru-RU", { day: "numeric", month: "short" }),
    sales: r.revenue,
    previous: r.revenue * 0.9, // Mock previous period for demo
    profit: r.revenue * 0.32,  // Mock 32% margin for demo
  })) ?? []

  const hourChartData = revenueByHour?.map(r => ({
    hour: String(r.hour).padStart(2, "0"),
    guests: r.orders,
  })) ?? []

  const topCosts = cogsSummary?.map(c => ({
    name: c.category,
    value: c.totalCost,
    share: 0,
  })).reduce((acc, curr) => {
    const existing = acc.find(a => a.name === curr.name)
    if (existing) existing.value += curr.value
    else acc.push(curr)
    return acc
  }, [] as {name: string, value: number, share: number}[])
    .sort((a, b) => b.value - a.value)
    .slice(0, 5) ?? []

  const totalCost = topCosts.reduce((s, c) => s + c.value, 0)
  topCosts.forEach(c => c.share = totalCost > 0 ? Math.round((c.value / totalCost) * 100) : 0)

  if (isLoadingKpis) {
    return <div className="flex min-h-[60vh] items-center justify-center text-muted-foreground"><Loader2Icon className="size-8 animate-spin" /></div>
  }

  return <div className="flex flex-col gap-8">
    <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <p className="text-sm font-medium text-muted-foreground uppercase tracking-widest mb-1.5">Финансы / Аналитика</p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-balance text-3xl font-semibold tracking-tight md:text-4xl leading-tight">Аналитика ресторана</h1>
          <Badge variant="outline" className="shadow-sm"><span className="size-1.5 rounded-full bg-chart-3" />Данные актуальны</Badge>
        </div>
        <p className="mt-1.5 text-sm text-muted-foreground">{me?.restaurant?.name ?? "Загрузка"} · Сегодня</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Select value={range} onValueChange={(v) => setRange(v || "30")}>
          <SelectTrigger size="sm"><CalendarDaysIcon /><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="7">Последние 7 дней</SelectItem>
              <SelectItem value="30">Последние 30 дней</SelectItem>
              <SelectItem value="90">Последние 90 дней</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" onClick={handleRefresh}>
          <RefreshCwIcon data-icon="inline-start" />Обновить
        </Button>
        <Button size="sm" onClick={() => toast.success("Отчёт подготовлен к экспорту")}>
          <DownloadIcon data-icon="inline-start" />Экспорт
        </Button>
      </div>
    </header>

    <section aria-label="Ключевые показатели" className="grid grid-cols-2 gap-2 xl:grid-cols-4">
      <Kpi icon={WalletCardsIcon} label="Выручка сегодня" value={formatMoney(todayKpis?.revenue ?? 0)} change="Текущий день" note={`${todayKpis?.closedOrderCount ?? 0} чеков`} positiveDown={false} />
      <Kpi icon={UtensilsIcon} label="Средний чек" value={formatMoney(todayKpis?.avgCheck ?? 0)} change="" note="Сегодня" />
      <Kpi icon={UsersIcon} label="Активные заказы" value={String(todayKpis?.activeOrderCount ?? 0)} change="" note="В работе" positiveDown />
      <Kpi icon={PackageIcon} label="Загрузка зала" value={`${Math.round(todayKpis?.occupancyRate ?? 0)}%`} change="" note={`${todayKpis?.occupiedTables} столов занято`} />
    </section>

    <section className="grid gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(270px,.8fr)]">
      <Card className="gap-4 p-4 lg:p-6">
        <CardHeader className="px-4">
          <div><CardTitle>Динамика выручки</CardTitle><CardDescription>Ежедневные продажи и валовая прибыль</CardDescription></div>
          <CardAction>
            <div className="flex rounded-md border bg-muted/30 p-0.5">
              {[["sales","Выручка"],["profit","Прибыль"]].map(([value,label]) => 
                <button key={value} onClick={() => setMetric(value)} className={`rounded px-2 py-1 text-[11px] ${metric === value ? "bg-background font-medium shadow-xs" : "text-muted-foreground"}`}>{label}</button>
              )}
            </div>
          </CardAction>
        </CardHeader>
        <CardContent className="px-2 md:px-4">
          <ChartContainer config={revenueConfig} className="h-72 w-full aspect-auto">
            <ComposedChart data={revenueChartData} margin={{ left: -12, right: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} />
              <YAxis tickLine={false} axisLine={false} tickFormatter={(v) => `$${v / 1000}k`} />
              <ChartTooltip content={<ChartTooltipContent indicator="line" formatter={(value) => <span className="font-mono font-medium">${Number(value).toLocaleString("en-US")}</span>} />} />
              <Line dataKey="previous" type="monotone" stroke="var(--color-previous)" strokeWidth={1.5} strokeDasharray="4 4" dot={false} />
              <Area dataKey={metric} type="monotone" stroke={`var(--color-${metric})`} fill={`var(--color-${metric})`} fillOpacity={0.08} strokeWidth={2.5} />
            </ComposedChart>
          </ChartContainer>
          <div className="flex flex-wrap items-center gap-4 border-t px-2 pt-3 text-xs">
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-chart-1" />Текущий период</span>
            <span className="flex items-center gap-1.5 text-muted-foreground"><span className="size-2 rounded-full bg-chart-2" />Предыдущий период (демо)</span>
            <span className="ml-auto font-mono text-muted-foreground">{range} дней</span>
          </div>
        </CardContent>
      </Card>

      <Card className="gap-4 p-4 lg:p-6">
        <CardHeader className="px-4"><CardTitle>Структура прибыли</CardTitle><CardDescription>Обзор выручки и затрат за {range} дней</CardDescription></CardHeader>
        <CardContent className="flex flex-col gap-4 px-4">
          <div>
            <p className="font-mono text-3xl font-semibold">{formatMoney(revenueChartData.reduce((s, d) => s + d.sales, 0))}</p>
            <p className="mt-1 flex items-center gap-1 text-xs text-chart-3"><ArrowUpRightIcon className="size-3" />32,0% операционная маржа (демо)</p>
          </div>
          {[
            ["Выручка", revenueChartData.reduce((s, d) => s + d.sales, 0), 100],
            ["Себестоимость (COGS)", totalCost, totalCost > 0 ? Math.round(totalCost / revenueChartData.reduce((s, d) => s + d.sales, 0) * 100) : 0]
          ].map(([label,value,share]) => 
            <div key={label as string}>
              <div className="mb-1.5 flex justify-between gap-3 text-xs">
                <span className="text-muted-foreground">{label}</span>
                <span className="font-mono">${Number(value).toLocaleString("en-US")} · {share}%</span>
              </div>
              <Progress value={share as number} className="h-1.5" />
            </div>
          )}
        </CardContent>
      </Card>
    </section>

    <section className="grid gap-4 xl:grid-cols-2">
      <Card className="gap-4 p-4 lg:p-6">
        <CardHeader className="px-4">
          <div><CardTitle>Пиковые часы</CardTitle><CardDescription>Число заказов по часам</CardDescription></div>
        </CardHeader>
        <CardContent className="px-2 md:px-4">
          <ChartContainer config={hourConfig} className="h-52 w-full aspect-auto">
            <BarChart data={hourChartData} margin={{ left: -20, right: 4 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="hour" tickLine={false} axisLine={false} tickFormatter={(v) => `${v}:00`} />
              <YAxis tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="guests" fill="var(--color-guests)" radius={[3,3,0,0]}>
                {hourChartData.map((item) => <Cell key={item.hour} fillOpacity={item.guests >= 20 ? 1 : .35} />)}
              </Bar>
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>

      <Card className="gap-4 p-4 lg:p-6">
        <CardHeader className="px-4">
          <div><CardTitle>Затраты на запасы (COGS)</CardTitle><CardDescription>Реальная себестоимость по товарным категориям</CardDescription></div>
          <CardAction><span className="font-mono text-sm font-semibold">{formatMoney(totalCost)}</span></CardAction>
        </CardHeader>
        <CardContent className="px-2 md:px-4">
          <ChartContainer config={costConfig} className="h-52 w-full aspect-auto">
            <BarChart data={topCosts} layout="vertical" margin={{ left: 12, right: 16 }}>
              <CartesianGrid horizontal={false} />
              <XAxis type="number" hide />
              <YAxis dataKey="name" type="category" tickLine={false} axisLine={false} width={88} tick={{ fontSize: 10 }} />
              <ChartTooltip content={<ChartTooltipContent formatter={(value) => <span className="font-mono font-medium">${Number(value).toLocaleString("en-US")}</span>} />} />
              <Bar dataKey="value" fill="var(--color-value)" radius={[0,3,3,0]} />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>
    </section>

    <section className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,.85fr)]">
      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="border-b px-4 py-4">
          <div><CardTitle>Популярные блюда</CardTitle><CardDescription>Агрегация по всем чекам</CardDescription></div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="grid grid-cols-[32px_minmax(140px,1fr)_54px_82px] border-b bg-muted/30 px-4 py-2 text-[10px] uppercase tracking-wider text-muted-foreground">
            <span>#</span><span>Блюдо</span><span className="text-right">Прод.</span><span className="text-right">Выручка</span>
          </div>
          {topDishes?.map((dish,index) => (
            <div key={dish.menuItemId} className="grid grid-cols-[32px_minmax(140px,1fr)_54px_82px] items-center border-b px-4 py-2.5 text-xs last:border-0">
              <span className="font-mono text-muted-foreground">{index + 1}</span>
              <div className="min-w-0">
                <p className="truncate font-medium">{dish.name}</p>
                <p className="text-[10px] text-muted-foreground">{dish.category}</p>
              </div>
              <span className="text-right font-mono">{dish.sold}</span>
              <span className="text-right font-mono">{formatMoney(dish.revenue)}</span>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="border-b px-4 py-4">
          <div><CardTitle>Эффективность команды</CardTitle><CardDescription>Выручка и чеки за {range} дней</CardDescription></div>
          <CardAction><Badge variant="outline"><UsersIcon />{staffKpis?.length ?? 0} чел.</Badge></CardAction>
        </CardHeader>
        <CardContent className="p-0">
          {staffKpis?.map((person,index) => {
            const initials = person.name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase()
            const maxScore = staffKpis[0]?.revenue ?? 1
            const score = (person.revenue / maxScore) * 100
            
            return (
              <div key={person.id} className="flex items-center gap-3 border-b px-4 py-3 last:border-0">
                <span className="w-3 font-mono text-[10px] text-muted-foreground">{index + 1}</span>
                <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold">{initials}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-3">
                    <p className="truncate text-xs font-medium">{person.name}</p>
                    <p className="font-mono text-xs font-semibold">{formatMoney(person.revenue)}</p>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-[10px] text-muted-foreground">
                    <span>{person.orders} чеков</span><span>·</span><span>ср. {formatMoney(person.avgCheck)}</span>
                    <Progress value={score} className="ml-auto h-1 w-14" />
                  </div>
                </div>
              </div>
            )
          })}
        </CardContent>
      </Card>
    </section>
  </div>
}

function Kpi({ icon: Icon, label, value, change, note, positiveDown }: { icon: typeof WalletCardsIcon; label: string; value: string; change: string; note: string; positiveDown?: boolean }) {
  const ChangeIcon = positiveDown ? ArrowDownRightIcon : ArrowUpRightIcon
  return <Card className="gap-2 py-3 shadow-none">
    <CardHeader className="px-3 md:px-4">
      <CardDescription className="flex items-center gap-1.5 text-xs"><Icon className="size-3.5" />{label}</CardDescription>
      <CardTitle className="font-mono text-xl tracking-tight md:text-2xl">{value}</CardTitle>
    </CardHeader>
    <CardContent className="flex flex-wrap items-center gap-1 px-3 text-[10px] md:px-4 md:text-xs">
      {change && <span className="flex items-center gap-0.5 font-medium text-chart-3"><ChangeIcon className="size-3" />{change}</span>}
      <span className="text-muted-foreground">{note}</span>
    </CardContent>
  </Card>
}
