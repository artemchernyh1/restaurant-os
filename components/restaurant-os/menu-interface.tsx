"use client"

import { useState } from "react"
import { trpc } from "@/lib/trpc/client"
import {
  UtensilsIcon, PlusIcon, SearchIcon, ChefHatIcon, EditIcon, AlertTriangleIcon
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "sonner"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"

export function MenuInterface() {
  const utils = trpc.useUtils()
  const { data: menuItems, isLoading } = trpc.menu.adminList.useQuery()
  const { data: categories } = trpc.menu.categories.useQuery()
  const { data: ingredients } = trpc.inventory.ingredients.useQuery()
  
  const [query, setQuery] = useState("")
  const [editingItem, setEditingItem] = useState<any | null>(null)
  
  const saveMutation = trpc.menu.saveRecipe.useMutation({
    onSuccess: () => {
      toast.success("Блюдо сохранено")
      utils.menu.adminList.invalidate()
      utils.menu.posItems.invalidate()
      setEditingItem(null)
    },
    onError: (err) => toast.error(err.message)
  })

  const visibleItems = menuItems?.filter((item) => 
    item.name.toLowerCase().includes(query.toLowerCase()) || 
    item.code.toLowerCase().includes(query.toLowerCase())
  ) ?? []

  return (
    <div className="flex flex-col gap-8">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground uppercase tracking-widest mb-1.5">Меню и Техкарты</p>
          <h1 className="text-balance text-3xl font-semibold tracking-tight md:text-4xl leading-tight">Управление меню</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">Управление блюдами, расчет маржинальности и привязка к складу.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-64">
            <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input 
              placeholder="Поиск по названию или коду..." 
              value={query} 
              onChange={(e) => setQuery(e.target.value)} 
              className="h-9 pl-8" 
            />
          </div>
          <Button 
            size="sm" 
            onClick={() => setEditingItem({ name: "", code: "", price: 0, categoryId: categories?.[0]?.id ?? "", available: true, ingredients: [] })}
          >
            <PlusIcon data-icon="inline-start" />Новое блюдо
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex min-h-40 items-center justify-center text-muted-foreground">
          <UtensilsIcon className="size-6 animate-pulse" />
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {visibleItems.map((item) => (
            <Card key={item.id} className={cn("transition-all duration-300 flex flex-col premium-shadow hover:-translate-y-1 hover:shadow-lg", !item.available && "opacity-60")}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-lg">{item.name}</CardTitle>
                    <CardDescription className="font-mono mt-1 text-xs">{item.code} · {item.category.name}</CardDescription>
                  </div>
                  <Badge variant={item.available ? "outline" : "secondary"}>
                    {item.available ? "Доступно" : "Стоп-лист"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col flex-1 gap-4">
                {/* Financials */}
                <div className="grid grid-cols-3 gap-2 bg-muted/30 rounded-md p-3 text-center">
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase">Цена</p>
                    <p className="font-mono text-sm font-semibold">${item.price.toFixed(2)}</p>
                  </div>
                  <div className="border-l">
                    <p className="text-[10px] text-muted-foreground uppercase">Себестоимост</p>
                    <p className="font-mono text-sm font-medium text-destructive">${item.cost.toFixed(2)}</p>
                  </div>
                  <div className="border-l">
                    <p className="text-[10px] text-muted-foreground uppercase">Маржа</p>
                    <p className="font-mono text-sm font-medium text-emerald-600">{item.margin.toFixed(0)}%</p>
                  </div>
                </div>

                {/* Recipe */}
                <div className="flex-1">
                  <p className="text-xs font-semibold mb-2 flex items-center gap-1.5">
                    <ChefHatIcon className="size-3.5" /> Рецепт
                  </p>
                  {item.ingredients.length === 0 ? (
                    <div className="rounded border border-dashed border-destructive/50 bg-destructive/5 p-2 text-center text-xs text-destructive">
                      <AlertTriangleIcon className="mx-auto mb-1 size-4" />
                      Нет рецепта. Склад не будет списываться.
                    </div>
                  ) : (
                    <ul className="text-xs flex flex-col gap-1.5">
                      {item.ingredients.map((req: any) => (
                        <li key={req.ingredientId} className="flex justify-between items-center text-muted-foreground">
                          <span>{req.ingredient.name}</span>
                          <span className="font-mono">{req.quantity} {req.ingredient.unit}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Action */}
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="w-full mt-auto"
                  onClick={() => setEditingItem({
                    ...item,
                    ingredients: item.ingredients.map((i: any) => ({
                      ingredientId: i.ingredientId,
                      quantity: i.quantity,
                      unit: i.unit
                    }))
                  })}
                >
                  <EditIcon data-icon="inline-start" />Редактировать
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Editing Dialog */}
      {editingItem && (
        <Dialog open={!!editingItem} onOpenChange={(open) => !open && setEditingItem(null)}>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>{editingItem.id ? "Редактирование блюда" : "Новое блюдо"}</DialogTitle>
              <DialogDescription>Измените цены и технологическую карту (рецепт).</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-medium">Название</label>
                  <Input 
                    value={editingItem.name} 
                    onChange={e => setEditingItem({ ...editingItem, name: e.target.value })} 
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-medium">Код (SKU)</label>
                  <Input 
                    value={editingItem.code} 
                    onChange={e => setEditingItem({ ...editingItem, code: e.target.value })} 
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-medium">Категория</label>
                  <Select 
                    value={editingItem.categoryId} 
                    onValueChange={v => setEditingItem({ ...editingItem, categoryId: v })}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {categories?.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-medium">Цена ($)</label>
                  <Input 
                    type="number" 
                    value={editingItem.price} 
                    onChange={e => setEditingItem({ ...editingItem, price: parseFloat(e.target.value) || 0 })} 
                  />
                </div>
                <div className="flex items-center gap-3 col-span-2 rounded-md border p-3">
                  <Switch 
                    checked={editingItem.available} 
                    onCheckedChange={v => setEditingItem({ ...editingItem, available: v })}
                  />
                  <div>
                    <p className="text-sm font-medium">Доступно для заказа</p>
                    <p className="text-xs text-muted-foreground">Выключите, чтобы вручную поместить в стоп-лист (86).</p>
                  </div>
                </div>
              </div>
              
              <Separator />
              
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold flex items-center gap-2">
                    <ChefHatIcon className="size-4" /> Ингредиенты рецепта
                  </p>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => setEditingItem({
                      ...editingItem,
                      ingredients: [...editingItem.ingredients, { ingredientId: "", quantity: 1, unit: "г" }]
                    })}
                  >
                    Добавить
                  </Button>
                </div>
                
                {editingItem.ingredients.map((req: any, index: number) => (
                  <div key={index} className="flex gap-2 items-center">
                    <Select 
                      value={req.ingredientId} 
                      onValueChange={v => {
                        const newIng = [...editingItem.ingredients]
                        const matched = ingredients?.find(i => i.id === v)
                        newIng[index].ingredientId = v
                        if (matched) newIng[index].unit = matched.unit
                        setEditingItem({ ...editingItem, ingredients: newIng })
                      }}
                    >
                      <SelectTrigger className="flex-1"><SelectValue placeholder="Выберите ингредиент" /></SelectTrigger>
                      <SelectContent>
                        {ingredients?.map(ing => (
                          <SelectItem key={ing.id} value={ing.id}>{ing.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input 
                      type="number" 
                      className="w-20" 
                      value={req.quantity} 
                      onChange={e => {
                        const newIng = [...editingItem.ingredients]
                        newIng[index].quantity = parseFloat(e.target.value) || 0
                        setEditingItem({ ...editingItem, ingredients: newIng })
                      }}
                    />
                    <div className="w-12 text-xs text-muted-foreground text-center">
                      {req.unit || "г"}
                    </div>
                    <Button 
                      variant="ghost" 
                      size="icon-sm" 
                      className="text-destructive"
                      onClick={() => {
                        const newIng = [...editingItem.ingredients]
                        newIng.splice(index, 1)
                        setEditingItem({ ...editingItem, ingredients: newIng })
                      }}
                    >
                      ×
                    </Button>
                  </div>
                ))}
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditingItem(null)}>Отмена</Button>
              <Button 
                onClick={() => saveMutation.mutate(editingItem)}
                disabled={saveMutation.isPending || !editingItem.name || !editingItem.categoryId}
              >
                Сохранить блюдо
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
