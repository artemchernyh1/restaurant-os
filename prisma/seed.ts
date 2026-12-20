import { PrismaClient } from "@prisma/client"
import { UserRole, InventoryTxType, OrderStatus } from "../types/enums"
import bcrypt from "bcryptjs"

const db = new PrismaClient()

async function main() {
  console.log("🌱 Seeding RestaurantOS database...")

  // ─── Restaurant ──────────────────────────────────────────────────────────────
  const restaurant = await db.restaurant.upsert({
    where:  { slug: "sonder-house" },
    update: {},
    create: {
      name:    "Sonder House",
      address: "148 Bedford Ave · Brooklyn, NY 11211",
      slug:    "sonder-house",
      timezone: "America/New_York",
    },
  })
  console.log("  ✓ Restaurant:", restaurant.name)

  // ─── Users ───────────────────────────────────────────────────────────────────
  const password = await bcrypt.hash("demo1234", 12)

  const users = await Promise.all([
    db.user.upsert({
      where:  { email: "owner@sonderhouse.com" },
      update: {},
      create: {
        email: "owner@sonderhouse.com", password,
        name: "Alex Morgan", role: UserRole.OWNER,
        restaurantId: restaurant.id,
      },
    }),
    db.user.upsert({
      where:  { email: "manager@sonderhouse.com" },
      update: {},
      create: {
        email: "manager@sonderhouse.com", password,
        name: "Jamie Chen", role: UserRole.MANAGER,
        restaurantId: restaurant.id,
      },
    }),
    db.user.upsert({
      where:  { email: "kitchen@sonderhouse.com" },
      update: {},
      create: {
        email: "kitchen@sonderhouse.com", password,
        name: "Jordan Lee", role: UserRole.KITCHEN,
        restaurantId: restaurant.id,
      },
    }),
    db.user.upsert({
      where:  { email: "waiter@sonderhouse.com" },
      update: {},
      create: {
        email: "waiter@sonderhouse.com", password,
        name: "Maya Rodriguez", role: UserRole.WAITER,
        restaurantId: restaurant.id,
      },
    }),
    db.user.upsert({
      where:  { email: "cashier@sonderhouse.com" },
      update: {},
      create: {
        email: "cashier@sonderhouse.com", password,
        name: "Sam Kim", role: UserRole.CASHIER,
        restaurantId: restaurant.id,
      },
    }),
    db.user.upsert({
      where:  { email: "analyst@sonderhouse.com" },
      update: {},
      create: {
        email: "analyst@sonderhouse.com", password,
        name: "Riley Park", role: UserRole.ANALYST,
        restaurantId: restaurant.id,
      },
    }),
  ])
  console.log("  ✓ Users:", users.map((u) => u.role).join(", "))

  const owner   = users[0]!
  const waiter  = users[3]!

  // ─── Tables ──────────────────────────────────────────────────────────────────
  const tableData = [
    { number: 1,  seats: 2, zone: "У окна"      },
    { number: 2,  seats: 4, zone: "Основной зал" },
    { number: 3,  seats: 4, zone: "Основной зал" },
    { number: 4,  seats: 6, zone: "Основной зал" },
    { number: 5,  seats: 2, zone: "У окна"       },
    { number: 6,  seats: 4, zone: "Основной зал" },
    { number: 7,  seats: 4, zone: "Основной зал" },
    { number: 8,  seats: 8, zone: "Банкетный зал" },
    { number: 9,  seats: 2, zone: "У окна"       },
    { number: 10, seats: 2, zone: "Бар"          },
    { number: 11, seats: 4, zone: "Бар"          },
    { number: 12, seats: 6, zone: "Основной зал" },
    { number: 14, seats: 4, zone: "Основной зал" },
    { number: 18, seats: 6, zone: "Основной зал" },
    { number: 21, seats: 6, zone: "Основной зал" },
  ]

  for (const t of tableData) {
    await db.table.upsert({
      where:  { restaurantId_number: { restaurantId: restaurant.id, number: t.number } },
      update: {},
      create: { ...t, restaurantId: restaurant.id },
    })
  }
  const tables = await db.table.findMany({ where: { restaurantId: restaurant.id } })
  console.log("  ✓ Tables:", tables.length)

  // ─── Menu Categories ─────────────────────────────────────────────────────────
  const categoryData = [
    { name: "Популярное",  sortOrder: 0 },
    { name: "Закуски",     sortOrder: 1 },
    { name: "Горячее",     sortOrder: 2 },
    { name: "Паста",       sortOrder: 3 },
    { name: "Гарниры",     sortOrder: 4 },
    { name: "Десерты",     sortOrder: 5 },
    { name: "Напитки",     sortOrder: 6 },
  ]

  const categories: Record<string, { id: string }> = {}
  for (const cat of categoryData) {
    const existing = await db.menuCategory.findFirst({ where: { name: cat.name } })
    const c = existing ?? await db.menuCategory.create({ data: cat })
    categories[cat.name] = c
  }
  console.log("  ✓ Categories:", Object.keys(categories).length)

  // ─── Ingredients ─────────────────────────────────────────────────────────────
  const ingredientData = [
    { sku: "PRO-014", name: "Атлантический лосось", category: "Белковые",  unit: "порц.", parLevel: 18, cost: 9.40  },
    { sku: "PRO-021", name: "Стейк рибай",          category: "Белковые",  unit: "порц.", parLevel: 28, cost: 18.75 },
    { sku: "PRO-006", name: "Фермерская курица",    category: "Белковые",  unit: "шт.",   parLevel: 20, cost: 8.15  },
    { sku: "PRO-031", name: "Осьминог",              category: "Морепрод.", unit: "кг",    parLevel: 5,  cost: 24.00 },
    { sku: "DAI-008", name: "Буррата",               category: "Молочные",  unit: "шт.",   parLevel: 20, cost: 6.25  },
    { sku: "PRD-032", name: "Лимоны Мейера",         category: "Овощи",     unit: "шт.",   parLevel: 30, cost: 0.72  },
    { sku: "DRY-019", name: "Рис карнароли",         category: "Бакалея",   unit: "фунт.", parLevel: 15, cost: 4.80  },
    { sku: "DRY-024", name: "Паста тальятелле",      category: "Бакалея",   unit: "кг",    parLevel: 10, cost: 3.50  },
    { sku: "DRY-027", name: "Паста ригатони",        category: "Бакалея",   unit: "кг",    parLevel: 10, cost: 3.20  },
    { sku: "WIN-044", name: "Пино Нуар Belle Glos",  category: "Напитки",   unit: "бут.",  parLevel: 12, cost: 31.00 },
    { sku: "WIN-012", name: "Просекко",              category: "Напитки",   unit: "бут.",  parLevel: 8,  cost: 18.00 },
    { sku: "BAK-005", name: "Трюфельное масло",      category: "Кондим.",   unit: "бут.",  parLevel: 4,  cost: 42.00 },
    { sku: "VEG-018", name: "Томаты черри",          category: "Овощи",     unit: "фунт.", parLevel: 10, cost: 3.80  },
    { sku: "VEG-022", name: "Лесные грибы",          category: "Овощи",     unit: "фунт.", parLevel: 6,  cost: 12.50 },
    { sku: "DAI-015", name: "Маскарпоне",            category: "Молочные",  unit: "кг",    parLevel: 3,  cost: 14.00 },
  ]

  const ingredients: Record<string, string> = {}
  for (const ing of ingredientData) {
    const existing = await db.ingredient.findUnique({
      where: { restaurantId_sku: { restaurantId: restaurant.id, sku: ing.sku } },
    })
    const created = existing ?? await db.ingredient.create({
      data: { ...ing, restaurantId: restaurant.id },
    })
    ingredients[ing.sku] = created.id
  }
  console.log("  ✓ Ingredients:", Object.keys(ingredients).length)

  // ─── Menu Items ──────────────────────────────────────────────────────────────
  const menuItemData = [
    { name: "Буррата с томатами",         code: "S04", price: 16, cat: "Закуски",  tag: "Популярное",
      recipe: [{ sku: "DAI-008", qty: 1 }, { sku: "VEG-018", qty: 0.3 }] },
    { name: "Осьминог на гриле",          code: "S08", price: 19, cat: "Закуски",  tag: "Популярное",
      recipe: [{ sku: "PRO-031", qty: 0.25 }, { sku: "PRD-032", qty: 2 }] },
    { name: "Аранчини с трюфелем",        code: "S11", price: 14, cat: "Закуски",  tag: "Популярное",
      recipe: [{ sku: "DRY-019", qty: 0.2 }, { sku: "BAK-005", qty: 0.05 }] },
    { name: "Атлантический лосось",       code: "M12", price: 32, cat: "Горячее",  tag: "Выбор шефа",
      recipe: [{ sku: "PRO-014", qty: 1 }, { sku: "PRD-032", qty: 1 }] },
    { name: "Стейк сухой выдержки",       code: "M18", price: 48, cat: "Горячее",  tag: "Популярное",
      recipe: [{ sku: "PRO-021", qty: 1 }] },
    { name: "Запечённая половина цыплёнка", code: "M09", price: 29, cat: "Горячее", tag: "",
      recipe: [{ sku: "PRO-006", qty: 0.5 }] },
    { name: "Тальятелле с лесными грибами", code: "P03", price: 25, cat: "Паста", tag: "Популярное",
      recipe: [{ sku: "DRY-024", qty: 0.15 }, { sku: "VEG-022", qty: 0.2 }] },
    { name: "Острые ригатони с водочным соусом", code: "P07", price: 23, cat: "Паста", tag: "Популярное",
      recipe: [{ sku: "DRY-027", qty: 0.15 }] },
    { name: "Хрустящий молодой картофель", code: "D02", price: 10, cat: "Гарниры", tag: "",
      recipe: [] },
    { name: "Баскский чизкейк",           code: "DS4", price: 12, cat: "Десерты", tag: "",
      recipe: [{ sku: "DAI-015", qty: 0.15 }] },
    { name: "Фирменный Олд Фэшн",         code: "B14", price: 17, cat: "Напитки", tag: "Популярное",
      recipe: [] },
    { name: "Газированная вода",           code: "B02", price: 7,  cat: "Напитки", tag: "",
      recipe: [] },
  ]

  const menuItemIds: string[] = []
  for (const item of menuItemData) {
    const catId = categories[item.cat]!.id
    const existing = await db.menuItem.findFirst({
      where: { restaurantId: restaurant.id, code: item.code },
    })
    const menuItem = existing ?? await db.menuItem.create({
      data: {
        name: item.name, code: item.code, price: item.price,
        categoryId: catId, restaurantId: restaurant.id,
        tag: item.tag || null, available: true,
      },
    })
    menuItemIds.push(menuItem.id)

    // Create recipe links
    for (const r of item.recipe) {
      const ingId = ingredients[r.sku]
      if (!ingId) continue
      await db.menuItemIngredient.upsert({
        where: { menuItemId_ingredientId: { menuItemId: menuItem.id, ingredientId: ingId } },
        update: {},
        create: {
          menuItemId: menuItem.id, ingredientId: ingId,
          quantity: r.qty, unit: "portion",
        },
      })
    }
  }
  console.log("  ✓ Menu items:", menuItemIds.length)

  // ─── Inventory: seed initial stock ───────────────────────────────────────────
  // Simulate realistic stock levels: some items above par, some critical
  const stockLevels: Record<string, number> = {
    "PRO-014": 4,   // CRITICAL — key plot point
    "PRO-021": 31,
    "PRO-006": 22,
    "PRO-031": 8,
    "DAI-008": 7,   // LOW
    "PRD-032": 12,  // LOW
    "DRY-019": 18.5,
    "DRY-024": 14,
    "DRY-027": 16,
    "WIN-044": 3,   // CRITICAL
    "WIN-012": 9,
    "BAK-005": 6,
    "VEG-018": 12,
    "VEG-022": 8,
    "DAI-015": 4,
  }

  for (const [sku, qty] of Object.entries(stockLevels)) {
    const ingId = ingredients[sku]
    if (!ingId) continue
    // Only seed if no transactions exist yet
    const existing = await db.inventoryTransaction.count({ where: { ingredientId: ingId } })
    if (existing === 0) {
      await db.inventoryTransaction.create({
        data: {
          ingredientId: ingId,
          type: InventoryTxType.DELIVERY,
          delta: qty,
          note: "Initial stock (seed)",
          userId: owner.id,
        },
      })
    }
  }
  console.log("  ✓ Inventory transactions seeded")

  // ─── Seed Historical Orders (last 7 days for analytics) ──────────────────────
  const menuItems = await db.menuItem.findMany({ where: { restaurantId: restaurant.id } })
  const tableList = await db.table.findMany({ where: { restaurantId: restaurant.id } })

  let orderCount = 0
  const now = Date.now()
  const existingOrderCount = await db.order.count({ where: { restaurantId: restaurant.id } })

  if (existingOrderCount === 0) {
    // Create 7 days × ~40 orders/day of historical data
    for (let daysAgo = 7; daysAgo >= 1; daysAgo--) {
      const ordersThisDay = 30 + Math.floor(Math.random() * 20)
      for (let i = 0; i < ordersThisDay; i++) {
        const table = tableList[Math.floor(Math.random() * tableList.length)]!
        const hour  = 10 + Math.floor(Math.random() * 12) // 10:00–22:00
        const orderTime = new Date(now - daysAgo * 86400_000)
        orderTime.setHours(hour, Math.floor(Math.random() * 60))

        const itemCount = 1 + Math.floor(Math.random() * 5)
        const selectedItems = [...menuItems]
          .sort(() => Math.random() - 0.5)
          .slice(0, itemCount)

        const number = 1000 + orderCount + i

        await db.order.create({
          data: {
            number,
            restaurantId: restaurant.id,
            tableId:   table.id,
            waiterId:  waiter.id,
            channel:   "DINE_IN",
            status:    OrderStatus.CLOSED,
            discount:  Math.random() < 0.1 ? 10 : 0,
            createdAt: orderTime,
            closedAt:  new Date(orderTime.getTime() + 45 * 60_000),
            updatedAt: new Date(orderTime.getTime() + 45 * 60_000),
            items: {
              create: selectedItems.map((item) => ({
                menuItemId: item.id,
                quantity:   1 + Math.floor(Math.random() * 3),
                price:      item.price,
              })),
            },
            history: {
              create: [
                { from: "NEW", to: "NEW",       actorId: waiter.id, timestamp: orderTime },
                { from: "NEW", to: "CLOSED",    actorId: waiter.id, timestamp: new Date(orderTime.getTime() + 45 * 60_000) },
              ],
            },
          },
        })
      }
      orderCount += ordersThisDay
    }
    console.log("  ✓ Historical orders:", orderCount)

    // ─── Seed 3 Active Orders (visible in dashboard) ─────────────────────────
    const activeOrderData = [
      {
        number: 1084, tableIdx: 0, status: OrderStatus.PREPARING, elapsed: 34,
        items: [{ idx: 4, qty: 1 }, { idx: 7, qty: 2 }], note: "Без орехов",
      },
      {
        number: 1085, tableIdx: 2, status: OrderStatus.READY, elapsed: 15,
        items: [{ idx: 0, qty: 2 }, { idx: 9, qty: 1 }], note: null,
      },
      {
        number: 1086, tableIdx: 4, status: OrderStatus.ACCEPTED, elapsed: 5,
        items: [{ idx: 3, qty: 1 }, { idx: 6, qty: 1 }, { idx: 11, qty: 2 }], note: null,
      },
    ]

    for (const o of activeOrderData) {
      const orderTime = new Date(Date.now() - o.elapsed * 60_000)
      await db.order.create({
        data: {
          number:       o.number,
          restaurantId: restaurant.id,
          tableId:      tableList[o.tableIdx]?.id,
          waiterId:     waiter.id,
          channel:      "DINE_IN",
          status:       o.status,
          note:         o.note,
          createdAt:    orderTime,
          updatedAt:    new Date(),
          items: {
            create: o.items.map(({ idx, qty }) => ({
              menuItemId: menuItems[idx]!.id,
              quantity:   qty,
              price:      menuItems[idx]!.price,
            })),
          },
          history: {
            create: { from: "NEW", to: o.status, actorId: waiter.id, timestamp: orderTime },
          },
        },
      })
    }
    console.log("  ✓ Active orders seeded: 3")
  } else {
    console.log("  ⏭ Orders already exist, skipping")
  }

  console.log("\n✅ Database seeded successfully!\n")
  console.log("Demo accounts (password: demo1234):")
  console.log("  owner@sonderhouse.com   → OWNER")
  console.log("  manager@sonderhouse.com → MANAGER")
  console.log("  kitchen@sonderhouse.com → KITCHEN")
  console.log("  waiter@sonderhouse.com  → WAITER")
  console.log("  cashier@sonderhouse.com → CASHIER")
  console.log("  analyst@sonderhouse.com → ANALYST")
}

main()
  .catch((e) => { console.error("❌ Seed failed:", e); process.exit(1) })
  .finally(async () => { await db.$disconnect() })
