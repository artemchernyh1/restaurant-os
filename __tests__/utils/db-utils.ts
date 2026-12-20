import { db } from '@/lib/db'
import { OrderStatus } from '@/types/enums'

export async function setupRestaurantWithOrder(initialStatus: OrderStatus = OrderStatus.NEW) {
  const restaurant = await db.restaurant.create({
    data: { name: 'Test Restaurant', slug: 'test-restaurant' }
  })

  const table = await db.table.create({
    data: { restaurantId: restaurant.id, number: 1, seats: 4, status: 'OCCUPIED' }
  })

  const category = await db.menuCategory.create({
    data: { name: 'Test Category', sortOrder: 0 }
  })

  const ingredient = await db.ingredient.create({
    data: { restaurantId: restaurant.id, name: 'Test Ingredient', sku: 'TEST-ING', category: 'TEST', unit: 'kg', cost: 10, parLevel: 10 }
  })

  const user = await db.user.create({
    data: { id: `owner-${Math.random()}`, name: 'Owner', role: 'OWNER', restaurantId: restaurant.id }
  })

  // Initial stock adjustment of 50
  await db.inventoryTransaction.create({
    data: { ingredientId: ingredient.id, type: 'DELIVERY', delta: 50, note: 'Initial setup', userId: user.id }
  })

  const menuItem = await db.menuItem.create({
    data: { 
      restaurantId: restaurant.id, 
      categoryId: category.id, 
      name: 'Test Dish', 
      code: 'TEST-DISH',
      price: 100,
      ingredients: {
        create: [
          { ingredientId: ingredient.id, quantity: 2, unit: 'kg' }
        ]
      }
    }
  })

  const order = await db.order.create({
    data: {
      restaurantId: restaurant.id,
      tableId: table.id,
      number: 1,
      status: initialStatus,
      items: {
        create: [
          { menuItemId: menuItem.id, quantity: 1, price: 100 }
        ]
      }
    }
  })

  return { restaurant, table, category, menuItem, order }
}
