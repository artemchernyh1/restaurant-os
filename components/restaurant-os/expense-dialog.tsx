"use client"

import { useState } from "react"
import { PlusIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export function ExpenseDialog() {
  const [open, setOpen] = useState(false)
  function submit(event: React.FormEvent<HTMLFormElement>) { event.preventDefault(); setOpen(false); toast.success("Расход сохранён", { description: "Расход на $245.00 добавлен в сегодняшний реестр." }) }
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger render={<Button size="sm" />}><PlusIcon data-icon="inline-start" />Добавить расход</DialogTrigger>
    <DialogContent className="sm:max-w-md"><form onSubmit={submit} className="contents"><DialogHeader><DialogTitle>Новый расход</DialogTitle><DialogDescription>Укажите данные расхода и выберите подходящую категорию.</DialogDescription></DialogHeader>
      <FieldGroup><Field><FieldLabel htmlFor="vendor">Поставщик</FieldLabel><Input id="vendor" name="vendor" placeholder="Например, Hudson Produce" required /></Field><div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><Field><FieldLabel htmlFor="amount">Сумма</FieldLabel><Input id="amount" name="amount" type="number" min="0" step="0.01" placeholder="0.00" required /></Field><Field><FieldLabel htmlFor="date">Дата</FieldLabel><Input id="date" name="date" type="date" defaultValue="2026-07-13" required /></Field></div><Field><FieldLabel htmlFor="category">Категория</FieldLabel><Select defaultValue="food"><SelectTrigger id="category" className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectGroup><SelectItem value="food">Продукты и напитки</SelectItem><SelectItem value="labor">Персонал</SelectItem><SelectItem value="repairs">Ремонт</SelectItem><SelectItem value="utilities">Коммунальные услуги</SelectItem></SelectGroup></SelectContent></Select><FieldDescription>Категория определяет раздел расхода в отчётах.</FieldDescription></Field></FieldGroup>
      <DialogFooter><DialogClose render={<Button type="button" variant="outline" />}>Отмена</DialogClose><Button type="submit">Сохранить</Button></DialogFooter></form></DialogContent>
  </Dialog>
}
