import { createHash } from "node:crypto";
import { sql } from "./db";
import { viewCart } from "./cart";
import { isSafe } from "./guardrails";
import type { PastOrder } from "./past-orders";
import type { Row } from "./types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// read the basket again and re-check every dish
async function checkCart(user: Row) {
  const { items, total } = await viewCart(user);
  if (items.length === 0) return { error: "Basket is empty" };

  const dishes = await sql`
    select d.*, r.is_open from cart_items c
    join dishes d on d.id = c.dish_id
    join restaurants r on r.id = d.restaurant_id
    where c.user_id = ${user.id}
  `;
  if (dishes.some((d) => !d.is_open || !isSafe(d, user)))
    return { error: "Basket has a closed or unsafe dish" };

  // fingerprint of the basket
  const hash = createHash("sha256").update(JSON.stringify([items, total])).digest("hex");
  return { items, total, hash, restaurantId: dishes[0].restaurant_id };
}

export async function previewOrder(user: Row) {
  const cart = await checkCart(user);
  if ("error" in cart) return cart;

  const [slip] = await sql`
    insert into confirmations (user_id, cart_hash, total, expires_at)
    values (${user.id}, ${cart.hash}, ${cart.total}, now() + interval '10 minutes')
    returning id
  `;
  return {
    confirmationId: slip.id,
    items: cart.items,
    total: cart.total,
    needsSecondConfirm: cart.total > 2000,
    overBudget: user.budget != null && cart.total > user.budget,
  };
}

export async function placeOrder(user: Row, id: string, confirmHighValue: boolean) {
  if (!UUID.test(id)) return { error: "Invalid confirmation id" };

  const [slip] = await sql`
    select * from confirmations
    where id = ${id} and user_id = ${user.id} and used_at is null and expires_at > now()
  `;
  if (!slip) return { error: "Confirmation is invalid, used or expired" };

  const cart = await checkCart(user);
  if ("error" in cart) return cart;
  if (cart.hash !== slip.cart_hash) return { error: "Basket changed. Preview again" };
  if (cart.total > 2000 && confirmHighValue !== true)
    return { error: "Above ₹2000. Ask the user again" };

  // use the slip, make the order and empty the basket in one go
  const [order] = await sql`
    with used as (
      update confirmations set used_at = now()
      where id = ${id} and used_at is null
      returning id, user_id, total
    ),
    made as (
      insert into orders (user_id, restaurant_id, confirmation_id, items, total)
      select user_id, ${cart.restaurantId}, id, ${JSON.stringify(cart.items)}::jsonb, total
      from used
      returning id
    ),
    emptied as (
      delete from carts where user_id in (select user_id from used)
    )
    select id from made
  `;
  return order ? { orderId: order.id, status: "PLACED" } : { error: "Already used" };
}

export async function trackOrder(user: Row, id: string) {
  if (!UUID.test(id)) return { error: "Order not found" };
  const [o] = await sql`select * from orders where id = ${id} and user_id = ${user.id}`;
  if (!o) return { error: "Order not found" };

  // pretend kitchen: status depends on minutes passed
  const min = (Date.now() - new Date(o.placed_at).getTime()) / 60000;
  const status = o.cancelled_at ? "CANCELLED"
    : min < 1 ? "PLACED"
    : min < 2 ? "ACCEPTED"
    : min < 5 ? "PREPARING"
    : min < 8 ? "OUT_FOR_DELIVERY"
    : "DELIVERED";
  return { orderId: o.id, status, items: o.items, total: o.total };
}

export async function cancelOrder(user: Row, id: string) {
  if (!UUID.test(id)) return { error: "Order not found" };
  const [o] = await sql`
    update orders set cancelled_at = now()
    where id = ${id} and user_id = ${user.id} and cancelled_at is null
      and placed_at > now() - interval '2 minutes'
    returning id
  `;
  return o ? { orderId: o.id, status: "CANCELLED" } : { error: "Cannot cancel this order" };
}

// The user's latest finished orders (not cancelled), newest first. Used for "my usual".
export async function recentOrders(user: Row, limit = 3): Promise<PastOrder[]> {
  const rows = await sql`
    select o.placed_at, o.restaurant_id, r.name as restaurant_name, o.total, o.items
    from orders o join restaurants r on r.id = o.restaurant_id
    where o.user_id = ${user.id} and o.cancelled_at is null
    order by o.placed_at desc limit ${limit}
  `;
  return rows.map((row) => ({
    placedAt: new Date(row.placed_at).toISOString(),
    restaurantId: row.restaurant_id,
    restaurantName: row.restaurant_name,
    total: row.total,
    items: row.items,
  }));
}