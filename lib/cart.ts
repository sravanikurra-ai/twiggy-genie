import { sql } from "./db";
import { isSafe } from "./guardrails";
import type { Row } from "./types";

export async function getMenu(user: Row, restaurantId: string) {
  const [place] = await sql`
    select id, name, is_open from restaurants
    where id = ${restaurantId} and city = ${user.city}
  `;
  if (!place) return { error: "Restaurant not found in your city" };

  const dishes = await sql`select * from dishes where restaurant_id = ${restaurantId}`;
  return { ...place, dishes: dishes.filter((d) => isSafe(d, user)) };
}

export async function viewCart(user: Row) {
  const items = await sql`
    select d.id, d.name, d.price, c.quantity
    from cart_items c join dishes d on d.id = c.dish_id
    where c.user_id = ${user.id} order by d.id
  `;
  const total = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  return { items, total };
}

export async function addToCart(user: Row, dishId: string, quantity: number, replace = false) {
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 50)
    return { error: "Quantity must be 0 to 50" };

  // quantity 0 means "take it out"
  if (quantity === 0) {
    await sql`delete from cart_items where user_id = ${user.id} and dish_id = ${dishId}`;
    await sql`
      delete from carts where user_id = ${user.id}
      and not exists (select 1 from cart_items where user_id = ${user.id})
    `;
    return viewCart(user);
  }

  const [dish] = await sql`
    select d.*, r.is_open, r.city from dishes d
    join restaurants r on r.id = d.restaurant_id where d.id = ${dishId}
  `;
  if (!dish || dish.city !== user.city) return { error: "Dish not found in your city" };
  if (!dish.is_open) return { error: "Restaurant is closed" };
  if (!isSafe(dish, user)) return { error: "Blocked: not safe for your diet or allergies" };

  const [cart] = await sql`select restaurant_id from carts where user_id = ${user.id}`;
  if (cart && cart.restaurant_id !== dish.restaurant_id)
    return { error: "Basket has another restaurant. Remove those dishes first" };

  await sql`
    insert into carts (user_id, restaurant_id) values (${user.id}, ${dish.restaurant_id})
    on conflict (user_id) do nothing
  `;
  // replace = set the exact number; otherwise add on top of what is there
  await sql`
    insert into cart_items (user_id, dish_id, quantity) values (${user.id}, ${dishId}, ${quantity})
    on conflict (user_id, dish_id) do update set quantity =
      case when ${replace}::boolean then ${quantity}::int else cart_items.quantity + ${quantity}::int end
  `;
  return viewCart(user);
}