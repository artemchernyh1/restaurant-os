"use client"

import { useState } from "react"
import { trpc } from "@/lib/trpc/client"
import { BanknoteIcon, CheckIcon, ChevronDownIcon, CreditCardIcon, MinusIcon, PlusIcon, PrinterIcon, ReceiptTextIcon, SearchIcon, SmartphoneIcon, Trash2Icon, UsersIcon, AlertCircleIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toast } from "sonner"
import { cn } from "@/lib/utils"

type CartItem = { id: string, name: string, price: number, quantity: number }

export function PosInterface() {
  const utils = trpc.useUtils()
  const { data: menuItems, isLoading: itemsLoading } = trpc.menu.posItems.useQuery()
  const { data: categories } = trpc.menu.categories.useQuery()
  const { data: tablesData } = trpc.kitchen.tables.useQuery()

  const [categoryId, setCategoryId] = useState<string>("all")
  const [query, setQuery] = useState("")
  const [selectedTable, setSelectedTable] = useState<any>(null)
  
  const [cart, setCart] = useState<CartItem[]>([])
  const [discount, setDiscount] = useState(0)
  const [payment, setPayment] = useState("Карта")
  const [receiptOpen, setReceiptOpen] = useState(false)

  // Use real data or fallback
  const tables = tablesData ?? []
  const activeTable = selectedTable ?? tables[0]

  const visible = menuItems?.filter((item) => {
    const matchCat = categoryId === "all" ? true : item.categoryId === categoryId
    const matchQuery = item.name.toLowerCase().includes(query.toLowerCase()) || item.code.toLowerCase().includes(query.toLowerCase())
    return matchCat && matchQuery
  }) ?? []

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const discountAmount = subtotal * discount / 100
  const tax = (subtotal - discountAmount) * 0.08875
  const total = subtotal - discountAmount + tax

  function addProduct(product: any) {
    if (product.auto86) {
      toast.error(`Блюдо "${product.name}" в стоп-листе (недостаточно ингредиентов)`)
      return
    }
    setCart((current) => 
      current.some((item) => item.id === product.id) 
        ? current.map((item) => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item) 
        : [...current, { id: product.id, name: product.name, price: product.price, quantity: 1 }]
    )
  }
  
  function changeQuantity(id: string, amount: number) {
    setCart((current) => current.map((item) => item.id === id ? { ...item, quantity: item.quantity + amount } : item).filter((item) => item.quantity > 0))
  }

  // Mutation to create order
  const createOrder = trpc.orders.create.useMutation({
    onSuccess: () => {
      toast.success(`Оплата $${total.toFixed(2)} (${payment.toLowerCase()}) прошла успешно. Склад списан.`)
      setCart([])
      setReceiptOpen(false)
      utils.kitchen.activeTickets.invalidate()
      utils.menu.posItems.invalidate() // re-check auto-86 after order
    },
    onError: (err) => {
      toast.error(`Ошибка: ${err.message}`)
    }
  })

  const handleCharge = () => {
    if (!activeTable) return toast.error("Выберите стол")
    
    createOrder.mutate({
      tableId: activeTable.id,
      channel: "DINE_IN",
      discount,
      items: cart.map(i => ({
        menuItemId: i.id,
        quantity: i.quantity
      }))
    })
  }

  return <div className="flex min-h-[calc(100vh-8rem)] flex-col gap-3">
    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div>
        <div className="flex items-center gap-3">
          <h1 className="text-balance text-3xl font-semibold tracking-tight md:text-4xl leading-tight">Касса ресторана</h1>
          <Badge variant="secondary" className="mt-1 shadow-sm"><span className="size-1.5 rounded-full bg-primary" />Вечерняя смена</Badge>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">Касса 02 · Подключено к складу</p>
      </div>
      
      <div className="flex items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" className="min-w-48 justify-between" disabled={!tables.length} />}>
            <span className="flex items-center gap-2">
              <span className="font-mono font-semibold">{activeTable?.number ? `Стол ${activeTable.number}` : "Загрузка..."}</span>
              <span className="text-muted-foreground">· {activeTable?.seats} мест</span>
            </span>
            <ChevronDownIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72">
            <DropdownMenuGroup>
              {tables.map((item) => (
                <DropdownMenuItem key={item.id} onClick={() => setSelectedTable(item)}>
                  <span className="w-16 font-mono font-semibold">Стол {item.number}</span>
                  <span className="flex-1">{item.seats} мест</span>
                  <Badge variant={item.status === "AVAILABLE" ? "outline" : "secondary"}>
                    {item.status === "AVAILABLE" ? "Свободен" : "Занят"}
                  </Badge>
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button variant="outline"><UsersIcon data-icon="inline-start" />Без брони</Button>
      </div>
    </div>

    <div className="grid min-h-0 flex-1 gap-6 min-[900px]:grid-cols-[minmax(0,1fr)_330px] xl:grid-cols-[minmax(0,1fr)_380px]">
      <section className="flex min-w-0 flex-col gap-6">
        <div className="flex flex-col gap-4 rounded-[var(--radius-card)] border bg-card p-4 premium-shadow">
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/>
            <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Поиск блюда или код позиции..." className="h-11 pl-9 pr-16"/>
            <kbd className="absolute right-3 top-1/2 -translate-y-1/2 rounded border bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">F2</kbd>
          </div>
          <Tabs value={categoryId} onValueChange={setCategoryId}>
            <TabsList className="h-auto w-full justify-start overflow-x-auto bg-transparent p-0">
              <TabsTrigger value="all" className="h-10 shrink-0">Все</TabsTrigger>
              {categories?.map((cat) => (
                <TabsTrigger key={cat.id} value={cat.id} className="h-10 shrink-0">{cat.name}</TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>

        {itemsLoading ? (
          <div className="flex min-h-32 flex-col items-center justify-center text-muted-foreground">
            <SearchIcon className="size-6 animate-pulse mb-2" />
            <p className="text-sm">Загрузка меню...</p>
          </div>
        ) : (
          <div className="grid auto-rows-[116px] grid-cols-2 gap-2 sm:grid-cols-3 min-[900px]:grid-cols-2 2xl:grid-cols-3">
            {visible.map((product) => (
              <button 
                key={product.id} 
                onClick={() => addProduct(product)} 
                className={cn(
                  "flex flex-col items-start justify-between rounded-[var(--radius-card)] border p-4 text-left transition-all duration-300 relative",
                  product.auto86 
                    ? "bg-muted/30 border-dashed opacity-60 cursor-not-allowed" 
                    : "bg-card hover:border-primary/50 hover:bg-accent hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98]"
                )}
              >
                <div className="flex w-full items-start justify-between gap-2">
                  <span className="font-mono text-[10px] text-muted-foreground">{product.code}</span>
                  {product.auto86 && (
                    <Badge variant="destructive" className="text-[10px] flex gap-1 items-center">
                      <AlertCircleIcon className="size-3" /> Стоп-лист
                    </Badge>
                  )}
                  {product.tag && !product.auto86 && <Badge variant="secondary" className="text-[10px]">{product.tag}</Badge>}
                </div>
                <div>
                  <p className={cn("line-clamp-2 text-sm font-medium leading-snug", product.auto86 && "line-through text-muted-foreground")}>{product.name}</p>
                  <p className="mt-1 font-mono text-sm font-semibold">${product.price.toFixed(2)}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      <Card className="gap-0 overflow-hidden py-0 min-[900px]:h-[calc(100vh-9.5rem)] flex flex-col premium-shadow">
        <CardHeader className="border-b px-5 py-4 shrink-0">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">Текущий счёт {activeTable && <Badge variant="outline">Стол {activeTable.number}</Badge>}</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">Позиций: {cart.reduce((sum, item) => sum + item.quantity, 0)}</p>
            </div>
            <Button variant="ghost" size="icon-sm" onClick={() => setCart([])}><Trash2Icon/><span className="sr-only">Очистить счёт</span></Button>
          </div>
        </CardHeader>
        
        <CardContent className="flex min-h-0 flex-1 flex-col p-0">
          <div className="flex-1 overflow-y-auto p-3">
            <div className="flex flex-col gap-2">
              {cart.map((item) => (
                <div key={item.id} className="flex items-center gap-3 rounded-md border p-2.5">
                  <div className="flex items-center rounded-md border">
                    <button aria-label={`Decrease ${item.name}`} className="flex size-8 items-center justify-center hover:bg-muted" onClick={() => changeQuantity(item.id,-1)}>
                      <MinusIcon className="size-3"/>
                    </button>
                    <span className="w-7 text-center font-mono text-xs font-semibold">{item.quantity}</span>
                    <button aria-label={`Increase ${item.name}`} className="flex size-8 items-center justify-center hover:bg-muted" onClick={() => changeQuantity(item.id,1)}>
                      <PlusIcon className="size-3"/>
                    </button>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{item.name}</p>
                    <p className="text-xs text-muted-foreground">${item.price.toFixed(2)} шт.</p>
                  </div>
                  <p className="font-mono text-sm font-semibold">${(item.price * item.quantity).toFixed(2)}</p>
                </div>
              ))}
              {cart.length === 0 && (
                <div className="flex min-h-40 flex-col items-center justify-center text-center">
                  <ReceiptTextIcon className="size-8 text-muted-foreground"/>
                  <p className="mt-3 text-sm font-medium">Счёт пока пуст</p>
                  <p className="text-xs text-muted-foreground">Выберите блюда из меню</p>
                </div>
              )}
            </div>
          </div>
          
          <div className="border-t p-4 bg-muted/5 shrink-0">
            <div className="mb-3 flex gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant="outline" className="flex-1" />}>
                  <span>{discount ? `Скидка ${discount}%` : "Добавить скидку"}</span>
                  <ChevronDownIcon/>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuGroup>
                    {[0,10,15,20].map((value) => (
                      <DropdownMenuItem key={value} onClick={() => setDiscount(value)}>
                        {value === 0 ? "Без скидки" : `Скидка ${value}%`}
                        {discount === value && <CheckIcon className="ml-auto"/>}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button variant="outline" size="icon" onClick={() => setReceiptOpen(true)} disabled={!cart.length}>
                <ReceiptTextIcon/><span className="sr-only">Предпросмотр чека</span>
              </Button>
            </div>
            
            <div className="flex flex-col gap-1.5 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Сумма</span>
                <span className="font-mono">${subtotal.toFixed(2)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>Скидка ({discount}%)</span>
                  <span className="font-mono">-${discountAmount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-muted-foreground">
                <span>Налог</span>
                <span className="font-mono">${tax.toFixed(2)}</span>
              </div>
              <Separator className="my-1"/>
              <div className="flex items-end justify-between">
                <span className="font-semibold">Итого</span>
                <span className="font-mono text-2xl font-semibold">${total.toFixed(2)}</span>
              </div>
            </div>
            
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[{name:"Карта",icon:CreditCardIcon},{name:"Наличные",icon:BanknoteIcon},{name:"Мобильный",icon:SmartphoneIcon}].map(({name,icon:Icon}) => (
                <button 
                  key={name} 
                  onClick={() => setPayment(name)} 
                  className={cn("flex h-14 flex-col items-center justify-center gap-1 rounded-md border text-xs font-medium", payment === name && "border-primary bg-accent text-accent-foreground")}
                >
                  <Icon className="size-4"/>{name}
                </button>
              ))}
            </div>
            
            <Button 
              className="mt-3 h-12 w-full text-base" 
              disabled={!cart.length || createOrder.isPending} 
              onClick={handleCharge}
            >
              Оплатить ${total.toFixed(2)}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>

    <Dialog open={receiptOpen} onOpenChange={setReceiptOpen}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Предпросмотр чека</DialogTitle>
          <DialogDescription>Стол {activeTable?.number}</DialogDescription>
        </DialogHeader>
        <div className="rounded-md border bg-card p-5 font-mono text-xs">
          <div className="text-center">
            <p className="font-sans text-base font-semibold">Sonder House</p>
            <p className="mt-1 text-muted-foreground">Москва, Тверская 15</p>
          </div>
          <Separator className="my-4"/>
          <div className="flex flex-col gap-2">
            {cart.map((item) => (
              <div key={item.id} className="flex justify-between gap-3">
                <span>{item.quantity}× {item.name}</span>
                <span>${(item.quantity*item.price).toFixed(2)}</span>
              </div>
            ))}
          </div>
          <Separator className="my-4"/>
          <div className="flex flex-col gap-2">
            <div className="flex justify-between"><span>Итого</span><strong>${total.toFixed(2)}</strong></div>
            <div className="flex justify-between text-muted-foreground"><span>Оплата</span><span>{payment}</span></div>
          </div>
          <p className="mt-5 text-center text-muted-foreground">Спасибо, что выбрали нас.</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setReceiptOpen(false)}>Закрыть</Button>
          <Button onClick={handleCharge} disabled={createOrder.isPending}>
            <PrinterIcon data-icon="inline-start"/>Подтвердить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
}
