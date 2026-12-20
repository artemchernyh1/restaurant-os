"use client"

import { useState } from "react"
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"
import {
  AlertTriangleIcon,
  ArrowUpRightIcon,
  CalendarDaysIcon,
  ChefHatIcon,
  Clock3Icon,
  DownloadIcon,
  MoreHorizontalIcon,
  PackageIcon,
  ShoppingBagIcon,
  SparklesIcon,
  UsersIcon,
  UtensilsCrossedIcon,
  WalletCardsIcon,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ExpenseDialog } from "./expense-dialog"
import { InventoryInterface } from "./inventory-interface"
import { TableManagement } from "./table-management"
import { OrderManagement } from "./order-management"
import { AnalyticsDashboard } from "./analytics-dashboard"
import { MenuInterface } from "./menu-interface"
import dynamic from "next/dynamic"

// KDS is a heavy realtime component — lazy load
const KitchenDisplay = dynamic(
  () => import("@/app/kitchen/page"),
  { loading: () => <div className="flex min-h-[40vh] items-center justify-center text-muted-foreground">Загрузка KDS...</div> }
)

const metrics = [
  { label: "Выручка за день", value: "$18,642.80", detail: "На $1,651 больше прогноза", change: "+9.7%", icon: WalletCardsIcon },
  { label: "Заказы", value: "428", detail: "312 в зале · 116 навынос", change: "+6.2%", icon: ShoppingBagIcon },
  { label: "Средний чек", value: "$43.56", detail: "$41.90 среднее за 30 дней", change: "+4.0%", icon: SparklesIcon },
  { label: "Занятые столы", value: "18 / 26", detail: "42 гостя в зале", change: "69%", icon: UtensilsCrossedIcon },
]

const chartData = [
  { time: "10a", today: 280, forecast: 320 }, { time: "11a", today: 620, forecast: 580 },
  { time: "12p", today: 1680, forecast: 1450 }, { time: "1p", today: 2540, forecast: 2200 },
  { time: "2p", today: 2100, forecast: 1900 }, { time: "3p", today: 1210, forecast: 1300 },
  { time: "4p", today: 980, forecast: 1100 }, { time: "5p", today: 1940, forecast: 1700 },
  { time: "6p", today: 3210, forecast: 2800 }, { time: "7p", today: 3910, forecast: 3400 },
  { time: "8p", today: 3450, forecast: 3150 }, { time: "9p", today: 1890, forecast: 2050 },
]

const chartConfig = {
  today: { label: "Сегодня", color: "var(--chart-1)" },
  forecast: { label: "Прогноз", color: "var(--chart-2)" },
} satisfies ChartConfig

const reservations = [
  ["19:30", "Иванов, Алексей", "4", "Стол 14", "Посажен"],
  ["19:45", "Смирнов, Марк", "2", "Стол 8", "Подтвержден"],
  ["20:00", "Панина, Рина", "6", "Стол 21", "Прибыл"],
  ["20:15", "Вильямс, Ноа", "3", "Стол 5", "Подтвержден"],
]

const inventory = [
  { item: "Лосось атлантический", detail: "Осталось 4 порции", par: 18, value: 22, severity: "Критично" },
  { item: "Буррата", detail: "Осталось 7 порций", par: 20, value: 35, severity: "Низкий" },
  { item: "Лимоны", detail: "Осталось 12 шт", par: 30, value: 40, severity: "Низкий" },
  { item: "Вино Pinot Noir", detail: "Осталось 3 бут.", par: 12, value: 25, severity: "Критично" },
]

const activity = [
  { initials: "АИ", name: "Анна Иванова", role: "Официант", action: "Закрыт стол 12 · $124.80", time: "2м" },
  { initials: "ИП", name: "Иван Петров", role: "Су-шеф", action: "Завершен чек-лист заготовок", time: "6м" },
  { initials: "МС", name: "Мария Сизова", role: "Бармен", action: "Учтен приход вина", time: "11м" },
  { initials: "АП", name: "Артем Попов", role: "Хостес", action: "Гости за столом 14", time: "14м" },
]

function MetricCard({ metric }: { metric: (typeof metrics)[number] }) {
  const Icon = metric.icon
  return <Card className="gap-3 p-6 premium-shadow transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
    <CardHeader className="px-0 pt-0 pb-2">
      <CardDescription className="flex items-center gap-2 font-medium tracking-tight"><Icon className="size-4" />{metric.label}</CardDescription>
      <CardAction><Badge variant="secondary" className="font-semibold shadow-sm"><ArrowUpRightIcon />{metric.change}</Badge></CardAction>
      <CardTitle className="font-mono text-3xl tracking-tight leading-snug">{metric.value}</CardTitle>
    </CardHeader>
    <CardContent className="px-0 pb-0 text-xs font-medium text-muted-foreground">{metric.detail}</CardContent>
  </Card>
}

function OverviewDashboard() {
  const [range, setRange] = useState("today")
  return <div className="flex flex-col gap-8">
    <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div><p className="text-sm font-medium text-muted-foreground uppercase tracking-widest mb-1.5">Понедельник, 13 Июля · Операционный статус</p><h1 className="text-balance text-3xl font-semibold tracking-tight md:text-4xl leading-tight">Аналитика ресторана</h1><p className="mt-1.5 text-sm text-muted-foreground">Sonder House · Москва · Обновлено 32 сек назад</p></div>
      <div className="flex flex-wrap items-center gap-2"><Select value={range} onValueChange={(value) => setRange(value as string)}><SelectTrigger size="sm"><CalendarDaysIcon /><SelectValue /></SelectTrigger><SelectContent><SelectGroup><SelectItem value="today">Сегодня</SelectItem><SelectItem value="week">Эта неделя</SelectItem><SelectItem value="month">Этот месяц</SelectItem></SelectGroup></SelectContent></Select><Button variant="outline" size="sm"><DownloadIcon data-icon="inline-start" />Экспорт</Button><ExpenseDialog /></div>
    </div>

    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{metrics.map((metric) => <MetricCard key={metric.label} metric={metric} />)}</div>

    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,0.8fr)]">
      <Card><CardHeader><div><CardTitle>Выручка по часам</CardTitle><CardDescription>Текущие продажи в сравнении с прогнозом</CardDescription></div><CardAction><div className="flex gap-3 text-xs"><span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-primary" />Сегодня</span><span className="flex items-center gap-1.5 text-muted-foreground"><span className="size-2 rounded-full bg-muted-foreground" />Прогноз</span></div></CardAction></CardHeader><CardContent><ChartContainer config={chartConfig} className="h-64 w-full aspect-auto"><AreaChart data={chartData} margin={{ left: -12, right: 4 }}><CartesianGrid vertical={false} /><XAxis dataKey="time" tickLine={false} axisLine={false} tickMargin={8} /><YAxis tickLine={false} axisLine={false} tickFormatter={(value) => `$${value / 1000}k`} /><ChartTooltip content={<ChartTooltipContent indicator="line" formatter={(value) => <span className="font-mono font-medium">${Number(value).toLocaleString()}</span>} />} /><Area dataKey="forecast" type="monotone" stroke="var(--color-forecast)" fill="transparent" strokeWidth={1.5} strokeDasharray="4 4" /><Area dataKey="today" type="monotone" stroke="var(--color-today)" fill="transparent" strokeWidth={2.5} /></AreaChart></ChartContainer></CardContent></Card>

      <Card><CardHeader><CardTitle>Статус кухни</CardTitle><CardDescription>Поток чеков · Вечерний сервис</CardDescription><CardAction><Badge variant="secondary"><span className="size-1.5 rounded-full bg-primary" />В норме</Badge></CardAction></CardHeader><CardContent className="flex flex-col gap-5"><div className="grid grid-cols-3 gap-2 text-center">{[["14м","Ср. время"],["8","В очереди"],["2","Более 20м"]].map(([value,label]) => <div key={label} className="rounded-md border bg-muted/40 p-2"><p className="font-mono text-lg font-semibold">{value}</p><p className="text-[10px] text-muted-foreground">{label}</p></div>)}</div><div className="flex flex-col gap-3">{[["Мангал",86,"12 чеков"],["Горячий цех",72,"9 чеков"],["Холодный цех",48,"5 чеков"]].map(([station,value,tickets]) => <div key={station as string}><div className="mb-1.5 flex items-center justify-between text-xs"><span>{station}</span><span className="font-mono text-muted-foreground">{tickets}</span></div><Progress value={value as number} /></div>)}</div><div className="flex items-start gap-2 rounded-md border p-3"><ChefHatIcon className="mt-0.5 size-4 text-primary" /><div><p className="text-xs font-medium">Оптимальная скорость</p><p className="text-xs leading-relaxed text-muted-foreground">94% чеков отдаются в пределах целевых 18 минут.</p></div></div></CardContent></Card>
    </div>

    <div className="grid gap-4 xl:grid-cols-2">
      <Card><CardHeader><div><CardTitle>Предстоящие бронирования</CardTitle><CardDescription>Ожидается 38 гостей в ближайшие 90 минут</CardDescription></div><CardAction><Button variant="ghost" size="sm">План зала</Button></CardAction></CardHeader><CardContent className="px-0"><Table><TableHeader><TableRow><TableHead className="pl-6">Время</TableHead><TableHead>Гость</TableHead><TableHead>Персон</TableHead><TableHead>Размещение</TableHead><TableHead className="pr-6">Статус</TableHead></TableRow></TableHeader><TableBody>{reservations.map((row) => <TableRow key={row[0] + row[1]}><TableCell className="pl-6 font-mono text-xs">{row[0]}</TableCell><TableCell className="font-medium">{row[1]}</TableCell><TableCell>{row[2]}</TableCell><TableCell className="text-muted-foreground">{row[3]}</TableCell><TableCell className="pr-6"><Badge variant={row[4] === "Посажен" ? "secondary" : "outline"}>{row[4]}</Badge></TableCell></TableRow>)}</TableBody></Table></CardContent></Card>

      <Card><CardHeader><div><CardTitle>Оповещения склада</CardTitle><CardDescription>4 позиции ниже нормы</CardDescription></div><CardAction><Badge variant="destructive"><AlertTriangleIcon />2 критично</Badge></CardAction></CardHeader><CardContent className="flex flex-col gap-4">{inventory.map((item) => <div key={item.item} className="flex items-center gap-3"><div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted"><PackageIcon className="size-4 text-muted-foreground" /></div><div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-3"><p className="truncate text-sm font-medium">{item.item}</p><Badge variant={item.severity === "Критично" ? "destructive" : "outline"}>{item.severity}</Badge></div><div className="mt-1.5 flex items-center gap-3"><Progress value={item.value} className="h-1.5" /><span className="shrink-0 font-mono text-[10px] text-muted-foreground">{item.detail} · Норма {item.par}</span></div></div></div>)}</CardContent></Card>
    </div>

    <Card><CardHeader><div><CardTitle>Активность персонала</CardTitle><CardDescription>Текущие операционные действия команды</CardDescription></div><CardAction><div className="flex items-center gap-2"><Badge variant="secondary"><UsersIcon />24 на смене</Badge><DropdownMenu><DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}><MoreHorizontalIcon /><span className="sr-only">Опции персонала</span></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuGroup><DropdownMenuItem>Открыть табель</DropdownMenuItem><DropdownMenuItem>Отчет по смене</DropdownMenuItem><DropdownMenuItem>Экспорт активности</DropdownMenuItem></DropdownMenuGroup></DropdownMenuContent></DropdownMenu></div></CardAction></CardHeader><CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{activity.map((person) => <div key={person.name} className="flex items-start gap-3 rounded-md border p-3"><div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{person.initials}</div><div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><p className="truncate text-sm font-medium">{person.name}</p><span className="shrink-0 text-[10px] text-muted-foreground">{person.time}</span></div><p className="text-[11px] text-muted-foreground">{person.role}</p><p className="mt-1 text-xs leading-relaxed">{person.action}</p></div></div>)}</CardContent></Card>
  </div>
}

function SettingsView() {
  return <div className="mx-auto flex max-w-4xl flex-col gap-8"><div><p className="text-sm font-medium text-muted-foreground uppercase tracking-widest mb-1.5">Администрирование</p><h1 className="text-3xl font-semibold tracking-tight md:text-4xl leading-tight">Настройки</h1><p className="mt-1.5 text-sm text-muted-foreground">Управление параметрами ресторана, оповещениями и интеграциями.</p></div><Tabs defaultValue="general"><TabsList><TabsTrigger value="general">Общие</TabsTrigger><TabsTrigger value="notifications">Уведомления</TabsTrigger></TabsList><TabsContent value="general" className="mt-6"><Card><CardHeader><CardTitle>Профиль ресторана</CardTitle><CardDescription>Текущая конфигурация рабочей среды.</CardDescription></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2"><div className="rounded-[var(--radius-card)] border bg-muted/20 p-6"><p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Локация</p><p className="mt-1.5 text-sm font-medium">Sonder House · Москва, РФ</p></div><div className="rounded-[var(--radius-card)] border bg-muted/20 p-6"><p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Часовой пояс</p><p className="mt-1.5 text-sm font-medium">Europe/Moscow</p></div></CardContent></Card></TabsContent><TabsContent value="notifications" className="mt-6"><Card><CardHeader><CardTitle>Операционные оповещения</CardTitle><CardDescription>Управление уведомлениями менеджера.</CardDescription></CardHeader><CardContent className="flex flex-col gap-6">{[["Лимиты склада","Предупреждать при снижении запасов ниже нормы",true],["Задержки на кухне","Оповещать, если чек готовится дольше 18 минут",true],["Сводка персонала","Ежедневный отчет по сменам",false]].map(([title,description,checked]) => <div key={title as string} className="flex items-center justify-between gap-4"><div><p className="text-sm font-medium">{title as string}</p><p className="text-sm text-muted-foreground">{description as string}</p></div><Switch defaultChecked={checked as boolean} /></div>)}</CardContent></Card></TabsContent></Tabs></div>
}

import { FlaskConicalIcon } from "lucide-react"

function InDevelopmentView({ title }: { title: string }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <div className="flex size-16 items-center justify-center rounded-2xl bg-muted">
        <FlaskConicalIcon className="size-8 text-muted-foreground" />
      </div>
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
        <p className="mt-2 text-balance text-sm text-muted-foreground max-w-md mx-auto">
          Этот модуль в данный момент находится в разработке и будет доступен в будущих обновлениях.
        </p>
      </div>
      <Button variant="outline" className="mt-4" onClick={() => window.location.reload()}>
        Вернуться на главную
      </Button>
    </div>
  )
}

export function OperationsDashboard({ activeView }: { activeView: string }) {
  if (activeView === "Заказы")       return <OrderManagement />
  if (activeView === "Аналитика")    return <AnalyticsDashboard />
  if (activeView === "Зал и столы")  return <TableManagement />
  if (activeView === "Склад")        return <InventoryInterface />
  if (activeView === "Кухня")        return <KitchenDisplay />
  if (activeView === "Меню и рецепты") return <MenuInterface />
  if (activeView === "Настройки")    return <SettingsView />
  if (activeView === "Обзор")        return <OverviewDashboard />
  
  // Catch-all for unimplemented views
  return <InDevelopmentView title={activeView} />
}
